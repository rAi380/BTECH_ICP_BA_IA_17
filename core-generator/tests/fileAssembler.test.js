"use strict";

const fs = require("fs-extra");
const path = require("path");
const { assembleProject, generateEnvExample } = require("../src/assembler/fileAssembler");
const { buildContext } = require("../src/renderer/contextBuilder");
const { resolveDependencies } = require("../src/resolver/dependencyResolver");
const { getRegistry } = require("../src/catalogue/moduleRegistry");
const { getConfig } = require("../src/config");
const { makeTempDir, removeTempDirs, writeFiles } = require("./helpers/tempDir");

afterAll(removeTempDirs);

const config = (selectedModules, options = {}) => ({ storeName: "Bloom Boutique", description: "Fashion", currency: "INR", theme: "dark", selectedModules, options });

async function assemble(selected, options = {}, templatesRoot = getConfig().templatesRoot) {
  const resolution = resolveDependencies(selected);
  const cfg = config(selected, options);
  const context = buildContext(cfg, resolution);
  const projectDir = await makeTempDir("cg-project-");
  const report = await assembleProject({ templatesRoot, projectDir, resolvedModules: resolution.resolvedModules, context, registry: getRegistry() });
  return { report, projectDir, resolution };
}

describe("assembleProject with the fixtures", () => {
  test("copies base + only the resolved modules", async () => {
    const { projectDir, report } = await assemble(["cart"]);
    expect(await fs.pathExists(path.join(projectDir, "server/routes/auth.routes.js"))).toBe(true);
    expect(await fs.pathExists(path.join(projectDir, "server/routes/products.routes.js"))).toBe(true);
    expect(await fs.pathExists(path.join(projectDir, "server/routes/cart.routes.js"))).toBe(true);
    expect(await fs.pathExists(path.join(projectDir, "server/routes/payments.routes.js"))).toBe(false);
    expect(await fs.pathExists(path.join(projectDir, "server/routes/wishlist.routes.js"))).toBe(false);
    expect(report.sources.map((s) => s.id)).toEqual(["base", "auth", "products", "cart"]);
  });

  test("renders templates with module options and the module context", async () => {
    const { projectDir } = await assemble(["payments"], { payments: { mode: "live" } });
    const text = await fs.readFile(path.join(projectDir, "server/payments.config.js"), "utf8");
    expect(text).toContain('mode: "live"');
    expect(text).toContain('provider: "razorpay"');
    expect(text).toContain('"RAZORPAY_KEY_ID"');
    const route = await fs.readFile(path.join(projectDir, "server/routes/auth.routes.js"), "utf8");
    expect(route).toContain('module: "auth"');
    expect(route).toContain('store: "Bloom Boutique"');
  });

  test("generates the central route file, navigation and frontend routes", async () => {
    const { projectDir, report } = await assemble(["orders"]);
    const routes = await fs.readFile(path.join(projectDir, "server/routes/index.js"), "utf8");
    expect(routes).toContain('require("./cart.routes")');
    expect(routes).toContain('mountPath: "/api/orders"');
    expect(routes).not.toContain("payments");
    const nav = await fs.readFile(path.join(projectDir, "client/src/config/navigation.js"), "utf8");
    expect(nav).toContain('"/orders"');
    expect(nav).not.toContain("/wishlist");
    expect(await fs.readFile(path.join(projectDir, "client/src/config/routes.js"), "utf8")).toContain('import OrderList from "../pages/OrderList.jsx"');
    expect(report.backendRoutes.map((r) => r.module)).toEqual(["auth", "products", "cart", "orders"]);
  });

  test("the generated route file is valid, loadable JavaScript", async () => {
    const { projectDir } = await assemble(["orders"]);
    // Replace the router stubs by plain functions so Express is not required
    const file = path.join(projectDir, "server/routes/index.js");
    for (const name of ["auth", "products", "cart", "orders"]) {
      await fs.writeFile(path.join(projectDir, `server/routes/${name}.routes.js`), "module.exports = function router() {};");
    }
    const mounted = [];
    const { registerRoutes, routes } = require(file);
    registerRoutes({ use: (p, r) => mounted.push([p, typeof r]) });
    expect(routes).toHaveLength(4);
    expect(mounted).toEqual([["/api/auth", "function"], ["/api/products", "function"], ["/api/cart", "function"], ["/api/orders", "function"]]);
  });

  test("merges module dependencies into a valid package.json", async () => {
    const { projectDir, report } = await assemble(["payments"]);
    const pkg = await fs.readJson(path.join(projectDir, "package.json"));
    expect(pkg.name).toBe("bloom-boutique");
    expect(pkg.dependencies).toMatchObject({ express: "^4.19.2", razorpay: "^2.9.2", jsonwebtoken: "^9.0.2", bcryptjs: "^2.4.3" });
    expect(pkg.devDependencies).toEqual({});
    expect(report.dependenciesAdded).toEqual(["bcryptjs", "jsonwebtoken", "razorpay"]);
  });

  test("writes .env.example with base and module variables", async () => {
    const { projectDir } = await assemble(["payments"]);
    const env = await fs.readFile(path.join(projectDir, ".env.example"), "utf8");
    expect(env).toMatch(/^JWT_SECRET=$/m);
    expect(env).toMatch(/^RAZORPAY_KEY_SECRET=$/m);
    expect(env).toMatch(/^PORT=5000$/m);
    expect(env).not.toContain("undefined");
  });

  test("copies dotfiles and static files unchanged", async () => {
    const { projectDir } = await assemble(["auth"]);
    expect(await fs.readFile(path.join(projectDir, ".gitignore"), "utf8")).toContain("node_modules");
    expect(await fs.readFile(path.join(projectDir, "docs/modules/auth.md"), "utf8")).toContain("Static fixture");
  });

  test("returns a sorted file list without duplicates", async () => {
    const { report } = await assemble(["auth"]);
    expect(report.files).toEqual([...new Set(report.files)].sort());
    expect(report.files).toEqual(expect.arrayContaining(["package.json", ".env.example", "server/routes/index.js", "README.md"]));
  });

  test("uses a different templates root when provided", async () => {
    const root = await makeTempDir("cg-tpl-");
    await writeFiles(root, { "base/package.json.ejs": '{"name":"<%- project.slug %>"}', "modules/auth/server/a.js": "a", "modules/products/server/p.js": "p" });
    const { projectDir } = await assemble(["auth"], {}, root);
    expect(await fs.pathExists(path.join(projectDir, "server/a.js"))).toBe(true);
    expect(await fs.pathExists(path.join(projectDir, "server/p.js"))).toBe(false);
  });
});

