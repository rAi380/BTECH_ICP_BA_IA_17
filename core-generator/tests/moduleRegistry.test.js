"use strict";

const { getModules, getModule, hasModule, getModuleIds, getRegistry } = require("../src/catalogue/moduleRegistry");
const { validateModuleDefinition, REQUIRED_FIELDS } = require("../src/catalogue/moduleSchema");

describe("moduleRegistry", () => {
  const expected = {
    auth: [], products: [], cart: ["auth", "products"], orders: ["auth", "cart"],
    payments: ["auth", "orders"], admin: ["auth"], reviews: ["auth", "products"], wishlist: ["auth", "products"],
  };

  test("defines the eight required modules with the right dependencies", () => {
    expect(getModuleIds().sort()).toEqual(Object.keys(expected).sort());
    for (const [id, deps] of Object.entries(expected)) expect(getModule(id).dependsOn).toEqual(deps);
  });

  test("uses the required display names", () => {
    expect(getModule("admin").name).toBe("Admin Dashboard");
    expect(getModule("auth").name).toBe("Authentication");
  });

  test("every module has every required field and passes the schema", () => {
    for (const mod of getModules()) {
      REQUIRED_FIELDS.forEach((field) => expect(mod).toHaveProperty(field));
      expect(validateModuleDefinition(mod)).toEqual({ valid: true, errors: [] });
    }
  });

  test("payments exposes provider/mode options and Razorpay env keys", () => {
    const payments = getModule("payments");
    expect(payments.options).toEqual({ provider: ["razorpay"], mode: ["test", "live"] });
    expect(payments.envKeys).toEqual(["RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET"]);
    expect(payments.templatePath).toBe("modules/payments");
  });

  test("returns null / false for unknown IDs and prototype keys", () => {
    expect(getModule("nope")).toBeNull();
    expect(getModule("constructor")).toBeNull();
    expect(hasModule("__proto__")).toBe(false);
    expect(hasModule("auth")).toBe(true);
  });

  test("getModules returns copies so callers cannot corrupt the registry", () => {
    const list = getModules();
    list[0].name = "HACKED";
    list[0].dependsOn.push("x");
    expect(getModule("auth").name).toBe("Authentication");
    expect(getModule("auth").dependsOn).toEqual([]);
  });

  test("the internal registry is frozen", () => {
    expect(Object.isFrozen(getRegistry())).toBe(true);
    expect(Object.isFrozen(getRegistry().auth.dependsOn)).toBe(true);
  });
});

describe("moduleSchema", () => {
  const valid = () => getModule("auth");

  test("reports missing fields", () => {
    const bad = valid();
    delete bad.templatePath;
    const { valid: ok, errors } = validateModuleDefinition(bad);
    expect(ok).toBe(false);
    expect(errors[0]).toMatchObject({ code: "INVALID_MODULE_DEFINITION", field: "templatePath" });
  });

  test.each([
    ["non-object", "text"],
    ["bad id", { ...valid(), id: "1bad id" }],
    ["bad version", { ...valid(), version: "one" }],
    ["duplicate dependsOn", { ...valid(), dependsOn: ["a", "a"] }],
    ["empty option list", { ...valid(), options: { mode: [] } }],
    ["lowercase env key", { ...valid(), envKeys: ["jwt_secret"] }],
    ["path traversal templatePath", { ...valid(), templatePath: "../secret" }],
    ["route without leading slash", { ...valid(), backendRoutes: [{ mountPath: "api", routeFile: "a.js", variableName: "x" }] }],
    ["invalid variableName", { ...valid(), backendRoutes: [{ mountPath: "/a", routeFile: "a.js", variableName: "1x" }] }],
    ["nav item without label", { ...valid(), navigationItems: [{ id: "a", path: "/a" }] }],
    ["dependency without version", { ...valid(), dependencies: [{ name: "x" }] }],
  ])("rejects %s", (_label, def) => {
    expect(validateModuleDefinition(def).valid).toBe(false);
  });
});
