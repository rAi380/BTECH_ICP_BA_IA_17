"use strict";

const { getRegistry } = require("../catalogue/moduleRegistry");
const { validateModuleDefinition } = require("../catalogue/moduleSchema");
const { detectCycles } = require("./cycleDetector");
const { ERROR_CODES, createError } = require("../utils/errors");
const { hasOwn, isPlainObject, normalizeRegistry, depsOf } = require("../utils/helpers");

const finish = (errors) => ({ valid: errors.length === 0, errors });

/** The default value of every option of a module (first allowed value). */
function defaultOptionsOf(def) {
  const defaults = {};
  for (const [key, values] of Object.entries((def && def.options) || {})) defaults[key] = values[0];
  return defaults;
}

/**
 * Check a whole registry: schema, duplicate IDs, missing dependencies,
 * circular dependencies and impossible `conflictsWith` declarations.
 * Accepts { id: def } or [def, ...]. Use an array to detect duplicate IDs.
 */
function validateRegistryDefinitions(registry) {
  const errors = [];
  const { map, duplicates } = normalizeRegistry(registry);

  duplicates.forEach((id) => errors.push(createError(ERROR_CODES.DUPLICATE_MODULE,
    `Module "${id}" is defined more than once.`, { moduleId: id })));

  for (const id of Object.keys(map)) {
    const def = map[id];
    errors.push(...validateModuleDefinition(def).errors);
    for (const dep of depsOf(def)) {
      if (!hasOwn(map, dep)) {
        errors.push(createError(ERROR_CODES.MISSING_DEPENDENCY,
          `Module "${id}" depends on "${dep}", which is not defined.`, { moduleId: id, dependency: dep }));
      }
    }
    for (const other of (def && def.conflictsWith) || []) {
      if (!hasOwn(map, other)) {
        errors.push(createError(ERROR_CODES.UNKNOWN_MODULE,
          `Module "${id}" lists unknown module "${other}" in conflictsWith.`, { moduleId: id, conflict: other }));
      } else if (depsOf(def).includes(other)) {
        errors.push(createError(ERROR_CODES.MODULE_CONFLICT,
          `Module "${id}" both depends on and conflicts with "${other}".`, { moduleId: id, conflict: other }));
      }
    }
  }

  detectCycles(map).cycles.forEach((cycle) => errors.push(createError(ERROR_CODES.CIRCULAR_DEPENDENCY,
    `Circular dependency detected: ${cycle.join(" -> ")}`, { cycle })));

  return finish(errors);
}

/**
 * Validate module options against the registry.
 *  - unknown module, unsupported option name, unsupported option value
 *  - options given for a module that is not part of the project (when `activeModules` is passed)
 *  - conflicting options (rules declared in `conflictingOptions`)
 */
