"use strict";

const { normalizeRegistry, hasOwn, depsOf } = require("../utils/helpers");

const VISITING = 1;
const DONE = 2;

/**
 * Detect circular dependencies in any registry ({id: def} or [def, ...]).
 *
 * Uses a depth-first search with three states (unvisited / visiting / done).
 * A module is never expanded twice, so the search always terminates - even for
 * self-dependencies (A -> A) or very tangled graphs.
 *
 * Dependencies that point to unknown modules are ignored here (the conflict
 * validator reports them as MISSING_DEPENDENCY).
 *
 * @returns {{ hasCycle: boolean, cycles: string[][] }}
 *   e.g. { hasCycle: true, cycles: [["A","B","C","A"]] }
 */
function detectCycles(moduleRegistry) {
  const { map } = normalizeRegistry(moduleRegistry);
  const state = new Map();
  const stack = [];
  const cycles = [];
  const seen = new Set();

  function visit(id) {
    state.set(id, VISITING);
    stack.push(id);

    for (const dep of depsOf(map[id])) {
      if (!hasOwn(map, dep)) continue;
      const depState = state.get(dep);
      if (depState === VISITING) {
        const cycle = [...stack.slice(stack.indexOf(dep)), dep];
        const key = canonicalKey(cycle);
        if (!seen.has(key)) {
          seen.add(key);
          cycles.push(cycle);
        }
      } else if (depState === undefined) {
        visit(dep);
      }
    }

    stack.pop();
    state.set(id, DONE);
  }

  for (const id of Object.keys(map)) {
    if (!state.has(id)) visit(id);
  }

  return { hasCycle: cycles.length > 0, cycles };
}

/** Same cycle starting from a different module gets the same key. */
function canonicalKey(cycle) {
  const nodes = cycle.slice(0, -1);
  const smallest = nodes.reduce((best, id, i) => (id < nodes[best] ? i : best), 0);
  return [...nodes.slice(smallest), ...nodes.slice(0, smallest)].join(" -> ");
}

module.exports = { detectCycles };
