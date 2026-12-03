import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'fs-extra';
import { safeTargetPath, buildTemplateContext, previewTemplates } from '../src/generator/render.js';

// Path traversal guard
assert.throws(() => safeTargetPath('/tmp/root', '../secret.txt'), /Unsafe output path/);
assert.ok(safeTargetPath('/tmp/root', 'server/src/index.js').endsWith(path.join('server', 'src', 'index.js')));

// Context defaults and helper
const ctx = buildTemplateContext(
  {
    store: { name: 'Demo', slug: 'demo', currency: 'INR', theme: { primary: '#111', accent: '#222' } },
    options: { products: { variants: false, categories: false } },
  },
  ['products']
);
assert.equal(ctx.has('products'), true);
assert.equal(ctx.has('auth'), false);

// Blank .ejs files are excluded from previewTemplates
const prev = await previewTemplates(
  {
    store: { name: 'Demo', slug: 'demo', currency: 'INR', theme: { primary: '#111', accent: '#222' } },
    options: { products: { variants: false, categories: false } },
  },
  ['products']
);
assert.equal(prev.fileTree.includes('server/src/models/Category.js'), false);
assert.equal(prev.fileTree.includes('server/src/models/Product.js'), true);

console.log('test-render passed!');
