"use strict";

const { mergeDependencies, pickVersion } = require("../src/assembler/dependencyMerger");

const base = () => ({ name: "shop", version: "1.0.0", dependencies: { express: "^4.19.2" }, devDependencies: { jest: "^29.0.0" }, scripts: { start: "node a.js" } });

describe("mergeDependencies", () => {
  test("adds module dependencies and keeps everything else in package.json", () => {
    const { packageJson, added, errors } = mergeDependencies(base(), [{ id: "payments", dependencies: [{ name: "razorpay", version: "^2.9.2" }] }]);
    expect(errors).toEqual([]);
    expect(added).toEqual(["razorpay"]);
    expect(packageJson.dependencies).toEqual({ express: "^4.19.2", razorpay: "^2.9.2" });
    expect(packageJson.devDependencies).toEqual({ jest: "^29.0.0" });
    expect(packageJson.scripts).toEqual({ start: "node a.js" });
    expect(packageJson.name).toBe("shop");
  });

  test("keeps dependencies and devDependencies separate", () => {
    const { packageJson } = mergeDependencies(base(), [{ id: "m", dependencies: [{ name: "nodemon", version: "^3.0.0", dev: true }] }]);
    expect(packageJson.devDependencies).toHaveProperty("nodemon");
    expect(packageJson.dependencies).not.toHaveProperty("nodemon");
  });

  test("avoids duplicates when several modules need the same package", () => {
    const dep = { name: "bcryptjs", version: "^2.4.3" };
    const { packageJson, added } = mergeDependencies(base(), [{ id: "a", dependencies: [dep] }, { id: "b", dependencies: [dep] }]);
    expect(added).toEqual(["bcryptjs"]);
    expect(Object.keys(packageJson.dependencies).filter((k) => k === "bcryptjs")).toHaveLength(1);
  });

  test("picks the higher of two compatible ranges", () => {
    const { packageJson, errors } = mergeDependencies(base(), [{ id: "a", dependencies: [{ name: "express", version: "^4.18.0" }] }]);
    expect(errors).toEqual([]);
    expect(packageJson.dependencies.express).toBe("^4.19.2");
  });

  test("detects incompatible version requirements and names the sources", () => {
    const { errors } = mergeDependencies(base(), [{ id: "legacy", dependencies: [{ name: "express", version: "^3.0.0" }] }]);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatchObject({ code: "INCOMPATIBLE_DEPENDENCY_VERSIONS", name: "express" });
    expect(errors[0].message).toMatch(/base wants \^4\.19\.2, legacy wants \^3\.0\.0/);
  });

  test("a package needed both as runtime and dev stays in dependencies, with a warning", () => {
    const { packageJson, warnings } = mergeDependencies(base(), [{ id: "a", dependencies: [{ name: "jest", version: "^29.0.0" }] }]);
    expect(packageJson.dependencies).toHaveProperty("jest");
    expect(packageJson.devDependencies).not.toHaveProperty("jest");
    expect(warnings).toHaveLength(1);
  });

  test("output is sorted and stays valid JSON", () => {
    const { packageJson } = mergeDependencies({}, [{ id: "a", dependencies: [{ name: "zod", version: "^3.0.0" }, { name: "axios", version: "^1.0.0" }] }]);
    expect(Object.keys(packageJson.dependencies)).toEqual(["axios", "zod"]);
    expect(() => JSON.parse(JSON.stringify(packageJson))).not.toThrow();
  });

  test("does not mutate its input", () => {
    const input = base();
    const copy = JSON.parse(JSON.stringify(input));
    mergeDependencies(input, [{ id: "a", dependencies: [{ name: "x", version: "1.0.0" }] }]);
    expect(input).toEqual(copy);
  });

  test("handles a missing base package.json and empty modules", () => {
    expect(mergeDependencies(undefined, []).packageJson).toEqual({ dependencies: {}, devDependencies: {} });
  });
});

describe("pickVersion", () => {
  test.each([
    [["^1.2.0", "^1.2.0"], { ok: true, version: "^1.2.0" }],
    [["^1.2.0", "~1.2.5"], { ok: true, version: "~1.2.5" }],
    [[">=1.0.0", "^2.1.0"], { ok: true, version: "^2.1.0" }],
    [["^1.0.0", "^2.0.0"], { ok: false }],
    [["latest", "^1.0.0"], { ok: false }],
    [["github:user/repo", "github:user/repo"], { ok: true, version: "github:user/repo" }],
  ])("%j -> %j", (versions, expected) => {
    expect(pickVersion(versions.map((version) => ({ version })))).toEqual(expected);
  });
});
