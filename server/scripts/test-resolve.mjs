import assert from 'node:assert/strict';
import { MODULES } from '../src/catalogue/modules.js';
import { resolve, validateCatalogue } from '../src/generator/resolve.js';

// 1. Validate the production catalogue has no cycles or missing dependencies.
assert.equal(validateCatalogue(MODULES), true);

// 2. Prompt example: ["payments"] -> ["auth", "products", "cart", "orders", "payments"]
const payResult = resolve(['payments'], MODULES);
assert.deepEqual(payResult.resolved, ['auth', 'products', 'cart', 'orders', 'payments']);
assert.deepEqual(payResult.autoAdded, [
  { module: 'auth', requiredBy: ['cart', 'orders'] },
  { module: 'products', requiredBy: ['cart', 'orders'] },
  { module: 'cart', requiredBy: ['orders'] },
  { module: 'orders', requiredBy: ['payments'] },
]);

// 3. Deterministic order regardless of input order or duplicates.
const orderA = resolve(['reviews', 'admin', 'cart'], MODULES);
const orderB = resolve(['cart', 'reviews', 'admin', 'cart'], MODULES);
assert.deepEqual(orderA, orderB);
assert.deepEqual(orderA.resolved, ['auth', 'admin', 'products', 'cart', 'reviews']);
assert.deepEqual(orderA.autoAdded, [
  { module: 'auth', requiredBy: ['admin', 'cart', 'reviews'] },
  { module: 'products', requiredBy: ['cart', 'reviews'] },
]);

// 4. Unknown key throws a clear error.
assert.throws(() => resolve(['nonexistent'], MODULES), /Unknown module key: "nonexistent"/);

// 5. Cycle detection throws a clear error naming the cycle.
const cyclicCatalogue = [
  { key: 'a', dependsOn: ['b'] },
  { key: 'b', dependsOn: ['c'] },
  { key: 'c', dependsOn: ['a'] },
];
assert.throws(() => validateCatalogue(cyclicCatalogue), /Dependency cycle detected: a -> b -> c -> a/);
assert.throws(() => resolve(['a'], cyclicCatalogue), /Dependency cycle detected: a -> b -> c -> a/);

console.log('All resolve tests passed!');
console.log('["payments"] resolved =>', payResult);
