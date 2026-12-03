"use strict";

const { getRegistry } = require("../catalogue/moduleRegistry");
const { validateOptions } = require("../resolver/conflictValidator");
const { ERROR_CODES, createError } = require("../utils/errors");
const { hasOwn, isPlainObject, normalizeRegistry, clone } = require("../utils/helpers");

const THEMES = ["light", "dark"];
const KNOWN_FIELDS = ["storeName", "description", "currency", "theme", "selectedModules", "options"];

/**
 * Validate and normalize a user configuration.
 * This only checks the configuration itself. It does NOT resolve dependencies.
 *
 * @returns {{ valid: boolean, errors: object[], warnings: object[], configuration: object|null }}
 *   `configuration` is the normalized copy (null when invalid).
 */
function validateConfiguration(config, { registry } = {}) {
  const errors = [];
  const warnings = [];
  const { map } = normalizeRegistry(registry || getRegistry());
  const fail = (code, field, message, extra = {}) => errors.push(createError(code, message, { field, ...extra }));

  if (!isPlainObject(config)) {
    return {
      valid: false,
      errors: [createError(ERROR_CODES.INVALID_CONFIGURATION, "Configuration must be an object.", { field: "configuration" })],
      warnings,
      configuration: null,
    };
  }

  // storeName (required)
  let storeName;
  if (config.storeName === undefined || config.storeName === null) {
    fail(ERROR_CODES.MISSING_FIELD, "storeName", "storeName is required.");
  } else if (typeof config.storeName !== "string" || config.storeName.trim() === "") {
    fail(ERROR_CODES.INVALID_FIELD, "storeName", "storeName must be a non-empty string.");
  } else if (config.storeName.trim().length > 100) {
    fail(ERROR_CODES.INVALID_FIELD, "storeName", "storeName must be at most 100 characters.");
  } else {
    storeName = config.storeName.trim();
  }

  // description (optional)
  let description = "";
  if (config.description !== undefined && config.description !== null) {
    if (typeof config.description !== "string") fail(ERROR_CODES.INVALID_FIELD, "description", "description must be a string.");
    else if (config.description.length > 500) fail(ERROR_CODES.INVALID_FIELD, "description", "description must be at most 500 characters.");
    else description = config.description.trim();
  }

  // currency (required, 3-letter code)
  let currency;
  if (config.currency === undefined || config.currency === null) {
    fail(ERROR_CODES.MISSING_FIELD, "currency", "currency is required (for example INR or USD).");
  } else if (typeof config.currency !== "string" || !/^[A-Za-z]{3}$/.test(config.currency.trim())) {
    fail(ERROR_CODES.INVALID_FIELD, "currency", "currency must be a 3-letter code such as INR or USD.");
  } else {
    currency = config.currency.trim().toUpperCase();
  }

  // theme (optional)
  let theme = "light";
  if (config.theme !== undefined && config.theme !== null) {
    const candidate = typeof config.theme === "string" ? config.theme.trim().toLowerCase() : null;
    if (!THEMES.includes(candidate)) fail(ERROR_CODES.INVALID_FIELD, "theme", `theme must be one of: ${THEMES.join(", ")}.`);
    else theme = candidate;
  }

  // selectedModules (required, non-empty, known IDs, de-duplicated)
  const selectedModules = [];
  if (config.selectedModules === undefined || config.selectedModules === null) {
    fail(ERROR_CODES.MISSING_FIELD, "selectedModules", "selectedModules is required.");
  } else if (!Array.isArray(config.selectedModules)) {
    fail(ERROR_CODES.INVALID_FIELD, "selectedModules", "selectedModules must be an array of module IDs.");
  } else if (config.selectedModules.length === 0) {
    fail(ERROR_CODES.INVALID_FIELD, "selectedModules", "Select at least one module.");
  } else {
    config.selectedModules.forEach((raw, i) => {
      const field = `selectedModules[${i}]`;
      const id = typeof raw === "string" ? raw.trim() : raw;
      if (typeof id !== "string" || id === "") {
        fail(ERROR_CODES.INVALID_MODULE_ID, field, "Module IDs must be non-empty strings.");
      } else if (!hasOwn(map, id)) {
        fail(ERROR_CODES.UNKNOWN_MODULE, field, `Unknown module "${id}".`, { moduleId: id, availableModules: Object.keys(map) });
      } else if (selectedModules.includes(id)) {
        warnings.push(createError(ERROR_CODES.DUPLICATE_MODULE, `Module "${id}" was selected more than once; duplicates were removed.`, { field }));
      } else {
        selectedModules.push(id);
      }
    });
  }

  // options (optional)
  let options = {};
  if (config.options !== undefined && config.options !== null) {
    const optionResult = validateOptions(config.options, map);
    errors.push(...optionResult.errors);
    if (optionResult.valid) options = clone(config.options);
  }

  // Unknown top-level fields are reported, never silently ignored
  Object.keys(config).filter((k) => !KNOWN_FIELDS.includes(k)).forEach((k) => {
    warnings.push(createError(ERROR_CODES.INVALID_FIELD, `Unknown configuration field "${k}" was ignored.`, { field: k }));
  });

  const valid = errors.length === 0;
  return {
    valid,
    errors,
    warnings,
    configuration: valid ? { storeName, description, currency, theme, selectedModules, options } : null,
  };
}

module.exports = { validateConfiguration, THEMES };
