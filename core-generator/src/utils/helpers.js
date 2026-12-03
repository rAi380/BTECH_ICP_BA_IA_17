"use strict";

const hasOwn = (obj, key) => Object.prototype.hasOwnProperty.call(obj, key);

function isPlainObject(value) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function unique(list) {
  return Array.from(new Set(list));
}

function deepFreeze(value) {
  if (value && typeof value === "object" && !Object.isFrozen(value)) {
    Object.freeze(value);
    Object.values(value).forEach(deepFreeze);
  }
  return value;
}

/** Deep clone for JSON-safe data. */
function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function slugify(text, fallback = "store") {
  const slug = String(text || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || fallback;
}

/**
 * Accepts a registry as either { id: definition } or [definition, ...] and
 * returns { map, duplicates } where map is { id: definition }.
 * (Arrays are the only form in which a duplicate ID can be expressed.)
 */
function normalizeRegistry(registry) {
  const map = Object.create(null);
  const duplicates = [];
  if (Array.isArray(registry)) {
    for (const def of registry) {
      if (!def || typeof def.id !== "string") continue;
      if (hasOwn(map, def.id)) {
        duplicates.push(def.id);
        continue;
      }
      map[def.id] = def;
    }
  } else if (isPlainObject(registry)) {
    for (const key of Object.keys(registry)) map[key] = registry[key];
  }
  return { map, duplicates };
}

/** The list of module IDs a definition depends on (always an array). */
function depsOf(def) {
  return def && Array.isArray(def.dependsOn) ? def.dependsOn : [];
}

module.exports = { hasOwn, isPlainObject, unique, deepFreeze, clone, slugify, normalizeRegistry, depsOf };
