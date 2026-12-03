"use strict";

const fs = require("fs-extra");
const path = require("path");
const { PassThrough, Writable } = require("stream");
const { generateZip, streamZip } = require("../src/zip/zipGenerator");
const { WorkspaceManager } = require("../src/zip/workspaceManager");
const { listZipEntries } = require("./helpers/zipReader");
const { makeTempDir, removeTempDirs, writeFiles } = require("./helpers/tempDir");

afterAll(removeTempDirs);

async function sampleProject() {
  const dir = await makeTempDir("cg-zip-src-");
  await writeFiles(dir, {
    "package.json": '{"name":"x"}',
    ".env.example": "PORT=5000",
    "server/index.js": "console.log(1);",
    "client/src/pages/Home.jsx": "export default () => null;",
  });
  return dir;
}

function collect(stream) {
  const chunks = [];
  stream.on("data", (c) => chunks.push(c));
  return () => Buffer.concat(chunks);
}

describe("generateZip", () => {
  test("creates a valid ZIP containing the whole project, including dotfiles", async () => {
    const dir = await sampleProject();
    const out = path.join(await makeTempDir(), "nested", "store.zip");
    const result = await generateZip(dir, out);
    expect(result.zipPath).toBe(out);
    expect(result.bytes).toBeGreaterThan(0);

    const buffer = await fs.readFile(out);
    expect(buffer.readUInt32LE(0)).toBe(0x04034b50); // local file header signature "PK\x03\x04"
    const names = listZipEntries(buffer).filter((n) => !n.endsWith("/")).sort();
    expect(names).toEqual([".env.example", "client/src/pages/Home.jsx", "package.json", "server/index.js"]);
    expect(await fs.readdir(path.dirname(out))).toEqual(["store.zip"]); // no leftover .partial file
  });

  test("files are stored at the root of the ZIP (no wrapping folder)", async () => {
    const dir = await sampleProject();
    const out = path.join(await makeTempDir(), "a.zip");
    await generateZip(dir, out);
    expect(listZipEntries(await fs.readFile(out)).every((n) => !n.startsWith(path.basename(dir)))).toBe(true);
  });

  test("overwrites an existing ZIP by default and can refuse to", async () => {
    const dir = await sampleProject();
    const out = path.join(await makeTempDir(), "a.zip");
    await fs.writeFile(out, "old");
    await generateZip(dir, out);
    expect((await fs.readFile(out)).readUInt32LE(0)).toBe(0x04034b50);
    await expect(generateZip(dir, out, { overwrite: false })).rejects.toMatchObject({ code: "OUTPUT_EXISTS" });
  });

  test.each([
    ["a missing directory", async () => [path.join(await makeTempDir(), "nope"), "a.zip"]],
    ["an empty directory", async () => [await makeTempDir(), "a.zip"]],
    ["a file instead of a directory", async () => { const d = await makeTempDir(); await writeFiles(d, { "f.txt": "x" }); return [path.join(d, "f.txt"), "a.zip"]; }],
    ["a non-zip output name", async () => [await sampleProject(), "a.txt"]],
    ["an empty path", async () => ["", "a.zip"]],
  ])("rejects %s with a ZipError and writes nothing", async (_label, args) => {
    const outDir = await makeTempDir();
    const [project, name] = await args();
    await expect(generateZip(project, path.join(outDir, name))).rejects.toMatchObject({ name: "ZipError" });
    expect(await fs.readdir(outDir)).toEqual([]);
  });

  test("refuses to write the ZIP inside the folder it archives", async () => {
    const dir = await sampleProject();
    await expect(generateZip(dir, path.join(dir, "self.zip"))).rejects.toThrow(/inside the project folder/);
  });

  test("a failing write leaves no partial or final file behind", async () => {
    const dir = await sampleProject();
    const outDir = await makeTempDir();
    const blocker = path.join(outDir, "blocker");
    await fs.writeFile(blocker, "i am a file, not a folder");
    await expect(generateZip(dir, path.join(blocker, "out.zip"))).rejects.toThrow();
    expect(await fs.readdir(outDir)).toEqual(["blocker"]);
  });

  test("cleans up the workspace after success", async () => {
    const manager = new WorkspaceManager({ rootDir: await makeTempDir("cg-ws-") });
    const ws = await manager.createWorkspace();
    await writeFiles(ws.projectDir, { "a.txt": "a" });
    await generateZip(ws.projectDir, path.join(await makeTempDir(), "a.zip"), { cleanupWorkspace: ws, workspaceManager: manager });
    expect(await fs.pathExists(ws.workspaceDir)).toBe(false);
  });

  test("cleans up the workspace after failure", async () => {
    const manager = new WorkspaceManager({ rootDir: await makeTempDir("cg-ws-") });
    const ws = await manager.createWorkspace(); // project folder stays empty -> ZipError
    await expect(generateZip(ws.projectDir, path.join(await makeTempDir(), "a.zip"), { cleanupWorkspace: ws, workspaceManager: manager })).rejects.toThrow();
    expect(await fs.pathExists(ws.workspaceDir)).toBe(false);
  });
});

describe("streamZip", () => {
  test("streams a complete ZIP into a writable stream", async () => {
    const dir = await sampleProject();
    const sink = new PassThrough();
    const read = collect(sink);
    const result = await streamZip(dir, sink);
    const names = listZipEntries(read()).filter((n) => !n.endsWith("/")).sort();
    expect(names).toEqual([".env.example", "client/src/pages/Home.jsx", "package.json", "server/index.js"]);
    expect(result.bytes).toBe(read().length);
  });

  test("works with an Express-like response object (plain Writable)", async () => {
    const dir = await sampleProject();
    const chunks = [];
    const res = new Writable({ write(chunk, _enc, cb) { chunks.push(chunk); cb(); } });
    await streamZip(dir, res);
    expect(listZipEntries(Buffer.concat(chunks)).length).toBeGreaterThan(0);
  });

  test("resolves only after the destination has finished", async () => {
    const dir = await sampleProject();
    let finished = false;
    const slow = new Writable({ write(_c, _e, cb) { setTimeout(cb, 5); }, final(cb) { finished = true; cb(); } });
    await streamZip(dir, slow);
    expect(finished).toBe(true);
  });

  test("rejects when the destination stream errors", async () => {
    const dir = await sampleProject();
    const broken = new Writable({ write(_c, _e, cb) { cb(new Error("disk full")); } });
    await expect(streamZip(dir, broken)).rejects.toThrow(/disk full/);
  });

  test("rejects when the destination closes early (client cancelled download)", async () => {
    const dir = await sampleProject();
    const sink = new PassThrough();
    sink.once("data", () => sink.destroy());
    await expect(streamZip(dir, sink)).rejects.toMatchObject({ name: "ZipError" });
  });

  test("rejects invalid arguments", async () => {
    await expect(streamZip(await sampleProject(), {})).rejects.toMatchObject({ name: "ZipError" });
    await expect(streamZip(path.join(await makeTempDir(), "nope"), new PassThrough())).rejects.toMatchObject({ name: "ZipError" });
  });

  test("cleans up the workspace afterwards", async () => {
    const manager = new WorkspaceManager({ rootDir: await makeTempDir("cg-ws-") });
    const ws = await manager.createWorkspace();
    await writeFiles(ws.projectDir, { "a.txt": "a" });
    const sink = new PassThrough();
    sink.resume();
    await streamZip(ws.projectDir, sink, { cleanupWorkspace: ws, workspaceManager: manager });
    expect(await fs.pathExists(ws.workspaceDir)).toBe(false);
  });
});
