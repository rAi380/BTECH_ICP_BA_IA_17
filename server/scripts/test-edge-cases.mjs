import assert from 'node:assert/strict';
import { PassThrough } from 'node:stream';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import fs from 'fs-extra';
import express from 'express';
import { generate, previewBuild } from '../src/generator/index.js';
import { safeTargetPath } from '../src/generator/render.js';
import { mergeInjections } from '../src/generator/merge.js';
import { dedupeEnvKeys } from '../src/generator/envBuilder.js';
import { streamZipToResponse } from '../src/generator/zip.js';
import { resolve, validateCatalogue } from '../src/generator/resolve.js';
import { validateBlueprint } from '../src/schemas/blueprint.schema.js';
import { MODULES } from '../src/catalogue/modules.js';
import { errorHandler, notFound } from '../src/middlewares/error.js';
import generateRoutes from '../src/routes/generate.routes.js';

const require = createRequire(import.meta.url);
// Use esbuild installed in client/node_modules to syntax-parse every generated .js and .jsx file.
const esbuild = require('../../client/node_modules/esbuild');

async function readAllFiles(dir, tree) {
  const map = new Map();
  for (const rel of tree) {
    map.set(rel, await fs.readFile(path.join(dir, rel), 'utf8'));
  }
  return map;
}

