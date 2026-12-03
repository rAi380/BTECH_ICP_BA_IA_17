"use strict";

const path = require("path");
const fs = require("fs-extra");
const semver = require("semver");
const { AssemblyError, ERROR_CODES, createError } = require("../utils/errors");
const { safeJoin } = require("../utils/pathSafety");
const { normalizeRegistry, hasOwn, isPlainObject } = require("../utils/helpers");

/**
 * Choose one version range from several requirements for the same package.
 * - identical strings: fine
 * - valid semver ranges that overlap: the range with the highest minimum version wins
 * - ranges that do not overlap (or non-semver specs that differ): incompatible
 * @returns {{ ok: boolean, version?: string }}
 */
function pickVersion(requirements) {
  const versions = [...new Set(requirements.map((r) => r.version))];
  if (versions.length === 1) return { ok: true, version: versions[0] };
  if (versions.some((v) => semver.validRange(v) === null)) return { ok: false };

  for (let i = 0; i < versions.length; i++) {
    for (let j = i + 1; j < versions.length; j++) {
      if (!semver.intersects(versions[i], versions[j])) return { ok: false };
    }
  }
  const best = versions.reduce((a, b) => (semver.gt(semver.minVersion(b), semver.minVersion(a)) ? b : a));
  return { ok: true, version: best };
}

const sortKeys = (obj) => Object.fromEntries(Object.entries(obj).sort(([a], [b]) => a.localeCompare(b)));

/**
 * Merge module dependencies into a base package.json object (pure function).
 *
 * @param {object} basePackageJson   parsed package.json of the base template
 * @param {Array<{id: string, dependencies: Array<{name, version, dev?}>}>} modules
 * @returns {{ packageJson: object, added: string[], errors: object[], warnings: object[] }}
 */
function mergeDependencies(basePackageJson, modules) {
  const errors = [];
  const warnings = [];
  const requirements = new Map(); // name -> [{ source, version, dev }]

  const add = (name, version, dev, source) => {
    if (!requirements.has(name)) requirements.set(name, []);
    requirements.get(name).push({ source, version, dev });
  };

  const base = isPlainObject(basePackageJson) ? basePackageJson : {};
  Object.entries(base.dependencies || {}).forEach(([n, v]) => add(n, v, false, "base"));
  Object.entries(base.devDependencies || {}).forEach(([n, v]) => add(n, v, true, "base"));
  const baseNames = new Set(requirements.keys());

  for (const mod of modules) {
    for (const dep of mod.dependencies || []) add(dep.name, dep.version, dep.dev === true, mod.id);
  }

  const dependencies = {};
  const devDependencies = {};
  const added = [];

  for (const [name, reqs] of requirements) {
    const picked = pickVersion(reqs);
    if (!picked.ok) {
      errors.push(createError(ERROR_CODES.INCOMPATIBLE_DEPENDENCY_VERSIONS,
        `Incompatible versions required for "${name}": ${reqs.map((r) => `${r.source} wants ${r.version}`).join(", ")}.`,
        { name, requirements: reqs.map((r) => ({ source: r.source, version: r.version })) }));
      continue;
    }
    const runtime = reqs.some((r) => !r.dev);
    if (runtime && reqs.some((r) => r.dev)) {
      warnings.push(createError(ERROR_CODES.INVALID_FIELD,
        `"${name}" is a dev dependency for some sources and a runtime dependency for others; it was kept in dependencies.`, { name }));
    }
    (runtime ? dependencies : devDependencies)[name] = picked.version;
    if (!baseNames.has(name)) added.push(name);
  }

  const packageJson = { ...base, dependencies: sortKeys(dependencies), devDependencies: sortKeys(devDependencies) };
  return { packageJson, added: added.sort(), errors, warnings };
}

/**
 * Read package.json from a project directory, merge module dependencies and write it back.
 * If the base template has no package.json, a minimal one is created (`fallback`).
 */
async function mergePackageJsonInProject(projectDir, resolvedModules, registry, fallback = {}) {
  const { map } = normalizeRegistry(registry);
  const file = safeJoin(projectDir, "package.json");
  const warnings = [];

  let base;
  if (await fs.pathExists(file)) {
    try {
      base = JSON.parse(await fs.readFile(file, "utf8"));
    } catch (err) {
      throw new AssemblyError(`The base package.json is not valid JSON: ${err.message}`, {}, ERROR_CODES.INVALID_PACKAGE_JSON);
    }
  } else {
    base = { name: "generated-store", version: "1.0.0", private: true, ...fallback };
    warnings.push(createError(ERROR_CODES.INVALID_PACKAGE_JSON, "The base template has no package.json; a minimal one was created."));
  }

  const modules = resolvedModules.filter((id) => hasOwn(map, id)).map((id) => ({ id, dependencies: map[id].dependencies || [] }));
  const merged = mergeDependencies(base, modules);
  if (merged.errors.length > 0) {
    throw new AssemblyError("Incompatible dependency versions detected.", { errors: merged.errors }, ERROR_CODES.INCOMPATIBLE_DEPENDENCY_VERSIONS);
  }

  await fs.ensureDir(path.dirname(file));
  await fs.writeFile(file, JSON.stringify(merged.packageJson, null, 2) + "\n", "utf8");
  return { added: merged.added, warnings: [...warnings, ...merged.warnings], packageJson: merged.packageJson };
}

module.exports = { mergeDependencies, mergePackageJsonInProject, pickVersion };
