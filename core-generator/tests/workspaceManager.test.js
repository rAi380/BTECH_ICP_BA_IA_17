"use strict";

const fs = require("fs-extra");
const path = require("path");
const { WorkspaceManager, MARKER_FILE } = require("../src/zip/workspaceManager");
const { makeTempDir, removeTempDirs } = require("./helpers/tempDir");

afterAll(removeTempDirs);

async function setup() {
  const rootDir = await makeTempDir("cg-ws-root-");
  return { rootDir, manager: new WorkspaceManager({ rootDir }) };
}

describe("WorkspaceManager", () => {
  test("creates unique workspaces with a project folder and a marker file", async () => {
    const { manager, rootDir } = await setup();
    const all = await Promise.all(Array.from({ length: 20 }, () => manager.createWorkspace()));
    expect(new Set(all.map((w) => w.workspaceDir)).size).toBe(20);
    for (const w of all) {
      expect(path.dirname(w.workspaceDir)).toBe(rootDir);
      expect(await fs.pathExists(w.projectDir)).toBe(true);
      expect(await fs.pathExists(path.join(w.workspaceDir, MARKER_FILE))).toBe(true);
    }
    expect(manager.list()).toHaveLength(20);
  });

  test("cleanup removes the workspace and stops tracking it", async () => {
    const { manager } = await setup();
    const ws = await manager.createWorkspace();
    await fs.writeFile(path.join(ws.projectDir, "a.txt"), "x");
    expect(await manager.cleanup(ws)).toBe(true);
    expect(await fs.pathExists(ws.workspaceDir)).toBe(false);
    expect(manager.list()).toEqual([]);
    expect(await manager.cleanup(ws)).toBe(false); // already gone
  });

  test("cleanup accepts the workspace folder or its project folder", async () => {
    const { manager } = await setup();
    const a = await manager.createWorkspace();
    const b = await manager.createWorkspace();
    await manager.cleanup(a.workspaceDir);
    await manager.cleanup(b.projectDir);
    expect(await fs.pathExists(a.workspaceDir)).toBe(false);
    expect(await fs.pathExists(b.workspaceDir)).toBe(false);
  });

  test("never deletes unrelated directories", async () => {
    const { manager, rootDir } = await setup();
    const outside = await makeTempDir("cg-outside-");
    await fs.writeFile(path.join(outside, "keep.txt"), "keep");
    await expect(manager.cleanup(outside)).rejects.toMatchObject({ code: "WORKSPACE_ERROR" });
    await expect(manager.cleanup(rootDir)).rejects.toMatchObject({ code: "WORKSPACE_ERROR" });
    await expect(manager.cleanup(path.join(rootDir, ".."))).rejects.toMatchObject({ code: "WORKSPACE_ERROR" });
    await expect(manager.cleanup("")).rejects.toMatchObject({ code: "WORKSPACE_ERROR" });

    const lookalike = path.join(rootDir, "ws-lookalike"); // inside the root but not ours
    await fs.ensureDir(lookalike);
    await expect(manager.cleanup(lookalike)).rejects.toThrow(/not a generator workspace/);
    expect(await fs.pathExists(path.join(outside, "keep.txt"))).toBe(true);
    expect(await fs.pathExists(lookalike)).toBe(true);
  });

  test("cleanupAll removes everything this manager created", async () => {
    const { manager } = await setup();
    const [a, b] = [await manager.createWorkspace(), await manager.createWorkspace()];
    expect(await manager.cleanupAll()).toBe(2);
    expect(await fs.pathExists(a.workspaceDir) || await fs.pathExists(b.workspaceDir)).toBe(false);
  });

  test("withWorkspace cleans up after success and after failure", async () => {
    const { manager } = await setup();
    let seen;
    expect(await manager.withWorkspace(async (ws) => { seen = ws; return "ok"; })).toBe("ok");
    expect(await fs.pathExists(seen.workspaceDir)).toBe(false);
    await expect(manager.withWorkspace(async (ws) => { seen = ws; throw new Error("boom"); })).rejects.toThrow("boom");
    expect(await fs.pathExists(seen.workspaceDir)).toBe(false);
  });

  test("cleanupStale removes only old, marked workspaces", async () => {
    const { manager, rootDir } = await setup();
    const old = await manager.createWorkspace();
    const fresh = await manager.createWorkspace();
    const unmarked = path.join(rootDir, "ws-unmarked");
    await fs.ensureDir(unmarked);
    const past = new Date(Date.now() - 2 * 60 * 60 * 1000);
    await fs.utimes(old.workspaceDir, past, past);
    await fs.utimes(unmarked, past, past);

    expect(await manager.cleanupStale(60 * 60 * 1000)).toBe(1);
    expect(await fs.pathExists(old.workspaceDir)).toBe(false);
    expect(await fs.pathExists(fresh.workspaceDir)).toBe(true);
    expect(await fs.pathExists(unmarked)).toBe(true);
  });

  test("cleanupStale works when the root does not exist yet", async () => {
    const manager = new WorkspaceManager({ rootDir: path.join(await makeTempDir(), "missing") });
    expect(await manager.cleanupStale(0)).toBe(0);
  });
});