async function assertGeneratedProjectClean(dir, tree) {
  for (const rel of tree) {
    const content = await fs.readFile(path.join(dir, rel), 'utf8');

    // No unrendered EJS tags or unmerged template markers should ever survive.
    assert.doesNotMatch(content, /<%[_\-=]?/, `Unrendered EJS tag found in ${rel}`);
    assert.doesNotMatch(
      content,
      /@(imports|mount-routes|seed-imports|seed-run|providers|routes|nav-links)\b/,
      `Leftover merge marker found in ${rel}`
    );

    if (rel.endsWith('.json')) {
      assert.doesNotThrow(() => JSON.parse(content), `Invalid JSON in ${rel}`);
    }

    if (rel.endsWith('.js') || rel.endsWith('.jsx')) {
      const loader = rel.endsWith('.jsx') ? 'jsx' : 'js';
      await esbuild.transform(content, { loader, sourcefile: rel });
    }
  }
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
  // 1. Matrix of module combinations: validate every generated JS/JSX/JSON file & zero leftover markers.
  const matrix = [
    {
      label: 'products-only-minimal',
      blueprint: {
        name: '  Minimal   Catalog  ',
        store: { currency: 'usd', theme: { primary: '#111', accent: '#222' } },
        modules: ['products'],
        options: { products: { variants: false, categories: false } },
      },
    },
    {
      label: 'products-cart-no-orders',
      blueprint: {
        name: 'Cart Only Store',
        store: { currency: 'INR', theme: { primary: '#111827', accent: '#14b8a6' } },
        modules: ['cart'],
      },
    },
    {
      label: 'orders-without-payments',
      blueprint: {
        name: 'COD Store',
        store: { currency: 'INR', theme: { primary: '#6366f1', accent: '#14b8a6' } },
        modules: ['orders'],
      },
    },
    {
      label: 'admin-without-orders',
      blueprint: {
        name: 'Catalog Admin',
        store: { currency: 'INR', theme: { primary: '#6366f1', accent: '#14b8a6' } },
        modules: ['products', 'admin'],
      },
    },
    {
      label: 'payments-razorpay-auto',
      blueprint: {
        name: 'Razorpay Auto Store',
        store: { currency: 'INR', theme: { primary: '#6366f1', accent: '#14b8a6' } },
        modules: ['payments'],
      },
    },
    {
      label: 'all-modules-mock',
      blueprint: {
        name: 'All Modules Mock',
        store: {
          currency: 'EUR',
          theme: { primary: '#0f172a', accent: '#14b8a6' },
          logoUrl: 'https://example.com/logo.png',
        },
        modules: ['auth', 'products', 'cart', 'orders', 'payments', 'admin', 'reviews'],
        options: {
          products: { variants: true, categories: true },
          payments: { provider: 'mock' },
        },
      },
    },
  ];

  for (const item of matrix) {
    const out = await generate(item.blueprint);
    try {
      await assertGeneratedProjectClean(out.dir, out.fileTree);

      if (item.label === 'products-only-minimal') {
        assert.equal(out.blueprint.store.slug, 'minimal-catalog');
        assert.equal(out.blueprint.store.currency, 'USD');
        assert.equal(out.fileTree.includes('server/src/models/Category.js'), false);
        const prodRoutes = await fs.readFile(
          path.join(out.dir, 'server/src/routes/product.routes.js'),
          'utf8'
        );
        assert.doesNotMatch(prodRoutes, /middlewares\/auth\.js/);
      }

      if (item.label === 'payments-razorpay-auto') {
        const srvPkg = await fs.readJson(path.join(out.dir, 'server/package.json'));
        assert.ok(srvPkg.dependencies.razorpay, 'Razorpay SDK should be in server/package.json');
        const envExample = await fs.readFile(path.join(out.dir, '.env.example'), 'utf8');
        assert.match(envExample, /RAZORPAY_KEY_ID=/);
      }

      if (item.label === 'all-modules-mock') {
        const srvPkg = await fs.readJson(path.join(out.dir, 'server/package.json'));
        assert.equal(srvPkg.dependencies.razorpay, undefined);
      }
    } finally {
      await fs.remove(out.dir);
    }
  }

  // 2. Resolver edge cases: duplicates, self-cycle, disconnected cycle, reviews without auth
  const dupSel = resolve(['payments', 'payments', 'orders'], MODULES);
  assert.deepEqual(dupSel.resolved, ['auth', 'products', 'cart', 'orders', 'payments']);
  assert.deepEqual(
    dupSel.autoAdded.map((a) => a.module),
    ['auth', 'products', 'cart']
  );

  const revRes = resolve(['reviews', 'products'], MODULES);
  assert.deepEqual(revRes.autoAdded, [{ module: 'auth', requiredBy: ['reviews'] }]);

  assert.throws(
    () => validateCatalogue([{ key: 'self', dependsOn: ['self'] }]),
    /self -> self/
  );
  assert.throws(
    () =>
      validateCatalogue([
        { key: 'ok', dependsOn: [] },
        { key: 'x', dependsOn: ['y'] },
        { key: 'y', dependsOn: ['x'] },
      ]),
    /x -> y -> x/
  );

  // 3. Env key deduplication edge case: required: true wins over required: false
  const deduped = dedupeEnvKeys([
    { key: 'K1', example: 'a', comment: 'first', required: false },
    { key: 'K1', example: 'b', comment: 'second', required: true },
  ]);
  assert.equal(deduped.length, 1);
  assert.equal(deduped[0].required, true);

  // 4. Determinism + same name generated twice -> byte-for-byte identical output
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

  // 5. Dry-run previewBuild parity with full generate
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

  // 6. Path traversal & missing merge target / missing marker errors
  assert.throws(() => safeTargetPath('/tmp/safe-root', '../../etc/passwd'), /Unsafe output path/);
  const tmpFail = await fs.mkdtemp(path.join(os.tmpdir(), 'ecom-merge-fail-'));
  try {
    await assert.rejects(
      () => mergeInjections(tmpFail, [{ 'missing/file.js': { '// @imports': ['x'] } }]),
      /missing\/file\.js/
    );
    await fs.writeFile(path.join(tmpFail, 'plain.js'), 'console.log(1);\n');
    await assert.rejects(
      () => mergeInjections(tmpFail, [{ 'plain.js': { '// @missing-marker': ['x'] } }]),
      /@missing-marker/
    );
  } finally {
    await fs.remove(tmpFail);
  }

  // 7. Validation edge cases
  assert.throws(
    () =>
      validateBlueprint({
        name: 'A',
        store: { currency: 'USD', theme: { primary: '#111', accent: '#222' } },
        modules: ['products'],
      }),
    /2-60|2 and 60/
  );
  assert.throws(
    () =>
      validateBlueprint({
        name: 'Bad Hex',
        store: { currency: 'USD', theme: { primary: 'red', accent: '#222' } },
        modules: ['products'],
      }),
    /hex/i
  );
  assert.throws(
    () =>
      validateBlueprint({
        name: 'Bad Option Type',
        store: { currency: 'USD', theme: { primary: '#111', accent: '#222' } },
        modules: ['products'],
        options: { products: { variants: 'yes' } },
      })
  );
  assert.throws(
    () =>
      validateBlueprint({
        name: 'Unknown Mod Option',
        store: { currency: 'USD', theme: { primary: '#111', accent: '#222' } },
        modules: ['products'],
        options: { shipping: { fast: true } },
      })
  );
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

  // 8. Zip streaming + temp dir cleanup on finish AND on client abort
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

  // 9. Live Express HTTP endpoint check for /api/v1/resolve and 404/400 error JSON shape
  const app = express();
  app.use(express.json());
  app.use('/api/v1', generateRoutes);
  app.use(notFound);
  app.use(errorHandler);

  await new Promise((resolveServer, rejectServer) => {
    const srv = app.listen(0, '127.0.0.1', async () => {
      try {
        const { port } = srv.address();
        const base = `http://127.0.0.1:${port}/api/v1`;

        const okRes = await fetch(`${base}/resolve`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ modules: ['payments'], options: { payments: { provider: 'mock' } } }),
        });
        assert.equal(okRes.status, 200);
        const okJson = await okRes.json();
        assert.equal(okJson.success, true);
        assert.deepEqual(okJson.data.resolved, ['auth', 'products', 'cart', 'orders', 'payments']);

        const badRes = await fetch(`${base}/resolve`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ modules: ['unknown-mod'] }),
        });
        assert.equal(badRes.status, 400);
        const badJson = await badRes.json();
        assert.equal(badJson.success, false);
        assert.equal(badJson.error.code, 'VALIDATION_ERROR');

        const nfRes = await fetch(`${base}/does-not-exist`);
        assert.equal(nfRes.status, 404);
        const nfJson = await nfRes.json();
        assert.equal(nfJson.success, false);
        assert.equal(nfJson.error.code, 'NOT_FOUND');

        srv.close(resolveServer);
      } catch (err) {
        srv.close(() => rejectServer(err));
      }
    });
  });

  console.log('All expanded edge-case suites (matrix, esbuild syntax, HTTP, zip, cleanup) passed!');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
