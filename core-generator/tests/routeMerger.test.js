"use strict";

const {
  collectBackendRoutes, generateBackendRoutesFile, collectFrontendRoutes, generateFrontendRoutesFile,
} = require("../src/assembler/routeMerger");
const { collectNavigation, generateNavigationFile } = require("../src/assembler/navMerger");
const { getRegistry } = require("../src/catalogue/moduleRegistry");

const mod = (id, extra = {}) => ({ id, backendRoutes: [], frontendRoutes: [], navigationItems: [], ...extra });
const route = (mountPath, variableName, routeFile = `server/routes/${variableName}.js`) => ({ mountPath, variableName, routeFile });

describe("routeMerger", () => {
  test("collects only resolved modules, in order", () => {
    const { routes, errors } = collectBackendRoutes(["auth", "products"], getRegistry());
    expect(errors).toEqual([]);
    expect(routes.map((r) => r.mountPath)).toEqual(["/api/auth", "/api/products"]);
  });

  test("avoids duplicate registrations (same module listed twice or identical route)", () => {
    const registry = { a: mod("a", { backendRoutes: [route("/x", "xRoutes")] }), b: mod("b", { backendRoutes: [route("/x", "xRoutes")] }) };
    const { routes, errors } = collectBackendRoutes(["a", "a", "b"], registry);
    expect(routes).toHaveLength(1);
    expect(errors).toEqual([]);
  });

  test("reports conflicting mount paths and variable names", () => {
    const registry = {
      a: mod("a", { backendRoutes: [route("/x", "aRoutes")] }),
      b: mod("b", { backendRoutes: [route("/x", "bRoutes")] }),
      c: mod("c", { backendRoutes: [route("/c", "aRoutes", "other.js")] }),
    };
    const { errors } = collectBackendRoutes(["a", "b", "c"], registry);
    expect(errors.map((e) => e.code)).toEqual(["DUPLICATE_ROUTE", "DUPLICATE_ROUTE"]);
    expect(errors[0].message).toContain("/x");
    expect(errors[1].message).toContain("aRoutes");
  });

  test("generates a CommonJS registration file with relative requires", () => {
    const text = generateBackendRoutesFile([{ module: "auth", mountPath: "/api/auth", routeFile: "server/routes/auth.routes.js", variableName: "authRoutes" }]);
    expect(text).toContain('const authRoutes = require("./auth.routes");');
    expect(text).toContain('{ module: "auth", mountPath: "/api/auth", router: authRoutes }');
    expect(text).toContain("function registerRoutes(app)");
    expect(() => new Function("require", "module", text.replace('"use strict";', "")) ).not.toThrow();
  });

  test("computes require paths for files in other folders", () => {
    const text = generateBackendRoutesFile([{ module: "a", mountPath: "/a", routeFile: "server/modules/a/routes.js", variableName: "aRoutes" }], "server/routes/index.js");
    expect(text).toContain('require("../modules/a/routes")');
  });

  test("an empty module list still produces a valid file", () => {
    const text = generateBackendRoutesFile([]);
    expect(text).toContain("const routes = [\n\n];");
  });

  test("escapes unusual characters safely", () => {
    const text = generateBackendRoutesFile([{ module: "a", mountPath: '/a"b', routeFile: "r.js", variableName: "r" }]);
    expect(text).toContain('"/a\\"b"');
  });

  test("frontend routes: dedupe, conflicts and generated imports", () => {
    const registry = {
      a: mod("a", { frontendRoutes: [{ path: "/p", component: "P", file: "client/src/pages/P.jsx" }] }),
      b: mod("b", { frontendRoutes: [{ path: "/p", component: "Other", file: "client/src/pages/Other.jsx" }] }),
    };
    expect(collectFrontendRoutes(["a", "b"], registry).errors[0].code).toBe("DUPLICATE_ROUTE");
    const { routes } = collectFrontendRoutes(["a"], registry);
    const text = generateFrontendRoutesFile(routes);
    expect(text).toContain('import P from "../pages/P.jsx";');
    expect(text).toContain('component: P');
  });
});

describe("navMerger", () => {
  const nav = (id, extra = {}) => ({ id, label: id.toUpperCase(), path: `/${id}`, ...extra });

  test("collects items from resolved modules, sorted by order then label", () => {
    const { items } = collectNavigation(["auth", "products", "cart", "wishlist"], getRegistry());
    expect(items.map((i) => i.id)).toEqual(["products-list", "cart-view", "wishlist-view", "auth-login"]);
  });

  test("applies defaults", () => {
    const { items } = collectNavigation(["a"], { a: mod("a", { navigationItems: [nav("x")] }) });
    expect(items[0]).toMatchObject({ order: 100, requiresAuth: false, adminOnly: false, module: "a" });
  });

  test("collapses identical duplicates", () => {
    const registry = { a: mod("a", { navigationItems: [nav("x")] }), b: mod("b", { navigationItems: [nav("x")] }) };
    const { items, errors } = collectNavigation(["a", "b"], registry);
    expect(items).toHaveLength(1);
    expect(errors).toEqual([]);
  });

  test("reports different items that share an id, warns about shared paths", () => {
    const registry = {
      a: mod("a", { navigationItems: [nav("x")] }),
      b: mod("b", { navigationItems: [nav("x", { label: "Different" })] }),
      c: mod("c", { navigationItems: [nav("y", { path: "/x" })] }),
    };
    const { errors, warnings } = collectNavigation(["a", "b", "c"], registry);
    expect(errors[0].code).toBe("DUPLICATE_NAVIGATION");
    expect(warnings[0].message).toContain("/x");
  });

  test("generates an ES module with the items as JSON", () => {
    const text = generateNavigationFile([{ id: "x", label: "X", path: "/x" }]);
    expect(text).toContain("export const navigation = [");
    expect(text).toContain("export default navigation;");
  });
});
