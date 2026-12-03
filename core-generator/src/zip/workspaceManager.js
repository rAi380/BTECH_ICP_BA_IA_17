"use strict";

const fs = require("fs-extra");
const path = require("path");
const { getConfig } = require("../config");
const { WorkspaceError } = require("../utils/errors");
const { isInside } = require("../utils/pathSafety");
const { createLogger } = require("../utils/logger");

const log = createLogger("workspaceManager");

const WORKSPACE_PREFIX = "ws-";
const MARKER_FILE = ".core-generator-workspace";
const PROJECT_FOLDER = "project";

/**
 * Creates and cleans up temporary workspaces.
 *
 * Layout:  <rootDir>/ws-XXXXXX/            <- workspaceDir (contains the marker file)
 *                       ├── .core-generator-workspace
 *                       └── project/       <- projectDir (what gets zipped)
 *
 * Safety rules:
 *  - names come from fs.mkdtemp, so two workspaces can never collide
 *  - cleanup only deletes folders that are inside rootDir AND are tracked
 *    by this manager or carry the marker file
 *  - rootDir itself and anything outside it is never deleted
 */
class WorkspaceManager {
  constructor({ rootDir } = {}) {
    this.rootDir = path.resolve(rootDir || getConfig().workspaceRoot);
    this.workspaces = new Map(); // workspaceDir -> info
  }

  /** Create a new, empty workspace. */
  async createWorkspace() {
    await fs.ensureDir(this.rootDir);
    const workspaceDir = await fs.mkdtemp(path.join(this.rootDir, WORKSPACE_PREFIX));
    const projectDir = path.join(workspaceDir, PROJECT_FOLDER);
    await fs.ensureDir(projectDir);
    const info = { id: path.basename(workspaceDir), workspaceDir, projectDir, createdAt: new Date().toISOString() };
    await fs.writeJson(path.join(workspaceDir, MARKER_FILE), { createdAt: info.createdAt, pid: process.pid });
    this.workspaces.set(workspaceDir, info);
    return info;
  }

  /** Workspaces created by this manager that have not been cleaned up yet. */
  list() {
    return Array.from(this.workspaces.values());
  }

  /** Accept a workspace info object, the workspace folder, or its project folder. */
  _resolveWorkspaceDir(target) {
    const raw = typeof target === "string" ? target : target && target.workspaceDir;
    if (typeof raw !== "string" || raw === "") throw new WorkspaceError("A workspace path is required.");
    let dir = path.resolve(raw);
    if (!this.workspaces.has(dir) && path.basename(dir) === PROJECT_FOLDER && this.workspaces.has(path.dirname(dir))) {
      dir = path.dirname(dir);
    }
    return dir;
  }

  /**
   * Delete one workspace. Returns true if something was deleted, false if it was already gone.
   * Throws WorkspaceError for paths this manager does not own.
   */
  async cleanup(target) {
    const dir = this._resolveWorkspaceDir(target);
    if (!isInside(this.rootDir, dir)) {
      throw new WorkspaceError(`Refusing to delete a directory outside the workspace root: ${dir}`, { dir, rootDir: this.rootDir });
    }
    const tracked = this.workspaces.has(dir);
    if (!tracked && !(await fs.pathExists(path.join(dir, MARKER_FILE)))) {
      if (!(await fs.pathExists(dir))) return false;
      throw new WorkspaceError(`Refusing to delete a directory that is not a generator workspace: ${dir}`, { dir });
    }
    const existed = await fs.pathExists(dir);
    await fs.remove(dir);
    this.workspaces.delete(dir);
    return existed;
  }

  /** Delete every workspace created by this manager. Returns how many were removed. */
  async cleanupAll() {
    let removed = 0;
    for (const dir of Array.from(this.workspaces.keys())) {
      try {
        if (await this.cleanup(dir)) removed += 1;
      } catch (err) {
        log.warn(`Could not clean up ${dir}: ${err.message}`);
      }
    }
    return removed;
  }

  /** Delete old workspaces left behind by crashed runs (only marked "ws-" folders). */
  async cleanupStale(maxAgeMs = getConfig().workspaceMaxAgeMs) {
    if (!(await fs.pathExists(this.rootDir))) return 0;
    let removed = 0;
    for (const name of await fs.readdir(this.rootDir)) {
      const dir = path.join(this.rootDir, name);
      if (!name.startsWith(WORKSPACE_PREFIX)) continue;
      try {
        if (!(await fs.pathExists(path.join(dir, MARKER_FILE)))) continue;
        const age = Date.now() - (await fs.stat(dir)).mtimeMs;
        if (age >= maxAgeMs) {
          await fs.remove(dir);
          this.workspaces.delete(dir);
          removed += 1;
        }
      } catch (err) {
        log.warn(`Could not inspect ${dir}: ${err.message}`);
      }
    }
    return removed;
  }

  /** Run `fn(workspaceInfo)`, then always delete the workspace (success or failure). */
  async withWorkspace(fn) {
    const info = await this.createWorkspace();
    try {
      return await fn(info);
    } finally {
      await this.cleanup(info).catch((err) => log.warn(`Cleanup failed: ${err.message}`));
    }
  }
}

let defaultManager = null;
/** Shared manager that uses WORKSPACE_ROOT from the environment. */
function getDefaultWorkspaceManager() {
  if (!defaultManager) defaultManager = new WorkspaceManager();
  return defaultManager;
}

module.exports = { WorkspaceManager, getDefaultWorkspaceManager, WORKSPACE_PREFIX, MARKER_FILE, PROJECT_FOLDER };
