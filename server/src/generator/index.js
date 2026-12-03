import fs from 'fs-extra';
import { MODULES } from '../catalogue/modules.js';
import { validateBlueprint } from '../schemas/blueprint.schema.js';
import { resolve } from './resolve.js';
import { renderTemplates, previewTemplates } from './render.js';
import { mergeInjections } from './merge.js';
import { buildEnvExample, dedupeEnvKeys } from './envBuilder.js';
import { formatOutputDirectory, listFileTree } from './format.js';

/**
 * Full generation pipeline:
 * validate -> resolve -> render -> merge -> .env.example -> prettier -> return metadata.
 * Cleans up temp dir immediately if any step fails.
 */
export async function generate(blueprintInput) {
  const blueprint = validateBlueprint(blueprintInput);
  const { resolved, autoAdded } = resolve(blueprint.modules, MODULES);
  const { dir, injections, envKeys: rawEnvKeys } = await renderTemplates(blueprint, resolved);

  try {
    await mergeInjections(dir, injections);
    const envKeys = await buildEnvExample(dir, rawEnvKeys);
    await formatOutputDirectory(dir);
    const fileTree = await listFileTree(dir);

    return {
      dir,
      slug: blueprint.store.slug,
      blueprint,
      resolved,
      autoAdded,
      envKeys,
      fileTree,
    };
  } catch (err) {
    await fs.remove(dir).catch(() => {});
    throw err;
  }
}

/**
 * Dry-run preview used by POST /api/v1/builds/:id/resolve (no temp files written).
 */
export async function previewBuild(input) {
  const selected = Array.isArray(input?.modules) ? input.modules : [];
  const { resolved, autoAdded } = resolve(selected, MODULES);

  const previewBlueprint = {
    name: input?.name || 'Preview Store',
    store: {
      name: input?.name || 'Preview Store',
      slug: 'preview-store',
      currency: input?.store?.currency || 'INR',
      theme: input?.store?.theme || { primary: '#6366f1', accent: '#14b8a6' },
    },
    modules: selected,
    options: {},
  };

  // Fill option defaults for every resolved module so conditional files preview accurately.
  for (const mod of MODULES) {
    if (!resolved.includes(mod.key)) continue;
    const provided = input?.options?.[mod.key] || {};
    const merged = {};
    for (const [optKey, def] of Object.entries(mod.options || {})) {
      merged[optKey] = provided[optKey] !== undefined ? provided[optKey] : def.default;
    }
    previewBlueprint.options[mod.key] = merged;
  }

  const { fileTree, envKeys: rawEnvKeys } = await previewTemplates(previewBlueprint, resolved);
  const envKeys = dedupeEnvKeys(rawEnvKeys);

  return {
    resolved,
    autoAdded,
    envKeys,
    fileTree,
  };
}
