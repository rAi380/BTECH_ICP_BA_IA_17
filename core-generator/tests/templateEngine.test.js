"use strict";

const fs = require("fs-extra");
const path = require("path");
const { listTemplateFiles, renderString, renderTemplateFile, renderFileInto, renderDirectory } = require("../src/renderer/templateEngine");
const { buildContext } = require("../src/renderer/contextBuilder");
const { resolveDependencies } = require("../src/resolver/dependencyResolver");
const { safeJoin, isSafeRelativePath } = require("../src/utils/pathSafety");
const { makeTempDir, removeTempDirs, writeFiles } = require("./helpers/tempDir");

afterAll(removeTempDirs);

describe("templateEngine", () => {
  test("renders EJS, copies static files and keeps nested directories", async () => {
    const src = await makeTempDir();
    const out = await makeTempDir();
    await writeFiles(src, {
      "hello.txt.ejs": "Hi <%= name %>!",
      "static.txt": "<%= not rendered %>",
      "deep/er/file.js.ejs": "const n = <%- JSON.stringify(name) %>;",
      "deep/data.bin": Buffer.from([0, 1, 2, 255]),
    });
    const result = await renderDirectory(src, out, { name: "Bloom" });
    expect(result).toMatchObject({ rendered: 2, copied: 2 });
    expect(await fs.readFile(path.join(out, "hello.txt"), "utf8")).toBe("Hi Bloom!");
    expect(await fs.readFile(path.join(out, "static.txt"), "utf8")).toBe("<%= not rendered %>");
    expect(await fs.readFile(path.join(out, "deep/er/file.js"), "utf8")).toBe('const n = "Bloom";');
    expect([...(await fs.readFile(path.join(out, "deep/data.bin")))]).toEqual([0, 1, 2, 255]);
    expect(result.files.sort()).toEqual(["deep/data.bin", "deep/er/file.js", "hello.txt", "static.txt"]);
  });

  test("lists files with their output names", async () => {
    const src = await makeTempDir();
    await writeFiles(src, { "a.json.ejs": "{}", "b/c.md": "x", ".gitignore": "node_modules" });
    const files = await listTemplateFiles(src);
    expect(files.map((f) => [f.relativePath, f.outputRelativePath, f.isTemplate])).toEqual([
      [".gitignore", ".gitignore", false],
      ["a.json.ejs", "a.json", true],
      ["b/c.md", "b/c.md", false],
    ]);
  });

  test("raises a TemplateError with the file name when rendering fails", async () => {
    const src = await makeTempDir();
    await writeFiles(src, { "broken.txt.ejs": "<%= missingVariable.value %>" });
    await expect(renderDirectory(src, await makeTempDir(), {})).rejects.toMatchObject({ name: "TemplateError", code: "TEMPLATE_ERROR" });
    await expect(renderTemplateFile(path.join(src, "broken.txt.ejs"), {})).rejects.toThrow(/broken\.txt\.ejs/);
  });

  test("renderString reports syntax errors", () => {
    expect(renderString("<%= a %>", { a: 1 })).toBe("1");
    expect(() => renderString("<% if ( %>", {})).toThrow(/Failed to render/);
  });

  test("fails clearly when the template directory is missing", async () => {
    await expect(listTemplateFiles(path.join(await makeTempDir(), "nope"))).rejects.toMatchObject({ code: "TEMPLATE_NOT_FOUND" });
  });

  test("never overwrites existing files unless asked", async () => {
    const src = await makeTempDir();
    const out = await makeTempDir();
    await writeFiles(src, { "a.txt": "new" });
    await writeFiles(out, { "a.txt": "precious" });
    await expect(renderDirectory(src, out, {})).rejects.toMatchObject({ code: "OUTPUT_EXISTS" });
    expect(await fs.readFile(path.join(out, "a.txt"), "utf8")).toBe("precious");
    await renderDirectory(src, out, {}, { overwrite: true });
    expect(await fs.readFile(path.join(out, "a.txt"), "utf8")).toBe("new");
  });

  test("prevents path traversal on output paths", async () => {
    const out = await makeTempDir();
    const src = await makeTempDir();
    await writeFiles(src, { "a.txt": "x" });
    const base = { sourcePath: path.join(src, "a.txt"), isTemplate: false, outputRoot: out };
    await expect(renderFileInto({ ...base, outputRelativePath: "../evil.txt" })).rejects.toMatchObject({ code: "PATH_TRAVERSAL" });
    await expect(renderFileInto({ ...base, outputRelativePath: "/etc/evil.txt" })).rejects.toMatchObject({ code: "PATH_TRAVERSAL" });
    expect(await fs.pathExists(path.join(out, "..", "evil.txt"))).toBe(false);
  });

  test("skips symbolic links inside templates", async () => {
    const src = await makeTempDir();
    const secret = await makeTempDir();
    await writeFiles(src, { "ok.txt": "ok" });
    await writeFiles(secret, { "secret.txt": "secret" });
    try {
      await fs.symlink(path.join(secret, "secret.txt"), path.join(src, "link.txt"));
    } catch (err) {
      return; // symlinks not permitted on this machine (Windows without privileges)
    }
    expect((await listTemplateFiles(src)).map((f) => f.relativePath)).toEqual(["ok.txt"]);
  });
});

