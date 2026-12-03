"use strict";

const { validateRegistryDefinitions, validateOptions, validateCombination } = require("../src/resolver/conflictValidator");
const { getModules, getRegistry } = require("../src/catalogue/moduleRegistry");

const codes = (result) => result.errors.map((e) => e.code);
const def = (id, extra = {}) => ({
  id, name: id, description: id, version: "1.0.0", dependsOn: [], options: {}, envKeys: [],
  templatePath: `modules/${id}`, backendRoutes: [], frontendRoutes: [], navigationItems: [], dependencies: [], ...extra,
});

describe("validateRegistryDefinitions", () => {
  test("the built-in registry is valid", () => {
    expect(validateRegistryDefinitions(getModules())).toEqual({ valid: true, errors: [] });
  });

  test("detects duplicate module definitions", () => {
    expect(codes(validateRegistryDefinitions([def("a"), def("a")]))).toContain("DUPLICATE_MODULE");
  });

  test("detects missing dependencies", () => {
    const result = validateRegistryDefinitions([def("a", { dependsOn: ["ghost"] })]);
    expect(codes(result)).toContain("MISSING_DEPENDENCY");
  });

  test("detects circular dependencies", () => {
    const result = validateRegistryDefinitions([def("a", { dependsOn: ["b"] }), def("b", { dependsOn: ["a"] })]);
    expect(result.errors.find((e) => e.code === "CIRCULAR_DEPENDENCY").cycle).toEqual(["a", "b", "a"]);
  });

  test("detects invalid definitions", () => {
    expect(codes(validateRegistryDefinitions([{ id: "x" }]))).toContain("INVALID_MODULE_DEFINITION");
  });

  test("detects conflictsWith problems", () => {
    const result = validateRegistryDefinitions([def("a", { dependsOn: ["b"], conflictsWith: ["b", "ghost"] }), def("b")]);
    expect(codes(result)).toEqual(expect.arrayContaining(["MODULE_CONFLICT", "UNKNOWN_MODULE"]));
  });
});

describe("validateOptions", () => {
  test("accepts valid options", () => {
    expect(validateOptions({ payments: { provider: "razorpay", mode: "live" } }, getRegistry()).valid).toBe(true);
  });

  test("rejects an unsupported value and lists the allowed ones", () => {
    const result = validateOptions({ payments: { mode: "sandbox" } }, getRegistry());
    expect(result.errors[0]).toMatchObject({ code: "UNSUPPORTED_OPTION_VALUE", allowed: ["test", "live"], field: "options.payments.mode" });
  });

  test("rejects an unknown option name and unknown module", () => {
    expect(codes(validateOptions({ payments: { color: "red" } }, getRegistry()))).toEqual(["UNSUPPORTED_OPTION"]);
    expect(codes(validateOptions({ bitcoin: {} }, getRegistry()))).toEqual(["UNKNOWN_MODULE"]);
  });

  test("rejects non-object options", () => {
    expect(codes(validateOptions("x", getRegistry()))).toEqual(["INVALID_OPTIONS"]);
    expect(codes(validateOptions({ payments: "x" }, getRegistry()))).toEqual(["INVALID_OPTIONS"]);
  });

  test("flags options for modules that are not in the project", () => {
    const result = validateOptions({ payments: { mode: "test" } }, getRegistry(), { activeModules: ["auth"] });
    expect(codes(result)).toEqual(["OPTIONS_FOR_UNSELECTED_MODULE"]);
  });

  test("detects conflicting options declared by a module", () => {
    const registry = [def("pay", {
      options: { provider: ["a", "b"], mode: ["test", "live"] },
      conflictingOptions: [{ when: { provider: "b" }, forbids: { mode: ["live"] }, message: "b cannot go live" }],
    })];
    expect(codes(validateOptions({ pay: { provider: "b", mode: "live" } }, registry))).toEqual(["CONFLICTING_OPTIONS"]);
    expect(validateOptions({ pay: { provider: "b", mode: "test" } }, registry).valid).toBe(true);
    expect(validateOptions({ pay: { provider: "a", mode: "live" } }, registry).valid).toBe(true);
  });
});

describe("validateCombination", () => {
  test("a complete dependency set is valid", () => {
    expect(validateCombination({ resolvedModules: ["auth", "products", "cart"] }, getRegistry()).valid).toBe(true);
  });

  test("reports missing dependencies", () => {
    const result = validateCombination({ resolvedModules: ["cart"] }, getRegistry());
    expect(result.errors.map((e) => e.dependency).sort()).toEqual(["auth", "products"]);
  });

  test("reports unknown modules", () => {
    expect(codes(validateCombination({ resolvedModules: ["ghost"] }, getRegistry()))).toEqual(["UNKNOWN_MODULE"]);
  });

  test("reports modules that cannot be combined (either side declares it)", () => {
    const registry = [def("a", { conflictsWith: ["b"] }), def("b"), def("c"), def("d", { conflictsWith: ["c"] })];
    expect(codes(validateCombination({ resolvedModules: ["a", "b"] }, registry))).toEqual(["MODULE_CONFLICT"]);
    expect(codes(validateCombination({ resolvedModules: ["c", "d"] }, registry))).toEqual(["MODULE_CONFLICT"]);
    expect(validateCombination({ resolvedModules: ["a", "c"] }, registry).valid).toBe(true);
  });

  test("reports circular dependencies and bad input", () => {
    const registry = [def("a", { dependsOn: ["b"] }), def("b", { dependsOn: ["a"] })];
    expect(codes(validateCombination({ resolvedModules: ["a", "b"] }, registry))).toContain("CIRCULAR_DEPENDENCY");
    expect(codes(validateCombination({ resolvedModules: "a" }, registry))).toEqual(["INVALID_INPUT"]);
  });

  test("includes option errors", () => {
    const result = validateCombination({ resolvedModules: ["auth"], options: { payments: { mode: "test" } } }, getRegistry());
    expect(codes(result)).toEqual(["OPTIONS_FOR_UNSELECTED_MODULE"]);
  });
});
