import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'fs-extra';
import { generate } from '../src/generator/index.js';

async function run() {
  // (a) Generate ["payments"] -> should auto-resolve auth, products, cart, orders, payments
  const resA = await generate({
    name: 'Payments Only Store',
    store: {
      currency: 'INR',
      theme: { primary: '#6366f1', accent: '#14b8a6' },
    },
    modules: ['payments'],
  });

  try {
    assert.deepEqual(resA.resolved, ['auth', 'products', 'cart', 'orders', 'payments']);
    assert.ok(resA.fileTree.includes('.env.example'));
    assert.ok(resA.fileTree.includes('server/src/models/Category.js'));
    assert.ok(resA.fileTree.includes('server/src/routes/payment.routes.js'));

    const envA = await fs.readFile(path.join(resA.dir, '.env.example'), 'utf8');
    assert.match(envA, /RAZORPAY_KEY_ID=/);
    assert.match(envA, /JWT_SECRET=/);

    const outA = path.join(os.tmpdir(), 'test-gen-payments-only');
    await fs.remove(outA);
    await fs.copy(resA.dir, outA);
    console.log(`(a) Generated ["payments"] into ${outA} (${resA.fileTree.length} files):`);
    console.log(resA.fileTree.join('\n'));
  } finally {
    await fs.remove(resA.dir);
  }

  // (b) Generate all modules with payments.provider="mock", variants=false, categories=false
  const resB = await generate({
    name: 'All Modules Mock Store',
    store: {
      currency: 'USD',
      theme: { primary: '#0f172a', accent: '#14b8a6' },
    },
    modules: ['auth', 'products', 'cart', 'orders', 'payments', 'admin', 'reviews'],
    options: {
      products: { variants: false, categories: false },
      payments: { provider: 'mock' },
    },
  });

  try {
    assert.equal(resB.fileTree.includes('server/src/models/Category.js'), false);
    assert.equal(resB.fileTree.includes('server/src/routes/category.routes.js'), false);

    const envB = await fs.readFile(path.join(resB.dir, '.env.example'), 'utf8');
    assert.doesNotMatch(envB, /RAZORPAY_KEY_ID/);

    const productModel = await fs.readFile(
      path.join(resB.dir, 'server/src/models/Product.js'),
      'utf8'
    );
    assert.doesNotMatch(productModel, /variants:/);
    assert.match(productModel, /reviewCount:/);

    const outB = path.join(os.tmpdir(), 'test-gen-all-mock');
    await fs.remove(outB);
    await fs.copy(resB.dir, outB);
    console.log(`\n(b) Generated all modules (mock, no variants/categories) into ${outB} (${resB.fileTree.length} files):`);
    console.log(resB.fileTree.join('\n'));
  } finally {
    await fs.remove(resB.dir);
  }

  console.log('\nAll generator integration tests passed!');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