describe("assembleProject - conflicts and failures", () => {
  async function failingRoot(files) {
    const root = await makeTempDir("cg-tpl-");
    await writeFiles(root, { "base/package.json.ejs": '{"name":"x"}', "modules/auth/.keep": "", ...files });
    return root;
  }
  const run = async (selected, root) => {
    const resolution = resolveDependencies(selected);
    const projectDir = await makeTempDir("cg-project-");
    const context = buildContext(config(selected), resolution);
    const promise = assembleProject({ templatesRoot: root, projectDir, resolvedModules: resolution.resolvedModules, context, registry: getRegistry() });
    return { promise, projectDir };
  };

  test("detects two modules writing the same output path, before writing anything", async () => {
    const root = await failingRoot({ "modules/auth/shared/util.js": "a", "modules/products/shared/util.js.ejs": "b" });
    const { promise, projectDir } = await run(["auth", "products"], root);
    await expect(promise).rejects.toMatchObject({ code: "OUTPUT_PATH_CONFLICT" });
    await promise.catch((err) => {
      expect(err.details.conflicts[0]).toMatchObject({ path: "shared/util.js", sources: ["auth", "products"] });
    });
    expect(await fs.readdir(projectDir)).toEqual([]); // nothing was written
  });

  test("detects conflicts that differ only by letter case", async () => {
    const root = await failingRoot({ "modules/auth/Readme.md": "a", "modules/products/README.md": "b" });
    const { promise } = await run(["auth", "products"], root);
    await expect(promise).rejects.toMatchObject({ code: "OUTPUT_PATH_CONFLICT" });
  });

  test("rejects a module that ships a generated file", async () => {
    const root = await failingRoot({ "modules/auth/server/routes/index.js": "x" });
    const { promise } = await run(["auth"], root);
    await expect(promise).rejects.toMatchObject({ code: "OUTPUT_PATH_CONFLICT" });
    await promise.catch((err) => expect(err.details.conflicts[0].code).toBe("RESERVED_OUTPUT_PATH"));
  });

  test("rejects a module that ships package.json", async () => {
    const root = await failingRoot({ "modules/auth/package.json": "{}" });
    const { promise } = await run(["auth"], root);
    await expect(promise).rejects.toMatchObject({ code: "OUTPUT_PATH_CONFLICT" });
  });

  test("fails when the base or a module template directory is missing", async () => {
    const noBase = await makeTempDir("cg-tpl-");
    await expect((await run(["auth"], noBase)).promise).rejects.toMatchObject({ code: "TEMPLATE_NOT_FOUND" });
    const noModule = await makeTempDir("cg-tpl-");
    await writeFiles(noModule, { "base/package.json.ejs": "{}" });
    await expect((await run(["auth"], noModule)).promise).rejects.toThrow(/modules\/auth/);
  });

  test("fails with a clear error when the rendered package.json is invalid JSON", async () => {
    const root = await failingRoot({ "base/package.json.ejs": "{ not json" });
    const { promise } = await run(["auth"], root);
    await expect(promise).rejects.toMatchObject({ code: "INVALID_PACKAGE_JSON" });
  });

  test("creates a minimal package.json when the base has none", async () => {
    const root = await makeTempDir("cg-tpl-");
    await writeFiles(root, { "base/README.md": "hi", "modules/auth/a.txt": "a" });
    const { promise, projectDir } = await run(["auth"], root);
    const report = await promise;
    expect(report.warnings.length).toBeGreaterThan(0);
    expect((await fs.readJson(path.join(projectDir, "package.json"))).dependencies).toHaveProperty("jsonwebtoken");
  });
});

describe("generateEnvExample", () => {
  test("keeps the header on one line even with unusual store names", () => {
    const text = generateEnvExample({ storeName: "A\nB", envVariables: [{ key: "K", value: "", modules: ["m"] }] });
    expect(text.split("\n")[0]).toBe("# Environment variables for A B");
  });
});
