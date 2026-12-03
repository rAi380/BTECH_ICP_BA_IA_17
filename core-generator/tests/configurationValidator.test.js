"use strict";

const { validateConfiguration } = require("../src/validators/configurationValidator");

const valid = () => ({
  storeName: "Bloom Boutique",
  description: "Online fashion store",
  currency: "INR",
  theme: "dark",
  selectedModules: ["products", "cart", "orders", "payments"],
  options: { payments: { provider: "razorpay", mode: "test" } },
});

describe("validateConfiguration", () => {
  test("accepts the example configuration", () => {
    const result = validateConfiguration(valid());
    expect(result.valid).toBe(true);
    expect(result.errors).toEqual([]);
    expect(result.configuration).toEqual(valid());
  });

  test("normalizes values and applies defaults", () => {
    const result = validateConfiguration({ storeName: "  Shop  ", currency: "inr", selectedModules: [" auth ", "auth"], theme: "DARK" });
    expect(result.configuration).toEqual({ storeName: "Shop", description: "", currency: "INR", theme: "dark", selectedModules: ["auth"], options: {} });
    expect(result.warnings.map((w) => w.code)).toEqual(["DUPLICATE_MODULE"]);
  });

  test("defaults the theme to light", () => {
    expect(validateConfiguration({ storeName: "S", currency: "USD", selectedModules: ["auth"] }).configuration.theme).toBe("light");
  });

  test("does not modify the input object", () => {
    const input = valid();
    const copy = JSON.parse(JSON.stringify(input));
    validateConfiguration(input);
    expect(input).toEqual(copy);
  });

  test("reports every missing required field", () => {
    const result = validateConfiguration({});
    expect(result.valid).toBe(false);
    expect(result.configuration).toBeNull();
    expect(result.errors.map((e) => e.field).sort()).toEqual(["currency", "selectedModules", "storeName"]);
    expect(result.errors.every((e) => e.code === "MISSING_FIELD")).toBe(true);
  });

  test.each([
    ["non-object", null],
    ["array", []],
    ["string", "config"],
  ])("rejects %s configuration", (_l, input) => {
    const result = validateConfiguration(input);
    expect(result.valid).toBe(false);
    expect(result.errors[0].code).toBe("INVALID_CONFIGURATION");
  });

  test.each([
    ["blank storeName", { storeName: "   " }, "storeName"],
    ["long storeName", { storeName: "x".repeat(101) }, "storeName"],
    ["numeric storeName", { storeName: 5 }, "storeName"],
    ["bad currency", { currency: "RUPEES" }, "currency"],
    ["bad theme", { theme: "neon" }, "theme"],
    ["bad description type", { description: 12 }, "description"],
    ["empty module list", { selectedModules: [] }, "selectedModules"],
    ["modules not an array", { selectedModules: "auth" }, "selectedModules"],
  ])("rejects %s", (_l, patch, field) => {
    const result = validateConfiguration({ ...valid(), ...patch });
    expect(result.valid).toBe(false);
    expect(result.errors.map((e) => e.field)).toContain(field);
  });

  test("rejects unknown modules with the position in the field name", () => {
    const result = validateConfiguration({ ...valid(), selectedModules: ["auth", "bitcoin"] });
    expect(result.errors[0]).toMatchObject({ code: "UNKNOWN_MODULE", field: "selectedModules[1]", moduleId: "bitcoin" });
  });

  test("rejects unsupported option values and unknown options", () => {
    const result = validateConfiguration({ ...valid(), options: { payments: { provider: "paypal", colour: "x" } } });
    expect(result.errors.map((e) => e.code).sort()).toEqual(["UNSUPPORTED_OPTION", "UNSUPPORTED_OPTION_VALUE"]);
  });

  test("warns about unknown top-level fields instead of silently ignoring them", () => {
    const result = validateConfiguration({ ...valid(), coupon: "FREE" });
    expect(result.valid).toBe(true);
    expect(result.warnings[0]).toMatchObject({ field: "coupon" });
    expect(result.configuration).not.toHaveProperty("coupon");
  });

  test("does not resolve dependencies (cart alone stays cart alone)", () => {
    expect(validateConfiguration({ storeName: "S", currency: "USD", selectedModules: ["cart"] }).configuration.selectedModules).toEqual(["cart"]);
  });
});
