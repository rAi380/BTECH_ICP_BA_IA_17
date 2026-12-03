"use strict";

const fs = require("fs-extra");
const path = require("path");
const core = require("../src");
const { WorkspaceManager } = require("../src/zip/workspaceManager");
const { listZipEntries } = require("./helpers/zipReader");
const { makeTempDir, removeTempDirs, writeFiles } = require("./helpers/tempDir");

afterAll(removeTempDirs);

const paymentsConfig = () => ({
  storeName: "Bloom Boutique", description: "Online fashion store", currency: "INR", theme: "dark",
  selectedModules: ["products", "cart", "orders", "payments"],
  options: { payments: { provider: "razorpay", mode: "test" } },
});

async function manager() {
  return new WorkspaceManager({ rootDir: await makeTempDir("cg-ws-") });
}

describe("public API", () => {
  test("exposes the documented functions", () => {
    ["getModules", "resolveDependencies", "validateConfiguration", "detectCycles", "generateProject", "generateZip", "streamZip"].forEach((name) =>
      expect(typeof core[name]).toBe("function"));
  });

  test("getModules returns the eight modules", () => {
    expect(core.getModules().map((m) => m.id)).toEqual(["auth", "products", "cart", "orders", "payments", "admin", "reviews", "wishlist"]);
  });

  test("detectCycles defaults to the built-in registry", () => {
    expect(core.detectCycles()).toEqual({ hasCycle: false, cycles: [] });
    expect(core.detectCycles({ A: { dependsOn: ["A"] } }).hasCycle).toBe(true);
  });
});

describe("generateProject", () => {
  test("runs the full pipeline and returns metadata and the workspace location", async () => {
    const wm = await manager();
    const result = await core.generateProject(paymentsConfig(), { workspaceManager: wm });
    expect(result.success).toBe(true);
    expect(result.errors).toEqual([]);
    expect(await fs.pathExists(result.projectDir)).toBe(true);
    expect(result.project).toMatchObject({
      storeName: "Bloom Boutique", storeSlug: "bloom-boutique",
      selectedModules: ["products", "cart", "orders", "payments"],
      resolvedModules: ["products", "auth", "cart", "orders", "payments"],
      autoAdded: ["auth"],
    });
    expect(result.project.explanations[0].message).toBe("auth is required by cart.");
    expect(result.project.dependenciesAdded).toEqual(["bcryptjs", "jsonwebtoken", "razorpay"]);
    expect(result.project.files).toContain("server/routes/index.js");
    expect(result.project.envKeys).toContain("RAZORPAY_KEY_ID");
    expect(result.project.moduleOptions.payments).toEqual({ provider: "razorpay", mode: "test" });
    expect(wm.list()).toHaveLength(1);

    await core.cleanupWorkspace(result.workspaceDir, { workspaceManager: wm });
    expect(await fs.pathExists(result.workspaceDir)).toBe(false);
  });

  test("does not mix up two concurrent generations", async () => {
    const wm = await manager();
    const [a, b] = await Promise.all([
      core.generateProject({ ...paymentsConfig(), storeName: "Shop A" }, { workspaceManager: wm }),
      core.generateProject({ ...paymentsConfig(), storeName: "Shop B", selectedModules: ["auth"], options: {} }, { workspaceManager: wm }),
    ]);
    expect(a.workspaceDir).not.toBe(b.workspaceDir);
    expect(await fs.readJson(path.join(a.projectDir, "package.json"))).toMatchObject({ name: "shop-a" });
    expect(await fs.readJson(path.join(b.projectDir, "package.json"))).toMatchObject({ name: "shop-b" });
    expect(await fs.pathExists(path.join(b.projectDir, "server/routes/payments.routes.js"))).toBe(false);
    await wm.cleanupAll();
  });

  test("returns structured errors for an invalid configuration (nothing is created)", async () => {
    const wm = await manager();
    const result = await core.generateProject({ storeName: "", currency: "X", selectedModules: ["bitcoin"] }, { workspaceManager: wm });
    expect(result.success).toBe(false);
    expect(result.stage).toBe("configuration");
    expect(result.errors.map((e) => e.code)).toEqual(expect.arrayContaining(["INVALID_FIELD", "UNKNOWN_MODULE"]));
    expect(result.projectDir).toBeNull();
    expect(wm.list()).toEqual([]);
  });

  test("never throws, even for nonsense input", async () => {
    const wm = await manager();
    for (const input of [undefined, null, 5, "x", []]) {
      const result = await core.generateProject(input, { workspaceManager: wm });
      expect(result.success).toBe(false);
    }
  });

  test("rejects options for a module that is not part of the project", async () => {
    const wm = await manager();
    const result = await core.generateProject({ ...paymentsConfig(), selectedModules: ["products"] }, { workspaceManager: wm });
    expect(result.success).toBe(false);
    expect(result.stage).toBe("combination");
    expect(result.errors[0].code).toBe("OPTIONS_FOR_UNSELECTED_MODULE");
  });

  test("accepts options for an auto-added dependency", async () => {
    const wm = await manager();
    const result = await core.generateProject({ ...paymentsConfig(), selectedModules: ["cart"], options: { auth: { strategy: "jwt" } } }, { workspaceManager: wm });
    expect(result.success).toBe(true);
    await wm.cleanupAll();
  });

  test("reports a dependency-resolution failure for a broken custom registry", async () => {
    const wm = await manager();
    const def = (id, dependsOn) => ({ id, name: id, description: id, version: "1.0.0", dependsOn, options: {}, envKeys: [], templatePath: `modules/${id}`, backendRoutes: [], frontendRoutes: [], navigationItems: [], dependencies: [] });
    const registry = { a: def("a", ["b"]), b: def("b", ["a"]) };
    const result = await core.generateProject({ storeName: "S", currency: "USD", selectedModules: ["a"] }, { workspaceManager: wm, registry });
    expect(result.stage).toBe("dependencies");
    expect(result.errors[0].code).toBe("CIRCULAR_DEPENDENCY");
  });

  test("cleans up the workspace automatically when assembly fails", async () => {
    const wm = await manager();
    const root = await makeTempDir("cg-tpl-");
    await writeFiles(root, { "base/package.json.ejs": '{"name":"x"}', "modules/auth/dup.txt": "a" });
    // modules/products is missing -> TEMPLATE_NOT_FOUND
    const result = await core.generateProject({ storeName: "S", currency: "USD", selectedModules: ["auth", "products"] }, { workspaceManager: wm, templatesRoot: root });
    expect(result.success).toBe(false);
    expect(result.stage).toBe("assembly");
    expect(result.errors[0].code).toBe("TEMPLATE_NOT_FOUND");
    expect(wm.list()).toEqual([]);
    expect(await fs.readdir(wm.rootDir)).toEqual([]);
  });

  test("reports output path conflicts as structured errors", async () => {
    const wm = await manager();
    const root = await makeTempDir("cg-tpl-");
    await writeFiles(root, { "base/package.json.ejs": "{}", "modules/auth/x.txt": "a", "modules/products/x.txt": "b" });
    const result = await core.generateProject({ storeName: "S", currency: "USD", selectedModules: ["auth", "products"] }, { workspaceManager: wm, templatesRoot: root });
    expect(result.errors.map((e) => e.code)).toEqual(["OUTPUT_PATH_CONFLICT", "OUTPUT_PATH_CONFLICT"]);
    expect(result.errors[1].message).toContain("x.txt");
  });

  test("can keep the workspace after a failure for debugging", async () => {
    const wm = await manager();
    const root = await makeTempDir("cg-tpl-");
    await writeFiles(root, { "base/package.json.ejs": "{ bad" });
    const result = await core.generateProject({ storeName: "S", currency: "USD", selectedModules: ["products"] }, { workspaceManager: wm, templatesRoot: root, keepWorkspaceOnFailure: true });
    expect(result.success).toBe(false);
    expect(wm.list()).toHaveLength(1);
    await wm.cleanupAll();
  });
});

