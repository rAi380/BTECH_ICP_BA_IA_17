"use strict";

const path = require("path");
const os = require("os");
require("dotenv").config();

const PACKAGE_ROOT = path.resolve(__dirname, "..");

/** Relative paths in .env are resolved against the core-generator folder (not process.cwd()). */
function resolveFromPackage(value, fallback) {
  if (!value) return fallback;
  return path.isAbsolute(value) ? value : path.resolve(PACKAGE_ROOT, value);
}

/** Read configuration lazily so tests and callers can change process.env. */
function getConfig() {
  return {
    packageRoot: PACKAGE_ROOT,
    templatesRoot: resolveFromPackage(process.env.TEMPLATES_ROOT, path.join(PACKAGE_ROOT, "templates", "fixtures")),
    workspaceRoot: resolveFromPackage(process.env.WORKSPACE_ROOT, path.join(os.tmpdir(), "core-generator-workspaces")),
    outputDir: resolveFromPackage(process.env.OUTPUT_DIR, path.join(PACKAGE_ROOT, "output")),
    workspaceMaxAgeMs: Number(process.env.WORKSPACE_MAX_AGE_MS) || 60 * 60 * 1000,
  };
}

module.exports = { getConfig, PACKAGE_ROOT };
