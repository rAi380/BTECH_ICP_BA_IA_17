"use strict";

const { ERROR_CODES, createError, ValidationError } = require("../utils/errors");
const { isPlainObject } = require("../utils/helpers");
const { isSafeRelativePath } = require("../utils/pathSafety");

const REQUIRED_FIELDS = [
  "id", "name", "description", "version", "dependsOn", "options", "envKeys",
  "templatePath", "backendRoutes", "frontendRoutes", "navigationItems", "dependencies",
];

const ID_PATTERN = /^[A-Za-z][A-Za-z0-9_-]*$/;
const IDENTIFIER_PATTERN = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
const ENV_KEY_PATTERN = /^[A-Z][A-Z0-9_]*$/;
const VERSION_PATTERN = /^\d+\.\d+\.\d+([-+][0-9A-Za-z.-]+)?$/;

const isNonEmptyString = (v) => typeof v === "string" && v.trim() !== "";

/**
 * Validate one module definition.
 * Returns { valid, errors } and never throws.
 */
function validateModuleDefinition(def) {
  const errors = [];
  const add = (field, message) =>
    errors.push(createError(ERROR_CODES.INVALID_MODULE_DEFINITION, message, {
      moduleId: def && def.id, field,
    }));

  if (!isPlainObject(def)) {
    return { valid: false, errors: [createError(ERROR_CODES.INVALID_MODULE_DEFINITION, "Module definition must be an object.")] };
  }

  for (const field of REQUIRED_FIELDS) {
    if (def[field] === undefined) add(field, `Missing required field "${field}".`);
  }

  if (def.id !== undefined && !(typeof def.id === "string" && ID_PATTERN.test(def.id))) {
    add("id", "id must start with a letter and contain only letters, digits, '_' or '-'.");
  }
  ["name", "description"].forEach((f) => {
    if (def[f] !== undefined && !isNonEmptyString(def[f])) add(f, `${f} must be a non-empty string.`);
  });
  if (def.version !== undefined && !(typeof def.version === "string" && VERSION_PATTERN.test(def.version))) {
    add("version", "version must look like 1.0.0.");
  }

  if (def.dependsOn !== undefined) {
    if (!Array.isArray(def.dependsOn) || !def.dependsOn.every(isNonEmptyString)) {
      add("dependsOn", "dependsOn must be an array of module ID strings.");
    } else if (new Set(def.dependsOn).size !== def.dependsOn.length) {
      add("dependsOn", "dependsOn must not list the same module twice.");
    }
  }

  if (def.options !== undefined) {
    if (!isPlainObject(def.options)) {
      add("options", "options must be an object like { provider: ['razorpay'] }.");
    } else {
      for (const [key, values] of Object.entries(def.options)) {
        if (!Array.isArray(values) || values.length === 0 || !values.every(isNonEmptyString)) {
          add(`options.${key}`, "Each option must be a non-empty array of allowed string values (the first one is the default).");
        }
      }
    }
  }

  if (def.envKeys !== undefined &&
      !(Array.isArray(def.envKeys) && def.envKeys.every((k) => typeof k === "string" && ENV_KEY_PATTERN.test(k)))) {
    add("envKeys", "envKeys must be an array of UPPER_SNAKE_CASE names.");
  }

  if (def.templatePath !== undefined && !isSafeRelativePath(def.templatePath)) {
    add("templatePath", "templatePath must be a relative path without '..' (example: modules/auth).");
  }

  checkList(def, "backendRoutes", add, (r, label) => {
    if (!isPlainObject(r)) return add(label, "must be an object.");
    if (!isNonEmptyString(r.mountPath) || !r.mountPath.startsWith("/")) add(label, "mountPath must start with '/'.");
    if (!isSafeRelativePath(r.routeFile)) add(label, "routeFile must be a safe relative path (example: server/routes/auth.routes.js).");
    if (!(typeof r.variableName === "string" && IDENTIFIER_PATTERN.test(r.variableName))) add(label, "variableName must be a valid JavaScript identifier.");
  });

  checkList(def, "frontendRoutes", add, (r, label) => {
    if (!isPlainObject(r)) return add(label, "must be an object.");
    if (!isNonEmptyString(r.path) || !r.path.startsWith("/")) add(label, "path must start with '/'.");
    if (!(typeof r.component === "string" && IDENTIFIER_PATTERN.test(r.component))) add(label, "component must be a valid identifier.");
    if (!isSafeRelativePath(r.file)) add(label, "file must be a safe relative path.");
  });

  checkList(def, "navigationItems", add, (n, label) => {
    if (!isPlainObject(n)) return add(label, "must be an object.");
    if (!isNonEmptyString(n.id)) add(label, "id is required.");
    if (!isNonEmptyString(n.label)) add(label, "label is required.");
    if (!isNonEmptyString(n.path) || !n.path.startsWith("/")) add(label, "path must start with '/'.");
    if (n.order !== undefined && typeof n.order !== "number") add(label, "order must be a number.");
  });

  checkList(def, "dependencies", add, (d, label) => {
    if (!isPlainObject(d)) return add(label, "must be an object like { name, version, dev }.");
    if (!isNonEmptyString(d.name)) add(label, "name is required.");
    if (!isNonEmptyString(d.version)) add(label, "version is required.");
    if (d.dev !== undefined && typeof d.dev !== "boolean") add(label, "dev must be true or false.");
  });

  // Optional fields
  if (def.conflictsWith !== undefined &&
      !(Array.isArray(def.conflictsWith) && def.conflictsWith.every(isNonEmptyString))) {
    add("conflictsWith", "conflictsWith must be an array of module IDs.");
  }
  if (def.conflictingOptions !== undefined) {
    if (!Array.isArray(def.conflictingOptions)) {
      add("conflictingOptions", "conflictingOptions must be an array of { when, forbids } rules.");
    } else {
      def.conflictingOptions.forEach((rule, i) => {
        if (!isPlainObject(rule) || !isPlainObject(rule.when) || !isPlainObject(rule.forbids)) {
          add(`conflictingOptions[${i}]`, "each rule needs 'when' and 'forbids' objects.");
        }
      });
    }
  }

  return { valid: errors.length === 0, errors };
}

function checkList(def, field, add, checkItem) {
  if (def[field] === undefined) return;
  if (!Array.isArray(def[field])) return add(field, `${field} must be an array.`);
  def[field].forEach((item, i) => checkItem(item, `${field}[${i}]`));
}

/** Throwing version, used when loading the built-in registry. */
function assertValidModuleDefinition(def) {
  const { valid, errors } = validateModuleDefinition(def);
  if (!valid) {
    throw new ValidationError(
      `Invalid module definition "${def && def.id}": ${errors.map((e) => `${e.field || ""} ${e.message}`).join("; ")}`,
      { errors }, ERROR_CODES.INVALID_MODULE_DEFINITION);
  }
  return def;
}

module.exports = { REQUIRED_FIELDS, validateModuleDefinition, assertValidModuleDefinition };