describe("generateProject + ZIP", () => {
  test("generateProjectZip creates the ZIP and removes the workspace", async () => {
    const wm = await manager();
    const out = path.join(await makeTempDir(), "bloom.zip");
    const result = await core.generateProjectZip(paymentsConfig(), out, { workspaceManager: wm });
    expect(result.success).toBe(true);
    expect(result.zipPath).toBe(out);
    expect(await fs.readdir(wm.rootDir)).toEqual([]);
    const names = listZipEntries(await fs.readFile(out)).filter((n) => !n.endsWith("/"));
    expect(names).toEqual(expect.arrayContaining(["package.json", ".env.example", "server/routes/index.js", "client/src/config/navigation.js"]));
    expect(names).not.toContain("server/routes/wishlist.routes.js");
  });

  test("generateProjectZip returns the failure of generateProject unchanged", async () => {
    const result = await core.generateProjectZip({}, path.join(await makeTempDir(), "x.zip"), { workspaceManager: await manager() });
    expect(result.success).toBe(false);
  });

  test("a zip failure is reported and the workspace is still removed", async () => {
    const wm = await manager();
    const result = await core.generateProjectZip(paymentsConfig(), "not-a-zip.txt", { workspaceManager: wm });
    expect(result.success).toBe(false);
    expect(result.stage).toBe("zip");
    expect(await fs.readdir(wm.rootDir)).toEqual([]);
  });

  test("streams a generated project (Express response replacement)", async () => {
    const wm = await manager();
    const result = await core.generateProject(paymentsConfig(), { workspaceManager: wm });
    const { PassThrough } = require("stream");
    const sink = new PassThrough();
    const chunks = [];
    sink.on("data", (c) => chunks.push(c));
    await core.streamZip(result.projectDir, sink, { cleanupWorkspace: result.workspaceDir, workspaceManager: wm });
    expect(listZipEntries(Buffer.concat(chunks)).length).toBeGreaterThan(10);
    expect(await fs.pathExists(result.workspaceDir)).toBe(false);
  });
});

describe("example configurations", () => {
  test.each(["basic-config.json", "payments-config.json"])("%s is valid and generates", async (file) => {
    const wm = await manager();
    const config = await fs.readJson(path.join(__dirname, "..", "examples", file));
    expect(core.validateConfiguration(config).valid).toBe(true);
    const result = await core.generateProject(config, { workspaceManager: wm });
    expect(result.success).toBe(true);
    await wm.cleanupAll();
  });
});
