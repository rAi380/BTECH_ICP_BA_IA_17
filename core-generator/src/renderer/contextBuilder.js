"use strict";

const { getRegistry } = require("../catalogue/moduleRegistry");
const { defaultOptionsOf } = require("../resolver/conflictValidator");
const { slugify, normalizeRegistry, clone } = require("../utils/helpers");
const pkg = require("../../package.json");

/** Environment variables every generated project gets, before module-specific ones. */
function baseEnvVariables(slug) {
  return [
    { key: "NODE_ENV", value: "development", modules: ["base"] },
    { key: "PORT", value: "5000", modules: ["base"] },
    { key: "MONGODB_URI", value: `mongodb://127.0.0.1:27017/${slug}`, modules: ["base"] },
  ];
}

/**
 * Build the object that is passed to every EJS template.
 *
 * @param {object} configuration  normalized configuration (validateConfiguration().configuration)
 * @param {object} resolution     result of resolveDependencies()
 * @param {{registry?: object, now?: Date}} [opts]
 */
function buildContext(configuration, resolution, opts = {}) {
  const { map } = normalizeRegistry(opts.registry || getRegistry());
  const now = opts.now || new Date();
  const slug = slugify(configuration.storeName);
  const resolved = resolution.resolvedModules;

  // Module options = defaults overridden by the user's choices
  const options = {};
  resolved.forEach((id) => {
    options[id] = { ...defaultOptionsOf(map[id]), ...((configuration.options && configuration.options[id]) || {}) };
  });

  // Environment variables (each key once, remembering which modules use it)
  const envByKey = new Map(baseEnvVariables(slug).map((v) => [v.key, v]));
  resolved.forEach((id) => {
    (map[id].envKeys || []).forEach((key) => {
      if (envByKey.has(key)) envByKey.get(key).modules.push(id);
      else envByKey.set(key, { key, value: "", modules: [id] });
    });
  });
  const envVariables = Array.from(envByKey.values());

  const modules = {};
  resolved.forEach((id) => { modules[id] = true; });

  return {
    storeName: configuration.storeName,
    storeSlug: slug,
    description: configuration.description,
    currency: configuration.currency,
    theme: configuration.theme,
    selectedModules: [...resolution.selectedModules],
    resolvedModules: [...resolved],
    autoAdded: [...resolution.autoAdded],
    modules,                                   // modules.payments === true when included
    hasModule: (id) => modules[id] === true,   // hasModule("payments")
    options,                                   // options.payments.provider
    moduleMeta: resolved.map((id) => ({
      id, name: map[id].name, description: map[id].description, version: map[id].version,
    })),
    envVariables: clone(envVariables),
    envKeys: envVariables.map((v) => v.key),
    project: {
      name: slug,
      slug,
      version: "1.0.0",
      generatedAt: now.toISOString(),
      generator: { name: pkg.name, version: pkg.version },
    },
  };
}

module.exports = { buildContext, baseEnvVariables };
