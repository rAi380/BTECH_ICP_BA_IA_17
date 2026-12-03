import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'fs-extra';
import { MODULES } from './modules.js';
import { Module } from '../models/Module.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MODULES_TEMPLATE_DIR = path.resolve(__dirname, '../templates/modules');

async function listModuleTemplates(modKey) {
  const dir = path.join(MODULES_TEMPLATE_DIR, modKey);
  if (!(await fs.pathExists(dir))) return [];

  const result = [];
  async function walk(current, prefix = '') {
    const entries = await fs.readdir(current, { withFileTypes: true });
    entries.sort((a, b) => a.name.localeCompare(b.name));
    for (const entry of entries) {
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) {
        await walk(full, rel);
      } else if (entry.isFile() && entry.name !== 'module.json.ejs') {
        result.push({
          path: rel.endsWith('.ejs') ? rel.slice(0, -4) : rel,
          engine: rel.endsWith('.ejs') ? 'ejs' : 'static',
        });
      }
    }
  }
  await walk(dir);
  return result;
}

/**
 * Upserts the declarative MODULES catalogue into MongoDB so GET /api/v1/modules
 * and admin catalogue management operate on live database documents.
 */
export async function seedModules() {
  for (let i = 0; i < MODULES.length; i += 1) {
    const mod = MODULES[i];
    const templates = await listModuleTemplates(mod.key);
    await Module.findOneAndUpdate(
      { key: mod.key },
      {
        $set: {
          name: mod.name,
          description: mod.description,
          icon: mod.icon,
          dependsOn: mod.dependsOn,
          options: mod.options,
          envKeys: mod.envKeys,
          category: mod.category,
          templates,
          order: i + 1,
          isActive: true,
        },
      },
      { upsert: true, new: true }
    );
  }
  return MODULES.length;
}
