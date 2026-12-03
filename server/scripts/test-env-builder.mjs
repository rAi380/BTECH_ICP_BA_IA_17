import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'fs-extra';
import { dedupeEnvKeys, buildEnvExample } from '../src/generator/envBuilder.js';

const deduped = dedupeEnvKeys([
  { key: 'PORT', example: '5000', comment: 'Server port', required: true },
  { key: 'JWT_SECRET', example: 'placeholder', comment: 'First comment', required: false },
  { key: 'JWT_SECRET', example: 'ignored', comment: 'Second comment', required: true },
]);

assert.equal(deduped.length, 2);
assert.equal(deduped[1].required, true);
assert.equal(deduped[1].example, 'placeholder');

const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'test-env-builder-'));
try {
  await buildEnvExample(tmp, deduped);
  const text = await fs.readFile(path.join(tmp, '.env.example'), 'utf8');
  assert.match(text, /# Server port \(required\)\nPORT=5000/);
  assert.match(text, /# First comment \(required\)\nJWT_SECRET=placeholder/);
  console.log('test-env-builder passed!');
} finally {
  await fs.remove(tmp);
}
