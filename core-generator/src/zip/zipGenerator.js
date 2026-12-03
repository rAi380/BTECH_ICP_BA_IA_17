"use strict";

const fs = require("fs-extra");
const path = require("path");
const archiver = require("archiver");
const { ZipError, ERROR_CODES, GeneratorError } = require("../utils/errors");
const { isInsideOrSame } = require("../utils/pathSafety");
const { getDefaultWorkspaceManager } = require("./workspaceManager");
const { createLogger } = require("../utils/logger");

const log = createLogger("zipGenerator");

async function assertProjectDirectory(projectDirectory) {
  if (typeof projectDirectory !== "string" || projectDirectory.trim() === "") {
    throw new ZipError("projectDirectory must be a non-empty path.");
  }
  const dir = path.resolve(projectDirectory);
  let stat;
  try {
    stat = await fs.stat(dir);
  } catch (err) {
    throw new ZipError(`Project directory does not exist: ${dir}`, { dir });
  }
  if (!stat.isDirectory()) throw new ZipError(`Project path is not a directory: ${dir}`, { dir });
  if ((await fs.readdir(dir)).length === 0) throw new ZipError(`Project directory is empty: ${dir}`, { dir });
  return dir;
}

/**
 * Pipe a ZIP archive of `projectDir` into `writable`.
 * Resolves only after the archive is finished AND the destination reports completion
 * (`doneEvent`: "close" for file streams, "finish" for generic writables).
 */
function pipeArchive(projectDir, writable, { doneEvent, compressionLevel = 9, destroyOnError = false }) {
  return new Promise((resolve, reject) => {
    const archive = archiver("zip", { zlib: { level: compressionLevel } });
    let settled = false;
    let finished = false;
    let entryCount = 0;

    const fail = (err, code) => {
      if (settled) return;
      settled = true;
      try { archive.unpipe(writable); archive.abort(); } catch (e) { /* ignore */ }
      if (destroyOnError && typeof writable.destroy === "function") writable.destroy();
      reject(err instanceof GeneratorError ? err : new ZipError(`ZIP creation failed: ${err.message}`, { cause: err.message }, code));
    };
    const succeed = () => {
      if (settled) return;
      settled = true;
      resolve({ bytes: archive.pointer(), entryCount });
    };

    archive.on("entry", () => { entryCount += 1; });
    archive.on("warning", (err) => {
      if (err.code === "ENOENT") log.warn(`ZIP warning: ${err.message}`);
      else fail(err);
    });
    archive.on("error", (err) => fail(err));
    writable.on("error", (err) => fail(err));
    writable.on(doneEvent, () => { finished = true; succeed(); });
    if (doneEvent === "finish") {
      // The destination closed before it finished (for example the browser cancelled the download)
      writable.on("close", () => { if (!finished) fail(new ZipError("The output stream was closed before the ZIP was complete.", {}, ERROR_CODES.STREAM_CLOSED)); });
    }

    archive.pipe(writable);
    archive.directory(projectDir, false); // false = files are placed at the root of the ZIP
    Promise.resolve(archive.finalize()).catch((err) => fail(err));
  });
}

/**
 * Create a ZIP file on disk.
 * The archive is written to a temporary ".partial" file and renamed only after it completed,
 * so a half-written ZIP never appears at `zipOutputPath`.
 *
 * @param {string} projectDirectory  folder to zip
 * @param {string} zipOutputPath     destination (.zip)
 * @param {object} [options]
 * @param {string|object} [options.cleanupWorkspace]  workspace to delete afterwards (success AND failure)
 * @param {WorkspaceManager} [options.workspaceManager]
 * @param {boolean} [options.overwrite=true]
 * @param {number} [options.compressionLevel=9]
 * @returns {Promise<{ zipPath: string, bytes: number, entryCount: number }>}
 */
async function generateZip(projectDirectory, zipOutputPath, options = {}) {
  const manager = options.workspaceManager || getDefaultWorkspaceManager();
  try {
    const projectDir = await assertProjectDirectory(projectDirectory);
    if (typeof zipOutputPath !== "string" || path.extname(zipOutputPath).toLowerCase() !== ".zip") {
      throw new ZipError("zipOutputPath must be a path that ends with .zip.", { zipOutputPath });
    }
    const zipPath = path.resolve(zipOutputPath);
    if (isInsideOrSame(projectDir, zipPath)) {
      throw new ZipError("The ZIP file cannot be written inside the project folder it is archiving.", { zipPath, projectDir });
    }
    if (options.overwrite === false && (await fs.pathExists(zipPath))) {
      throw new ZipError(`ZIP already exists: ${zipPath}`, { zipPath }, ERROR_CODES.OUTPUT_EXISTS);
    }

    await fs.ensureDir(path.dirname(zipPath));
    const partialPath = `${zipPath}.${process.pid}.${Date.now()}.partial`;
    try {
      const output = fs.createWriteStream(partialPath);
      const stats = await pipeArchive(projectDir, output, { doneEvent: "close", compressionLevel: options.compressionLevel, destroyOnError: true });
      await fs.move(partialPath, zipPath, { overwrite: true });
      return { zipPath, ...stats };
    } catch (err) {
      await fs.remove(partialPath).catch(() => {});
      throw err;
    }
  } finally {
    if (options.cleanupWorkspace) {
      await manager.cleanup(options.cleanupWorkspace).catch((err) => log.warn(`Workspace cleanup failed: ${err.message}`));
    }
  }
}

/**
 * Stream a ZIP of `projectDirectory` into any writable stream (Express `res`, file, PassThrough...).
 * Headers are NOT set here - the caller does that (Content-Type, Content-Disposition).
 * Resolves after the destination finished; rejects on archive/stream errors or when the
 * destination closes early. On rejection the caller decides how to end the response.
 *
 * @returns {Promise<{ bytes: number, entryCount: number }>}
 */
async function streamZip(projectDirectory, writableStream, options = {}) {
  const manager = options.workspaceManager || getDefaultWorkspaceManager();
  try {
    if (!writableStream || typeof writableStream.write !== "function" || typeof writableStream.on !== "function") {
      throw new ZipError("writableStream must be a writable stream (for example an Express response).");
    }
    const projectDir = await assertProjectDirectory(projectDirectory);
    return await pipeArchive(projectDir, writableStream, { doneEvent: "finish", compressionLevel: options.compressionLevel });
  } finally {
    if (options.cleanupWorkspace) {
      await manager.cleanup(options.cleanupWorkspace).catch((err) => log.warn(`Workspace cleanup failed: ${err.message}`));
    }
  }
}

module.exports = { generateZip, streamZip };
