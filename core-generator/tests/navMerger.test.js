"use strict";

// Navigation merging is covered together with route merging in routeMerger.test.js.
// This file checks the file-writing part.
const fs = require("fs-extra");
const path = require("path");
const { writeNavigationFile } = require("../src/assembler/navMerger");
const { getRegistry } = require("../src/catalogue/moduleRegistry");
const { makeTempDir, removeTempDirs } = require("./helpers/tempDir");

afterAll(removeTempDirs);

describe("writeNavigationFile", () => {
  test("writes the central navigation config and refuses to overwrite", async () => {
    const dir = await makeTempDir();
    const result = await writeNavigationFile(dir, ["auth", "products"], getRegistry());
    expect(result.items.map((i) => i.id)).toEqual(["products-list", "auth-login"]);
    expect(await fs.pathExists(path.join(dir, "client/src/config/navigation.js"))).toBe(true);
    await expect(writeNavigationFile(dir, ["auth"], getRegistry())).rejects.toThrow();
  });

  test("throws an AssemblyError for conflicting navigation items", async () => {
    const mod = (label) => ({ id: "m", navigationItems: [{ id: "x", label, path: "/x" }] });
    const registry = { a: mod("One"), b: mod("Two") };
    await expect(writeNavigationFile(await makeTempDir(), ["a", "b"], registry)).rejects.toMatchObject({ code: "DUPLICATE_NAVIGATION" });
  });
});
