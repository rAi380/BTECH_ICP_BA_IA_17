"use strict";

const { resolveDependencies } = require("../src/resolver/dependencyResolver");

describe("resolveDependencies - single modules", () => {
  test("auth resolves auth only", () => {
    const r = resolveDependencies(["auth"]);
    expect(r).toMatchObject({ success: true, selectedModules: ["auth"], resolvedModules: ["auth"], autoAdded: [], explanations: [], errors: [] });
  });

  test("products resolves products only", () => {
    const r = resolveDependencies(["products"]);
    expect(r.resolvedModules).toEqual(["products"]);
    expect(r.autoAdded).toEqual([]);
  });

  test("cart resolves auth, products, cart", () => {
    const r = resolveDependencies(["cart"]);
    expect(r.resolvedModules).toEqual(["auth", "products", "cart"]);
    expect(r.autoAdded).toEqual(["auth", "products"]);
  });

  test("orders resolves auth, products, cart, orders", () => {
    const r = resolveDependencies(["orders"]);
    expect(r.resolvedModules).toEqual(["auth", "products", "cart", "orders"]);
    expect(r.autoAdded).toEqual(["auth", "products", "cart"]);
  });

  test("payments resolves the full chain in dependency-first order", () => {
    const r = resolveDependencies(["payments"]);
    expect(r.success).toBe(true);
    expect(r.selectedModules).toEqual(["payments"]);
    expect(r.resolvedModules).toEqual(["auth", "products", "cart", "orders", "payments"]);
    expect(r.autoAdded).toEqual(["auth", "products", "cart", "orders"]);
  });

  test.each([["admin", ["auth", "admin"]], ["reviews", ["auth", "products", "reviews"]], ["wishlist", ["auth", "products", "wishlist"]]])(
    "%s resolves %j", (id, expected) => {
      expect(resolveDependencies([id]).resolvedModules).toEqual(expected);
    });
});

describe("resolveDependencies - combinations", () => {
  test("every module always appears after its dependencies", () => {
    const r = resolveDependencies(["wishlist", "payments", "admin", "reviews"]);
    const position = Object.fromEntries(r.resolvedModules.map((id, i) => [id, i]));
    for (const [id, deps] of Object.entries(r.dependencyGraph)) deps.forEach((d) => expect(position[d]).toBeLessThan(position[id]));
  });

  test("duplicates in the selection and in the graph are removed", () => {
    const r = resolveDependencies(["cart", "cart", "auth", "orders"]);
    expect(r.selectedModules).toEqual(["cart", "auth", "orders"]);
    expect(new Set(r.resolvedModules).size).toBe(r.resolvedModules.length);
    expect(r.autoAdded).toEqual(["products"]);
  });

  test("a selected module is never reported as auto-added", () => {
    const r = resolveDependencies(["auth", "cart"]);
    expect(r.autoAdded).toEqual(["products"]);
  });

  test("returns the dependency graph for resolved modules only", () => {
    const r = resolveDependencies(["cart"]);
    expect(r.dependencyGraph).toEqual({ auth: [], products: [], cart: ["auth", "products"] });
  });

  test("an empty selection is valid and resolves nothing", () => {
    expect(resolveDependencies([])).toMatchObject({ success: true, resolvedModules: [], autoAdded: [] });
  });
});

describe("resolveDependencies - explanations", () => {
  test("explains every auto-added module exactly once, including indirect ones", () => {
    const r = resolveDependencies(["payments"]);
    expect(r.explanations.map((e) => e.module).sort()).toEqual(["auth", "cart", "orders", "products"]);
    const byModule = Object.fromEntries(r.explanations.map((e) => [e.module, e]));
    expect(byModule.auth.message).toBe("auth is required by payments.");
    expect(byModule.orders.message).toBe("orders is required by payments.");
    expect(byModule.cart.requiredBy).toBe("orders");
    expect(byModule.products.requiredBy).toBe("cart");
    expect(byModule.products.chain).toEqual(["payments", "orders", "cart", "products"]);
    expect(byModule.products.message).toContain("payments -> orders -> cart -> products");
  });

  test("lists the other modules that also need a shared dependency", () => {
    const r = resolveDependencies(["payments"]);
    const auth = r.explanations.find((e) => e.module === "auth");
    expect(auth.alsoRequiredBy.sort()).toEqual(["cart", "orders"]);
  });

  test("selected modules get no explanation", () => {
    const r = resolveDependencies(["auth", "cart"]);
    expect(r.explanations.map((e) => e.module)).toEqual(["products"]);
  });
});

describe("resolveDependencies - errors", () => {
  test("unknown module", () => {
    const r = resolveDependencies(["payments", "bitcoin"]);
    expect(r.success).toBe(false);
    expect(r.resolvedModules).toEqual([]);
    expect(r.errors[0]).toMatchObject({ code: "UNKNOWN_MODULE", moduleId: "bitcoin" });
  });

  test("invalid input types never throw", () => {
    expect(resolveDependencies("auth").errors[0].code).toBe("INVALID_INPUT");
    expect(resolveDependencies(undefined).success).toBe(false);
    expect(resolveDependencies([42, "", null]).errors.map((e) => e.code)).toEqual(["INVALID_MODULE_ID", "INVALID_MODULE_ID", "INVALID_MODULE_ID"]);
  });

  test("prototype-pollution style IDs are rejected as unknown", () => {
    expect(resolveDependencies(["__proto__", "constructor"]).errors.map((e) => e.code)).toEqual(["UNKNOWN_MODULE", "UNKNOWN_MODULE"]);
  });

  test("detects circular dependencies in a custom registry", () => {
    const registry = { A: { dependsOn: ["B"] }, B: { dependsOn: ["C"] }, C: { dependsOn: ["A"] } };
    const r = resolveDependencies(["A"], { registry });
    expect(r.success).toBe(false);
    expect(r.errors[0]).toMatchObject({ code: "CIRCULAR_DEPENDENCY", cycle: ["A", "B", "C", "A"] });
  });

  test("a cycle that is not reachable from the selection does not block it", () => {
    const registry = { X: { dependsOn: [] }, A: { dependsOn: ["B"] }, B: { dependsOn: ["A"] } };
    expect(resolveDependencies(["X"], { registry }).success).toBe(true);
  });

  test("reports a dependency that is missing from the registry", () => {
    const r = resolveDependencies(["A"], { registry: { A: { dependsOn: ["ghost"] } } });
    expect(r.errors[0]).toMatchObject({ code: "MISSING_DEPENDENCY", moduleId: "A", dependency: "ghost" });
  });
});