function validateOptions(options, registry, { activeModules } = {}) {
  const errors = [];
  const { map } = normalizeRegistry(registry || getRegistry());

  if (options === undefined || options === null) return finish(errors);
  if (!isPlainObject(options)) {
    return finish([createError(ERROR_CODES.INVALID_OPTIONS, "options must be an object keyed by module ID.", { field: "options" })]);
  }

  for (const [moduleId, moduleOptions] of Object.entries(options)) {
    const field = `options.${moduleId}`;
    if (!hasOwn(map, moduleId)) {
      errors.push(createError(ERROR_CODES.UNKNOWN_MODULE, `Options were given for unknown module "${moduleId}".`, { field, moduleId }));
      continue;
    }
    if (activeModules && !activeModules.includes(moduleId)) {
      errors.push(createError(ERROR_CODES.OPTIONS_FOR_UNSELECTED_MODULE,
        `Options were given for "${moduleId}", but that module is not part of the generated project.`, { field, moduleId }));
      continue;
    }
    if (!isPlainObject(moduleOptions)) {
      errors.push(createError(ERROR_CODES.INVALID_OPTIONS, `${field} must be an object.`, { field, moduleId }));
      continue;
    }

    const allowed = map[moduleId].options || {};
    for (const [key, value] of Object.entries(moduleOptions)) {
      if (!hasOwn(allowed, key)) {
        errors.push(createError(ERROR_CODES.UNSUPPORTED_OPTION,
          `Module "${moduleId}" has no option "${key}". Supported options: ${Object.keys(allowed).join(", ") || "none"}.`,
          { field: `${field}.${key}`, moduleId, option: key, supported: Object.keys(allowed) }));
      } else if (!allowed[key].includes(value)) {
        errors.push(createError(ERROR_CODES.UNSUPPORTED_OPTION_VALUE,
          `Unsupported value ${JSON.stringify(value)} for ${moduleId}.${key}. Allowed values: ${allowed[key].join(", ")}.`,
          { field: `${field}.${key}`, moduleId, option: key, value, allowed: allowed[key] }));
      }
    }
  }

  // Conflicting option combinations (only meaningful when the options above are valid)
  if (errors.length === 0) {
    const targets = activeModules || Object.keys(options);
    for (const moduleId of targets) {
      const def = map[moduleId];
      if (!def || !Array.isArray(def.conflictingOptions)) continue;
      const effective = { ...defaultOptionsOf(def), ...(options[moduleId] || {}) };
      for (const rule of def.conflictingOptions) {
        const applies = Object.entries(rule.when).every(([k, v]) => effective[k] === v);
        if (!applies) continue;
        for (const [k, bad] of Object.entries(rule.forbids)) {
          if (bad.includes(effective[k])) {
            errors.push(createError(ERROR_CODES.CONFLICTING_OPTIONS,
              rule.message || `Conflicting options in "${moduleId}": ${JSON.stringify(rule.when)} cannot be combined with ${k}=${effective[k]}.`,
              { field: `options.${moduleId}`, moduleId, rule }));
          }
        }
      }
    }
  }

  return finish(errors);
}

/**
 * Validate a final module combination (usually the output of resolveDependencies):
 *  - unknown modules, missing dependencies, circular dependencies
 *  - modules that declare `conflictsWith` each other
 *  - option problems (see validateOptions)
 *
 * @param {{ resolvedModules: string[], options?: object }} combination
 */
function validateCombination(combination, registry) {
  const errors = [];
  const { map } = normalizeRegistry(registry || getRegistry());
  const resolved = (combination && combination.resolvedModules) || [];

  if (!Array.isArray(resolved)) {
    return finish([createError(ERROR_CODES.INVALID_INPUT, "resolvedModules must be an array.")]);
  }

  const known = [];
  for (const id of resolved) {
    if (!hasOwn(map, id)) {
      errors.push(createError(ERROR_CODES.UNKNOWN_MODULE, `Unknown module "${id}".`, { moduleId: id }));
    } else {
      known.push(id);
    }
  }

  const resolvedSet = new Set(known);
  for (const id of known) {
    for (const dep of depsOf(map[id])) {
      if (!resolvedSet.has(dep)) {
        errors.push(createError(ERROR_CODES.MISSING_DEPENDENCY,
          `Module "${id}" requires "${dep}", but "${dep}" is not included.`, { moduleId: id, dependency: dep }));
      }
    }
    for (const other of map[id].conflictsWith || []) {
      if (resolvedSet.has(other) && id < other) {
        errors.push(createError(ERROR_CODES.MODULE_CONFLICT,
          `Modules "${id}" and "${other}" cannot be used together.`, { modules: [id, other] }));
      }
    }
    // conflicts declared only on the other side
    for (const other of known) {
      if (id < other && (map[other].conflictsWith || []).includes(id) && !(map[id].conflictsWith || []).includes(other)) {
        errors.push(createError(ERROR_CODES.MODULE_CONFLICT,
          `Modules "${id}" and "${other}" cannot be used together.`, { modules: [id, other] }));
      }
    }
  }

  const subgraph = {};
  known.forEach((id) => { subgraph[id] = map[id]; });
  detectCycles(subgraph).cycles.forEach((cycle) => errors.push(createError(ERROR_CODES.CIRCULAR_DEPENDENCY,
    `Circular dependency detected: ${cycle.join(" -> ")}`, { cycle })));

  errors.push(...validateOptions(combination && combination.options, map, { activeModules: known }).errors);
  return finish(errors);
}

module.exports = { validateRegistryDefinitions, validateOptions, validateCombination, defaultOptionsOf };
