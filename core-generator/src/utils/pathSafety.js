"use strict";

const path = require("path");
const { PathTraversalError } = require("./errors");

/** True when `child` is strictly inside `parent`. */
function isInside(parent, child) {
  const rel = path.relative(path.resolve(parent), path.resolve(child));
  if (rel === "" || path.isAbsolute(rel)) return false;
  return rel !== ".." && !rel.startsWith(".." + path.sep);
}

/** True when `child` is inside `parent` or is `parent` itself. */
function isInsideOrSame(parent, child) {
  return path.resolve(parent) === path.resolve(child) || isInside(parent, child);
}

/**
 * Join path segments onto `root` and guarantee the result stays inside `root`.
 * Throws PathTraversalError for "../" tricks, absolute segments and null bytes.
 */
function safeJoin(root, ...segments) {
  for (const segment of segments) {
    if (typeof segment !== "string" || segment.includes("\0")) {
      throw new PathTraversalError("Invalid path segment.", { segment });
    }
  }
  const resolvedRoot = path.resolve(root);
  const resolved = path.resolve(resolvedRoot, ...segments);
  if (!isInsideOrSame(resolvedRoot, resolved)) {
    throw new PathTraversalError(`Path escapes the allowed directory: ${segments.join("/")}`, {
      root: resolvedRoot,
      segments,
    });
  }
  return resolved;
}

/** True for non-empty, relative paths that never climb out with "..". */
function isSafeRelativePath(p) {
  if (typeof p !== "string" || p.trim() === "" || p.includes("\0")) return false;
  const unified = p.replace(/\\/g, "/");
  if (unified.startsWith("/") || /^[A-Za-z]:/.test(unified)) return false;
  return !path.posix.normalize(unified).split("/").includes("..");
}

const toPosix = (p) => p.split(path.sep).join("/");

module.exports = { isInside, isInsideOrSame, safeJoin, isSafeRelativePath, toPosix };
