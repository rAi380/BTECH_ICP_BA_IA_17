"use strict";

const { getRegistry } = require("../catalogue/moduleRegistry");
const { detectCycles } = require("./cycleDetector");
const { ERROR_CODES, createError, toErrorObject } = require("../utils/errors");
const { hasOwn, normalizeRegistry, depsOf } = require("../utils/helpers");

/**
 * Resolve the full list of modules needed for a selection.
 *
 * @param {string[]} selectedModules  module IDs picked by the user
 * @param {{registry?: object|Array}} [options]  custom registry (defaults to the built-in one)
 * @returns {{
 *   success: boolean,
 *   selectedModules: string[],
 *   resolvedModules: string[],     // dependency-first order
 *   autoAdded: string[],           // resolved but not selected
 *   dependencyGraph: Object<string,string[]>,
 *   explanations: Array<{module, requiredBy, chain, alsoRequiredBy, message}>,
 *   errors: object[]
 * }}
 * Never throws: problems are reported in `errors` and `success` is false.
 */
function resolveDependencies(selectedModules, options = {}) {
  const result = {
    success: false,
    selectedModules: [],
    resolvedModules: [],
    autoAdded: [],
    dependencyGraph: {},
    explanations: [],
    errors: [],
  };

  try {
    const { map } = normalizeRegistry((options && options.registry) || getRegistry());
    const errors = result.errors;

    // 1. Validate input ------------------------------------------------------
    if (!Array.isArray(selectedModules)) {
      errors.push(createError(ERROR_CODES.INVALID_INPUT, "selectedModules must be an array of module IDs."));
      return result;
    }

    const selected = [];
    selectedModules.forEach((id, index) => {
      if (typeof id !== "string" || id.trim() === "") {
        errors.push(createError(ERROR_CODES.INVALID_MODULE_ID, `Module ID at position ${index} must be a non-empty string.`, { index }));
      } else if (!hasOwn(map, id)) {
        errors.push(createError(ERROR_CODES.UNKNOWN_MODULE, `Unknown module "${id}".`, { moduleId: id, availableModules: Object.keys(map) }));
      } else if (!selected.includes(id)) {
        selected.push(id); // duplicates are dropped here
      }
    });
    result.selectedModules = selected;
    if (errors.length > 0) return result;

    // 2. Collect every module reachable from the selection --------------------
    const reachable = new Set();
    const pending = [...selected];
    while (pending.length > 0) {
      const id = pending.pop();
      if (reachable.has(id)) continue;
      reachable.add(id);
      for (const dep of depsOf(map[id])) {
        if (!hasOwn(map, dep)) {
          errors.push(createError(ERROR_CODES.MISSING_DEPENDENCY,
            `Module "${id}" depends on "${dep}", which is not in the registry.`, { moduleId: id, dependency: dep }));
        } else {
          pending.push(dep);
        }
      }
    }

    // 3. Circular dependency check (only the part of the graph we will use) ----
    const subgraph = {};
    Object.keys(map).filter((id) => reachable.has(id)).forEach((id) => { subgraph[id] = map[id]; });
    const cycleInfo = detectCycles(subgraph);
    cycleInfo.cycles.forEach((cycle) => {
      errors.push(createError(ERROR_CODES.CIRCULAR_DEPENDENCY,
        `Circular dependency detected: ${cycle.join(" -> ")}`, { cycle }));
    });
    if (errors.length > 0) return result;

    // 4. Dependency-first ordering (depth-first post-order) ---------------------
    const resolved = [];
    const done = new Set();
    const visit = (id) => {
      if (done.has(id)) return;
      done.add(id);
      depsOf(map[id]).forEach(visit);
      resolved.push(id);
    };
    selected.forEach(visit);

    const selectedSet = new Set(selected);
    const resolvedSet = new Set(resolved);

    // 5. Explanations (breadth-first, so each module is explained exactly once)--
    const parent = new Map();
    const discovered = [];
    const seen = new Set(selected);
    const queue = [...selected];
    while (queue.length > 0) {
      const id = queue.shift();
      for (const dep of depsOf(map[id])) {
        if (!seen.has(dep)) {
          seen.add(dep);
          parent.set(dep, id);
          discovered.push(dep);
          queue.push(dep);
        }
      }
    }

    result.explanations = discovered.map((dep) => {
      const chain = [dep];
      for (let cur = dep; parent.has(cur); cur = parent.get(cur)) chain.unshift(parent.get(cur));
      const requiredBy = parent.get(dep);
      const alsoRequiredBy = resolved.filter((id) => id !== requiredBy && depsOf(map[id]).includes(dep) && resolvedSet.has(id));
      const via = chain.length > 2 ? ` (dependency chain: ${chain.join(" -> ")})` : "";
      return { module: dep, requiredBy, chain, alsoRequiredBy, message: `${dep} is required by ${requiredBy}${via}.` };
    });

    // 6. Output ------------------------------------------------------------------
    resolved.forEach((id) => { result.dependencyGraph[id] = [...depsOf(map[id])]; });
    result.resolvedModules = resolved;
    result.autoAdded = resolved.filter((id) => !selectedSet.has(id));
    result.success = true;
    return result;
  } catch (err) {
    result.success = false;
    result.errors.push(toErrorObject(err));
    return result;
  }
}

module.exports = { resolveDependencies };