describe("pathSafety", () => {
  test("safeJoin keeps paths inside the root", () => {
    const root = path.resolve("/tmp/root");
    expect(safeJoin(root, "a", "b.txt")).toBe(path.join(root, "a", "b.txt"));
    expect(() => safeJoin(root, "..", "x")).toThrow(/escapes/);
    expect(() => safeJoin(root, "a/../../x")).toThrow(/escapes/);
    expect(() => safeJoin(root, "bad\0name")).toThrow();
  });

  test("isSafeRelativePath", () => {
    expect(isSafeRelativePath("modules/auth")).toBe(true);
    ["../x", "a/../../b", "/abs", "C:\\x", "", "a\0b"].forEach((p) => expect(isSafeRelativePath(p)).toBe(false));
  });
});

describe("contextBuilder", () => {
  const config = { storeName: "Bloom Boutique", description: "Fashion", currency: "INR", theme: "dark", selectedModules: ["payments"], options: { payments: { mode: "live" } } };
  const now = new Date("2026-01-02T03:04:05.000Z");

  test("builds the shared template context", () => {
    const resolution = resolveDependencies(config.selectedModules);
    const ctx = buildContext(config, resolution, { now });
    expect(ctx).toMatchObject({
      storeName: "Bloom Boutique", storeSlug: "bloom-boutique", description: "Fashion", currency: "INR", theme: "dark",
      selectedModules: ["payments"], resolvedModules: ["auth", "products", "cart", "orders", "payments"],
      autoAdded: ["auth", "products", "cart", "orders"],
    });
    expect(ctx.modules).toEqual({ auth: true, products: true, cart: true, orders: true, payments: true });
    expect(ctx.hasModule("payments")).toBe(true);
    expect(ctx.hasModule("wishlist")).toBe(false);
    expect(ctx.options.payments).toEqual({ provider: "razorpay", mode: "live" }); // default + override
    expect(ctx.options.auth).toEqual({ strategy: "jwt" });
    expect(ctx.project).toMatchObject({ name: "bloom-boutique", generatedAt: "2026-01-02T03:04:05.000Z", generator: { name: "core-generator" } });
    expect(ctx.moduleMeta[0]).toMatchObject({ id: "auth", name: "Authentication" });
  });

  test("collects environment variables once, with the modules that use them", () => {
    const ctx = buildContext(config, resolveDependencies(["payments"]), { now });
    expect(ctx.envKeys).toEqual(["NODE_ENV", "PORT", "MONGODB_URI", "JWT_SECRET", "JWT_EXPIRES_IN", "RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET"]);
    expect(ctx.envVariables.find((v) => v.key === "JWT_SECRET").modules).toEqual(["auth"]);
  });

  test("shares an env key between modules without duplicating it", () => {
    const registry = {
      a: { id: "a", name: "A", description: "A", version: "1.0.0", dependsOn: [], options: {}, envKeys: ["SHARED_KEY"] },
      b: { id: "b", name: "B", description: "B", version: "1.0.0", dependsOn: [], options: {}, envKeys: ["SHARED_KEY"] },
    };
    const ctx = buildContext({ ...config, selectedModules: ["a", "b"], options: {} }, resolveDependencies(["a", "b"], { registry }), { registry });
    expect(ctx.envKeys.filter((k) => k === "SHARED_KEY")).toHaveLength(1);
    expect(ctx.envVariables.find((v) => v.key === "SHARED_KEY").modules).toEqual(["a", "b"]);
  });

  test("falls back to a safe slug", () => {
    const ctx = buildContext({ ...config, storeName: "!!!" }, resolveDependencies(["auth"]), { now });
    expect(ctx.storeSlug).toBe("store");
  });
});
