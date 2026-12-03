"use strict";

/**
 * Central place for error codes, error classes and structured error objects.
 *
 * Two kinds of errors are used in this module:
 *  1. Structured error OBJECTS ({ code, message, ... }) - returned inside result
 *     objects (for example `result.errors`). Validation never throws.
 *  2. Error CLASSES - thrown by low-level helpers (file system, ZIP, templates).
 *     Public functions catch these and convert them with toErrorObject().
 */

const ERROR_CODES = Object.freeze({
  // Input / configuration
  INVALID_INPUT: "INVALID_INPUT",
  INVALID_CONFIGURATION: "INVALID_CONFIGURATION",
  MISSING_FIELD: "MISSING_FIELD",
  INVALID_FIELD: "INVALID_FIELD",
  // Modules / dependencies
  INVALID_MODULE_ID: "INVALID_MODULE_ID",
  INVALID_MODULE_DEFINITION: "INVALID_MODULE_DEFINITION",
  UNKNOWN_MODULE: "UNKNOWN_MODULE",
  DUPLICATE_MODULE: "DUPLICATE_MODULE",
  MISSING_DEPENDENCY: "MISSING_DEPENDENCY",
  CIRCULAR_DEPENDENCY: "CIRCULAR_DEPENDENCY",
  MODULE_CONFLICT: "MODULE_CONFLICT",
  // Options
  INVALID_OPTIONS: "INVALID_OPTIONS",
  UNSUPPORTED_OPTION: "UNSUPPORTED_OPTION",
  UNSUPPORTED_OPTION_VALUE: "UNSUPPORTED_OPTION_VALUE",
  CONFLICTING_OPTIONS: "CONFLICTING_OPTIONS",
  OPTIONS_FOR_UNSELECTED_MODULE: "OPTIONS_FOR_UNSELECTED_MODULE",
  // Templates / assembly
  TEMPLATE_ERROR: "TEMPLATE_ERROR",
  TEMPLATE_NOT_FOUND: "TEMPLATE_NOT_FOUND",
  OUTPUT_EXISTS: "OUTPUT_EXISTS",
  PATH_TRAVERSAL: "PATH_TRAVERSAL",
  ASSEMBLY_ERROR: "ASSEMBLY_ERROR",
  OUTPUT_PATH_CONFLICT: "OUTPUT_PATH_CONFLICT",
  RESERVED_OUTPUT_PATH: "RESERVED_OUTPUT_PATH",
  DUPLICATE_ROUTE: "DUPLICATE_ROUTE",
  DUPLICATE_NAVIGATION: "DUPLICATE_NAVIGATION",
  INCOMPATIBLE_DEPENDENCY_VERSIONS: "INCOMPATIBLE_DEPENDENCY_VERSIONS",
  INVALID_PACKAGE_JSON: "INVALID_PACKAGE_JSON",
  // Workspace / ZIP
  WORKSPACE_ERROR: "WORKSPACE_ERROR",
  ZIP_ERROR: "ZIP_ERROR",
  STREAM_CLOSED: "STREAM_CLOSED",
  UNKNOWN_ERROR: "UNKNOWN_ERROR",
});

class GeneratorError extends Error {
  constructor(code, message, details = {}) {
    super(message);
    this.name = this.constructor.name;
    this.code = code;
    this.details = details;
    if (Error.captureStackTrace) Error.captureStackTrace(this, this.constructor);
  }
}

class ValidationError extends GeneratorError {
  constructor(message, details = {}, code = ERROR_CODES.INVALID_CONFIGURATION) {
    super(code, message, details);
  }
}
class DependencyError extends GeneratorError {
  constructor(message, details = {}, code = ERROR_CODES.MISSING_DEPENDENCY) {
    super(code, message, details);
  }
}
class TemplateError extends GeneratorError {
  constructor(message, details = {}, code = ERROR_CODES.TEMPLATE_ERROR) {
    super(code, message, details);
  }
}
class PathTraversalError extends GeneratorError {
  constructor(message, details = {}) {
    super(ERROR_CODES.PATH_TRAVERSAL, message, details);
  }
}
class AssemblyError extends GeneratorError {
  constructor(message, details = {}, code = ERROR_CODES.ASSEMBLY_ERROR) {
    super(code, message, details);
  }
}
class WorkspaceError extends GeneratorError {
  constructor(message, details = {}) {
    super(ERROR_CODES.WORKSPACE_ERROR, message, details);
  }
}
class ZipError extends GeneratorError {
  constructor(message, details = {}, code = ERROR_CODES.ZIP_ERROR) {
    super(code, message, details);
  }
}

/** Create a plain structured error object (safe to JSON.stringify). */
function createError(code, message, extra = {}) {
  return { code, message, ...extra };
}

/** Convert anything that was thrown into a structured error object. */
function toErrorObject(err) {
  if (err && typeof err === "object" && err.code && err.message && !(err instanceof Error)) {
    return err; // already structured
  }
  return {
    code: (err && err.code && typeof err.code === "string" && err.code) || ERROR_CODES.UNKNOWN_ERROR,
    message: (err && err.message) || String(err),
    details: (err && err.details) || {},
  };
}

module.exports = {
  ERROR_CODES,
  GeneratorError,
  ValidationError,
  DependencyError,
  TemplateError,
  PathTraversalError,
  AssemblyError,
  WorkspaceError,
  ZipError,
  createError,
  toErrorObject,
};
