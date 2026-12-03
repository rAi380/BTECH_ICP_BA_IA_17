/**
 * Normalizes a catalogue (array of module objects or key->module dictionary)
 * into a sorted Map<string, string[]> of moduleKey -> sorted unique dependsOn keys.
 * Sorting upfront guarantees deterministic traversal and cycle error messages.
 */
function buildDependencyMap(catalogue) {
  const entries = Array.isArray(catalogue)
    ? catalogue.map((mod) => [mod.key, mod])
    : Object.entries(catalogue || {}).map(([key, mod]) => [mod?.key || key, mod]);

  const depMap = new Map();
  // Sort keys upfront so every traversal and error message is deterministic.
  const sortedEntries = entries.sort(([a], [b]) => a.localeCompare(b));

  for (const [key, mod] of sortedEntries) {
    if (!key || typeof key !== 'string') {
      throw new Error('Catalogue contains a module without a valid string key.');
    }
    if (depMap.has(key)) {
      throw new Error(`Duplicate module key in catalogue: "${key}"`);
    }
    const deps = Array.isArray(mod?.dependsOn) ? [...new Set(mod.dependsOn)].sort() : [];
    depMap.set(key, deps);
  }

  return depMap;
}

/**
 * Checks the given subset of keys for unknown dependencies and cycles using 3-color DFS.
 * Throws a clear error naming the cycle path if one is found.
 */
function detectCyclesAndMissingDeps(keys, depMap) {
  const UNVISITED = 0;
  const VISITING = 1;
  const VISITED = 2;

  const state = new Map();
  const stack = [];

  function dfs(key) {
    state.set(key, VISITING);
    stack.push(key);

    const deps = depMap.get(key) || [];
    for (const dep of deps) {
      if (!depMap.has(dep)) {
        throw new Error(`Module "${key}" depends on unknown module "${dep}".`);
      }

      const depState = state.get(dep) || UNVISITED;
      if (depState === VISITING) {
        const cycleStart = stack.indexOf(dep);
        const cyclePath = [...stack.slice(cycleStart), dep];
        throw new Error(`Dependency cycle detected: ${cyclePath.join(' -> ')}`);
      }
      if (depState === UNVISITED) {
        dfs(dep);
      }
    }

    stack.pop();
    state.set(key, VISITED);
  }

  for (const key of [...keys].sort()) {
    if ((state.get(key) || UNVISITED) === UNVISITED) {
      dfs(key);
    }
  }
}

/**
 * Validates the entire catalogue for missing dependency references and cycles.
 * Exported separately so server startup or tests can reject malformed catalogues.
 */
export function validateCatalogue(catalogue) {
  const depMap = buildDependencyMap(catalogue);
  detectCyclesAndMissingDeps(depMap.keys(), depMap);
  return true;
}

/**
 * Resolves selected module keys into:
 * - resolved: all needed modules topologically sorted (dependencies first, ties alphabetical)
 * - autoAdded: modules not selected by the user, with every resolved module that requires them
 */
export function resolve(selectedKeys, catalogue) {
  if (!Array.isArray(selectedKeys)) {
    throw new Error('selectedKeys must be an array of module keys.');
  }

  const depMap = buildDependencyMap(catalogue);
  const selectedSet = new Set(selectedKeys);

  // Reject unknown keys requested by the caller before expanding dependencies.
  for (const key of [...selectedSet].sort()) {
    if (!depMap.has(key)) {
      throw new Error(`Unknown module key: "${key}"`);
    }
  }

  // Collect transitive closure of all required modules.
  const needed = new Set();
  const queue = [...selectedSet].sort();

  while (queue.length > 0) {
    const current = queue.shift();
    if (needed.has(current)) continue;
    needed.add(current);

    for (const dep of depMap.get(current)) {
      if (!depMap.has(dep)) {
        throw new Error(`Module "${current}" depends on unknown module "${dep}".`);
      }
      if (!needed.has(dep)) {
        queue.push(dep);
      }
    }
  }

  // Ensure the reachable dependency graph is acyclic before topological sorting.
  detectCyclesAndMissingDeps(needed, depMap);

  // Build reverse edges (dep -> modules that depend on it) and in-degrees for Kahn's sort.
  const inDegree = new Map();
  const dependents = new Map();

  for (const key of needed) {
    const deps = depMap.get(key);
    inDegree.set(key, deps.length);
    for (const dep of deps) {
      if (!dependents.has(dep)) dependents.set(dep, []);
      dependents.get(dep).push(key);
    }
  }

  const ready = [];
  for (const [key, deg] of inDegree.entries()) {
    if (deg === 0) ready.push(key);
  }

  const resolved = [];
  while (ready.length > 0) {
    // Sort ties alphabetically so output is 100% deterministic.
    ready.sort((a, b) => a.localeCompare(b));
    const current = ready.shift();
    resolved.push(current);

    for (const dependent of dependents.get(current) || []) {
      const nextDeg = inDegree.get(dependent) - 1;
      inDegree.set(dependent, nextDeg);
      if (nextDeg === 0) {
        ready.push(dependent);
      }
    }
  }

  // Track only modules the user did NOT select, alongside every module needing them.
  const autoAdded = resolved
    .filter((key) => !selectedSet.has(key))
    .map((key) => ({
      module: key,
      requiredBy: (dependents.get(key) || []).slice().sort((a, b) => a.localeCompare(b)),
    }));

  return { resolved, autoAdded };
}
