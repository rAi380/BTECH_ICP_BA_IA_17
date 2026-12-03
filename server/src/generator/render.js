import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ejs from 'ejs';
import fs from 'fs-extra';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const TEMPLATES_ROOT = path.resolve(__dirname, '../templates');

/**
 * Ensures any relative template output path stays strictly inside rootDir.
 * Protects against path traversal (e.g. "../../etc/passwd").
 */
export function safeTargetPath(rootDir, relPath) {
  const resolvedRoot = path.resolve(rootDir);
  const resolvedTarget = path.resolve(resolvedRoot, relPath);
  if (
    resolvedTarget !== resolvedRoot &&
    !resolvedTarget.startsWith(resolvedRoot + path.sep)
  ) {
    throw new Error(`Unsafe output path outside target directory: "${relPath}"`);
  }
  return resolvedTarget;
}

/**
 * Builds the standardized EJS context passed to every template and module.json.ejs.
 */
export function buildTemplateContext(blueprint, resolved) {
  const resolvedSet = new Set(resolved);
  const options = {};
  for (const key of resolved) {
    options[key] = blueprint.options?.[key] ?? {};
  }

  return {
    store: blueprint.store,
    options,
    modules: resolved,
    has: (key) => resolvedSet.has(key),
  };
}

function parseModuleManifest(rawText, isEjs, context, manifestPath) {
  const jsonText = isEjs ? ejs.render(rawText, context) : rawText;
  try {
    const parsed = JSON.parse(jsonText);
    return {
      inject: parsed.inject || {},
      envKeys: Array.isArray(parsed.envKeys) ? parsed.envKeys : [],
    };
  } catch (err) {
    throw new Error(`Invalid JSON in ${manifestPath}: ${err.message}`);
  }
}

async function walkSorted(dir, relBase = '') {
  if (!(await fs.pathExists(dir))) return [];
  const entries = await fs.readdir(dir, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));

  const files = [];
  for (const entry of entries) {
    const relPath = relBase ? `${relBase}/${entry.name}` : entry.name;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await walkSorted(fullPath, relPath)));
    } else if (entry.isFile()) {
      files.push({ fullPath, relPath, name: entry.name });
    }
  }
  return files;
}

async function processTemplateDir(srcDir, targetDir, context, collected, dryRun = false) {
  const files = await walkSorted(srcDir);

  for (const file of files) {
    if (file.relPath === 'module.json.ejs' || file.relPath === 'module.json') {
      const raw = await fs.readFile(file.fullPath, 'utf8');
      const manifest = parseModuleManifest(
        raw,
        file.relPath.endsWith('.ejs'),
        context,
        file.fullPath
      );
      collected.injections.push(manifest.inject);
      collected.envKeys.push(...manifest.envKeys);
      continue;
    }

    if (file.relPath.endsWith('.ejs')) {
      const raw = await fs.readFile(file.fullPath, 'utf8');
      const rendered = ejs.render(raw, context);
      // Skip blank renders so conditional files (e.g. Category.js when categories=false) are omitted.
      if (rendered.trim() === '') {
        continue;
      }
      const outRelPath = file.relPath.slice(0, -4);
      collected.fileSet.add(outRelPath);
      if (!dryRun) {
        const dest = safeTargetPath(targetDir, outRelPath);
        await fs.ensureDir(path.dirname(dest));
        await fs.writeFile(dest, rendered, 'utf8');
      }
    } else {
      collected.fileSet.add(file.relPath);
      if (!dryRun) {
        const dest = safeTargetPath(targetDir, file.relPath);
        await fs.ensureDir(path.dirname(dest));
        await fs.copy(file.fullPath, dest);
      }
    }
  }
}

/**
 * Renders base templates followed by each resolved module into a fresh temp directory.
 * Cleans up the temp directory automatically if rendering fails.
 */
export async function renderTemplates(blueprint, resolved, templatesRoot = TEMPLATES_ROOT) {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ecom-gen-'));
  const context = buildTemplateContext(blueprint, resolved);
  const collected = { injections: [], envKeys: [], fileSet: new Set() };

  try {
    const baseDir = path.join(templatesRoot, 'base');
    await processTemplateDir(baseDir, tempDir, context, collected, false);

    for (const key of resolved) {
      const modDir = path.join(templatesRoot, 'modules', key);
      await processTemplateDir(modDir, tempDir, context, collected, false);
    }

    return {
      dir: tempDir,
      injections: collected.injections,
      envKeys: collected.envKeys,
    };
  } catch (err) {
    await fs.remove(tempDir);
    throw err;
  }
}

/**
 * Dry-run variant used by POST /builds/:id/resolve: computes fileTree and envKeys
 * without writing any temp files on disk.
 */
export async function previewTemplates(blueprint, resolved, templatesRoot = TEMPLATES_ROOT) {
  const context = buildTemplateContext(blueprint, resolved);
  const collected = { injections: [], envKeys: [], fileSet: new Set() };

  const baseDir = path.join(templatesRoot, 'base');
  await processTemplateDir(baseDir, '', context, collected, true);

  for (const key of resolved) {
    const modDir = path.join(templatesRoot, 'modules', key);
    await processTemplateDir(modDir, '', context, collected, true);
  }

  // Include .env.example in the previewed tree when any env keys exist (or always generated).
  collected.fileSet.add('.env.example');

  return {
    fileTree: [...collected.fileSet].sort((a, b) => a.localeCompare(b)),
    envKeys: collected.envKeys,
  };
}
