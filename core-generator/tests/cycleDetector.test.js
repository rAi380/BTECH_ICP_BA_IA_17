"use strict";

const { detectCycles } = require("../src/resolver/cycleDetector");

const graph = (edges) => Object.fromEntries(Object.entries(edges).map(([id, dependsOn]) => [id, { id, dependsOn }]));

describe("detectCycles", () => {
  test("finds A -> B -> C -> A", () => {
    expect(detectCycles(graph({ A: ["B"], B: ["C"], C: ["A"] }))).toEqual({ hasCycle: true, cycles: [["A", "B", "C", "A"]] });
  });

  test("finds a direct cycle (A <-> B)", () => {
    expect(detectCycles(graph({ A: ["B"], B: ["A"] })).cycles).toEqual([["A", "B", "A"]]);
  });

  test("finds a self dependency", () => {
    expect(detectCycles(graph({ A: ["A"] })).cycles).toEqual([["A", "A"]]);
  });

  test("returns no cycle for the built-in registry", () => {
    const { getRegistry } = require("../src/catalogue/moduleRegistry");
    expect(detectCycles(getRegistry())).toEqual({ hasCycle: false, cycles: [] });
  });

  test("a diamond shaped graph is not a cycle", () => {
    expect(detectCycles(graph({ A: ["B", "C"], B: ["D"], C: ["D"], D: [] })).hasCycle).toBe(false);
  });

  test("finds a cycle that does not include the first module", () => {
    expect(detectCycles(graph({ A: ["B"], B: ["C"], C: ["B"] })).cycles).toEqual([["B", "C", "B"]]);
  });

  test("reports separate cycles once each", () => {
    const { cycles } = detectCycles(graph({ A: ["B"], B: ["A"], C: ["D"], D: ["C"] }));
    expect(cycles).toHaveLength(2);
  });

  test("accepts an array registry and ignores unknown dependencies", () => {
    expect(detectCycles([{ id: "A", dependsOn: ["ghost"] }])).toEqual({ hasCycle: false, cycles: [] });
    expect(detectCycles([{ id: "A", dependsOn: ["B"] }, { id: "B", dependsOn: ["A"] }]).hasCycle).toBe(true);
  });

  test("handles empty or invalid registries without throwing", () => {
    expect(detectCycles({})).toEqual({ hasCycle: false, cycles: [] });
    expect(detectCycles(undefined)).toEqual({ hasCycle: false, cycles: [] });
    expect(detectCycles({ A: {} })).toEqual({ hasCycle: false, cycles: [] });
  });

  test("terminates on a long chain and a large cycle", () => {
    const edges = {};
    for (let i = 0; i < 500; i++) edges[`M${i}`] = [`M${(i + 1) % 500}`];
    const result = detectCycles(graph(edges));
    expect(result.hasCycle).toBe(true);
    expect(result.cycles[0]).toHaveLength(501);
  });
});
