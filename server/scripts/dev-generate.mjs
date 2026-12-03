#!/usr/bin/env node
// STAND-IN generator for testing templates before the real generator (Member 1) is ready.
// Usage: node scripts/dev-generate.mjs <config.json> <outDir>
import fs from 'fs-extra';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ejs from 'ejs';
import * as prettier from 'prettier';

const here = path.dirname(fileURLToPath(import.meta.url));
const TEMPLATES = path.resolve(here, '../templates');

const DEPS = {
  auth: [],
  products: [],
  cart: ['products', 'auth'],
  orders: ['cart', 'products', 'auth'],
  payments: ['orders'],
};
const DEFAULT_OPTIONS = {
  products: { variants: true, categories: true },
  payments: { provider: 'razorpay' },
  auth: { strategy: 'jwt' },
};

function resolve(selected) {
  const order = [];
  const visit = (key, stack = []) => {
    if (stack.includes(key)) throw new Error(`Dependency cycle: ${[...stack, key].join(' -> ')}`);
    if (!DEPS[key]) throw new Error(`Unknown module: ${key}`);
    if (order.includes(key)) return;
    DEPS[key].forEach((d) => visit(d, [...stack, key]));
    order.push(key);
  };
  selected.forEach((k) => visit(k));
  return order;
}

async function* walk(dir, base = dir) {
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(full, base);
    else yield path.relative(base, full);
  }
}

async function main() {
  const [configPath, outDir] = process.argv.slice(2);
  if (!configPath || !outDir) throw new Error('Usage: dev-generate.mjs <config.json> <outDir>');
  const config = await fs.readJson(configPath);

  const resolved = resolve(config.modules);
  const slug = config.store.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const options = {};
  for (const key of resolved) options[key] = { ...DEFAULT_OPTIONS[key], ...config.options?.[key] };
  const ctx = {
    store: { currency: 'INR', theme: { primary: '#6366F1', accent: '#14B8A6' }, ...config.store, slug },
    options,
    modules: resolved,
    has: (key) => resolved.includes(key),
  };

  await fs.emptyDir(outDir);
  const injections = []; // { file, marker, lines }
  const envKeys = [];

  for (const source of ['base', ...resolved.map((k) => `modules/${k}`)]) {
    const root = path.join(TEMPLATES, source);
    for await (const rel of walk(root)) {
      if (rel === 'module.json.ejs') {
        const manifest = JSON.parse(await ejs.renderFile(path.join(root, rel), ctx));
        for (const [file, markers] of Object.entries(manifest.inject)) {
          for (const [marker, lines] of Object.entries(markers)) injections.push({ file, marker, lines });
        }
        envKeys.push(...manifest.envKeys);
        continue;
      }
      if (rel.endsWith('.ejs')) {
        const out = await ejs.renderFile(path.join(root, rel), ctx);
        if (out.trim()) await fs.outputFile(path.join(outDir, rel.slice(0, -4)), out);
      } else {
        await fs.copy(path.join(root, rel), path.join(outDir, rel));
      }
    }
  }

  // Merge pass: replace each marker line with the concatenated injections (dependency order).
  const files = new Map();
  for (const { file, marker, lines } of injections) {
    const key = `${file}\0${marker}`;
    files.set(key, [...(files.get(key) || []), ...lines]);
  }
  const touched = new Set(injections.map((i) => i.file));
  for (const file of touched) {
    const target = path.join(outDir, file);
    let content = await fs.readFile(target, 'utf8');
    for (const [key, lines] of files) {
      const [f, marker] = key.split('\0');
      if (f === file) content = replaceMarker(content, marker, lines);
    }
    await fs.writeFile(target, content);
  }
  // Markers nobody injected into are removed too.
  for await (const rel of walk(outDir)) {
    if (!/\.(js|jsx)$/.test(rel)) continue;
    const target = path.join(outDir, rel);
    const content = await fs.readFile(target, 'utf8');
    const cleaned = content
      .split('\n')
      .filter((l) => !/^\s*(\/\/ @[\w-]+|\{\/\* @[\w-]+ \*\/\})\s*$/.test(l))
      .join('\n');
    if (cleaned !== content) await fs.writeFile(target, cleaned);
  }

  await fs.writeFile(path.join(outDir, '.env.example'), buildEnv(envKeys));

  // Prettier pass.
  const parsers = { '.js': 'babel', '.jsx': 'babel', '.json': 'json', '.css': 'css', '.html': 'html' };
  for await (const rel of walk(outDir)) {
    const parser = parsers[path.extname(rel)];
    if (!parser) continue;
    const target = path.join(outDir, rel);
    const src = await fs.readFile(target, 'utf8');
    await fs.writeFile(target, await prettier.format(src, { parser, singleQuote: true, printWidth: 100 }));
  }

  console.log(`Generated ${resolved.join(', ')} -> ${outDir}`);
}

function replaceMarker(content, marker, lines) {
  return content
    .split('\n')
    .flatMap((line) => {
      if (!line.includes(marker)) return [line];
      const indent = line.match(/^\s*/)[0];
      return lines.map((l) => indent + l);
    })
    .join('\n');
}

function buildEnv(envKeys) {
  const seen = new Set();
  return (
    envKeys
      .filter((k) => !seen.has(k.key) && seen.add(k.key))
      .map((k) => `# ${k.comment}${k.required ? ' (required)' : ''}\n${k.key}=${k.example ?? ''}`)
      .join('\n\n') + '\n'
  );
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});