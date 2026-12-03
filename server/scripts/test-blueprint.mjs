import assert from 'node:assert/strict';
import { validateBlueprint, toSlug } from '../src/schemas/blueprint.schema.js';

// 1. Valid minimal blueprint with ["payments"] -> fills defaults for all resolved modules + slug
const valid = validateBlueprint({
  name: 'Urban Threads Store!',
  store: {
    currency: 'inr',
    theme: { primary: '#111827', accent: '#f59e0b' },
  },
  modules: ['payments'],
});

assert.equal(valid.store.slug, 'urban-threads-store');
assert.equal(valid.store.name, 'Urban Threads Store!');
assert.equal(valid.store.currency, 'INR');
assert.deepEqual(valid.options, {
  auth: { strategy: 'jwt' },
  products: { variants: true, categories: true },
  cart: {},
  orders: {},
  payments: { provider: 'razorpay' },
});

// 2. Custom options override defaults cleanly
const custom = validateBlueprint({
  name: 'Mock Shop',
  store: {
    currency: 'USD',
    theme: { primary: '#000', accent: '#fff' },
    logoUrl: 'https://example.com/logo.png',
  },
  modules: ['payments'],
  options: {
    products: { variants: false },
    payments: { provider: 'mock' },
  },
});
assert.deepEqual(custom.options.products, { variants: false, categories: true });
assert.deepEqual(custom.options.payments, { provider: 'mock' });

// 3. Business rule: missing "products" in resolved set must fail
assert.throws(
  () =>
    validateBlueprint({
      name: 'Auth Only',
      store: { currency: 'USD', theme: { primary: '#111111', accent: '#222222' } },
      modules: ['admin'],
    }),
  /products/i
);

// 4. Unknown option key inside a module must fail
assert.throws(
  () =>
    validateBlueprint({
      name: 'Bad Option',
      store: { currency: 'USD', theme: { primary: '#111111', accent: '#222222' } },
      modules: ['products'],
      options: { products: { extraFlag: true } },
    })
);

// 5. Wrong enum value must fail
assert.throws(
  () =>
    validateBlueprint({
      name: 'Bad Enum',
      store: { currency: 'USD', theme: { primary: '#111111', accent: '#222222' } },
      modules: ['payments'],
      options: { payments: { provider: 'stripe' } },
    })
);

// 6. Unknown module key must fail
assert.throws(
  () =>
    validateBlueprint({
      name: 'Bad Module',
      store: { currency: 'USD', theme: { primary: '#111111', accent: '#222222' } },
      modules: ['products', 'shipping'],
    })
);

assert.equal(toSlug('  My  Cool--Store 2026! '), 'my-cool-store-2026');
console.log('All blueprint schema tests passed!');
console.log('Sample validated blueprint =>', JSON.stringify(valid, null, 2));
