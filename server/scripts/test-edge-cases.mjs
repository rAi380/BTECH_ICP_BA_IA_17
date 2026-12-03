import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import os from 'node:os';
import path from 'node:path';
import fs from 'fs-extra';
import { generate, previewBuild } from '../src/generator/index.js';
import { safeTargetPath } from '../src/generator/render.js';
import { mergeInjections } from '../src/generator/merge.js';
import { streamZipToResponse } from '../src/generator/zip.js';
import { resolve } from '../src/generator/resolve.js';
import { MODULES } from '../src/catalogue/modules.js';

async function readAllFiles(dir, tree) {
  const map = new Map();
  for (const rel of tree) {
    map.set(rel, await fs.readFile(path.join(dir, rel), 'utf8'));
  }
  return map;
}

function createMockRes() {
  const stream = new PassThrough();
  const headers = {};
  const chunks = [];
  stream.on('data', (c) => chunks.push(c));
  stream.setHeader = (k, v) => {
    headers[k.toLowerCase()] = v;
  };
  stream.getHeader = (k) => headers[k.toLowerCase()];
  return { stream, headers, chunks };
}

async function run() {
  // 1. Products-only: unused markers stripped, no auth import in product.routes.js
  const prodOnly = await generate({
    name: 'Minimal Catalog',
    store: { currency: 'USD', theme: { primary: '#111111', accent: '#222222' } },
    modules: ['products'],
  });
  try {
    assert.deepEqual(prodOnly.resolved, ['products']);
    const serverIndex = await fs.readFile(path.join(prodOnly.dir, 'server/src/index.js'), 'utf8');
    assert.doesNotMatch(serverIndex, /@imports|@mount-routes/);
    const mainJsx = await fs.readFile(path.join(prodOnly.dir, 'client/src/main.jsx'), 'utf8');
    assert.doesNotMatch(mainJsx, /@imports|@providers/);
    const prodRoutes = await fs.readFile(
      path.join(prodOnly.dir, 'server/src/routes/product.routes.js'),
      'utf8'
    );
    assert.doesNotMatch(prodRoutes, /middlewares\/auth\.js/);
  } finally {
    await fs.remove(prodOnly.dir);
  }

  // 2. Reviews without Auth -> auto-adds Auth
  const revRes = resolve(['reviews', 'products'], MODULES);
  assert.deepEqual(revRes.resolved, ['auth', 'products', 'reviews']);
  assert.deepEqual(revRes.autoAdded, [{ module: 'auth', requiredBy: ['reviews'] }]);

  // 3. Admin without Orders -> admin controller skips Order import
  const adminNoOrders = await generate({
    name: 'Catalog Admin',
    store: { currency: 'INR', theme: { primary: '#6366f1', accent: '#14b8a6' } },
    modules: ['products', 'admin'],
  });
  try {
    const adminCtrl = await fs.readFile(
      path.join(adminNoOrders.dir, 'server/src/controllers/admin.controller.js'),
      'utf8'
    );
    assert.match(adminCtrl, /Product\.countDocuments/);
    assert.doesNotMatch(adminCtrl, /Order\.countDocuments/);
  } finally {
    await fs.remove(adminNoOrders.dir);
  }

  // 4. Orders without Payments -> Order model omits payment subdocument
  const ordersNoPay = await generate({
    name: 'COD Store',
    store: { currency: 'INR', theme: { primary: '#6366f1', accent: '#14b8a6' } },
    modules: ['orders'],
  });
  try {
    const orderModel = await fs.readFile(
      path.join(ordersNoPay.dir, 'server/src/models/Order.js'),
      'utf8'
    );
    assert.doesNotMatch(orderModel, /providerOrderId/);
  } finally {
    await fs.remove(ordersNoPay.dir);
  }

  // 5. Determinism + same name generated twice -> byte-for-byte identical output
  const run1 = await generate({
    name: 'Repeat Store',
    store: { currency: 'EUR', theme: { primary: '#111827', accent: '#14b8a6' } },
    modules: ['reviews', 'payments'],
    options: { payments: { provider: 'mock' } },
  });
  const run2 = await generate({
    name: 'Repeat Store',
    store: { currency: 'EUR', theme: { primary: '#111827', accent: '#14b8a6' } },
    modules: ['payments', 'reviews'],
    options: { payments: { provider: 'mock' } },
  });
  try {
    assert.notEqual(run1.dir, run2.dir);
    assert.deepEqual(run1.fileTree, run2.fileTree);
    const files1 = await readAllFiles(run1.dir, run1.fileTree);
    const files2 = await readAllFiles(run2.dir, run2.fileTree);
    for (const [rel, content] of files1.entries()) {
      assert.equal(content, files2.get(rel), `Non-deterministic output in ${rel}`);
    }
  } finally {
    await fs.remove(run1.dir);
    await fs.remove(run2.dir);
  }

  // 6. Dry-run previewBuild parity with full generate
  const previewInput = {
    name: 'Parity Store',
    store: { currency: 'USD', theme: { primary: '#000', accent: '#fff' } },
    modules: ['payments'],
    options: { products: { categories: false, variants: true }, payments: { provider: 'mock' } },
  };
  const prev = await previewBuild(previewInput);
  const full = await generate(previewInput);
  try {
    assert.deepEqual(prev.resolved, full.resolved);
    assert.deepEqual(prev.fileTree, full.fileTree);
    assert.deepEqual(
      prev.envKeys.map((e) => e.key),
      full.envKeys.map((e) => e.key)
    );
  } finally {
    await fs.remove(full.dir);
  }

  // 7. Path traversal & missing merge target errors
  assert.throws(() => safeTargetPath('/tmp/safe-root', '../../etc/passwd'), /Unsafe output path/);
  const tmpFail = await fs.mkdtemp(path.join(os.tmpdir(), 'ecom-merge-fail-'));
  try {
    await assert.rejects(
      () => mergeInjections(tmpFail, [{ 'missing/file.js': { '// @imports': ['x'] } }]),
      /missing\/file\.js/
    );
  } finally {
    await fs.remove(tmpFail);
  }

  // 8. Validation rejections before generation
  await assert.rejects(
    () =>
      generate({
        name: 'No Products',
        store: { currency: 'USD', theme: { primary: '#111', accent: '#222' } },
        modules: ['auth', 'admin'],
      }),
    /products/i
  );
  await assert.rejects(
    () =>
      generate({
        name: '!!!',
        store: { currency: 'USD', theme: { primary: '#111', accent: '#222' } },
        modules: ['products'],
      }),
    /slug/i
  );
  await assert.rejects(
    () =>
      generate({
        name: 'Bad Currency',
        store: { currency: 'US', theme: { primary: '#111', accent: '#222' } },
        modules: ['products'],
      }),
    /3-letter/i
  );

  // 9. Zip streaming + temp dir cleanup on finish AND on client abort
  const zipGen = await generate({
    name: 'Zip Stream Store',
    store: { currency: 'INR', theme: { primary: '#6366f1', accent: '#14b8a6' } },
    modules: ['products'],
  });
  const { stream, headers, chunks } = createMockRes();
  const outcome = await streamZipToResponse(zipGen.dir, zipGen.slug, stream);
  assert.equal(headers['content-type'], 'application/zip');
  assert.equal(headers['content-disposition'], 'attachment; filename="zip-stream-store.zip"');
  assert.ok(outcome.sizeBytes > 1000);
  const zipBuf = Buffer.concat(chunks);
  assert.equal(zipBuf[0], 0x50); // 'P'
  assert.equal(zipBuf[1], 0x4b); // 'K'
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(await fs.pathExists(zipGen.dir), false, 'Temp dir must be deleted after zip finish');

  // Abort test
  const abortGen = await generate({
    name: 'Abort Store',
    store: { currency: 'INR', theme: { primary: '#6366f1', accent: '#14b8a6' } },
    modules: ['products'],
  });
  const abortRes = new PassThrough();
  abortRes.setHeader = () => {};
  const zipPromise = streamZipToResponse(abortGen.dir, abortGen.slug, abortRes);
  setImmediate(() => {
    abortRes.emit('close');
  });
  const abortOutcome = await zipPromise;
  assert.equal(abortOutcome.aborted, true);
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(await fs.pathExists(abortGen.dir), false, 'Temp dir must be deleted on client abort');

  console.log('All 9 edge-case suites passed!');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
