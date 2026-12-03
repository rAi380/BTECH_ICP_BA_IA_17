import assert from 'node:assert/strict';
import { PassThrough } from 'node:stream';
import os from 'node:os';
import path from 'node:path';
import fs from 'fs-extra';
import { streamZipToResponse } from '../src/generator/zip.js';

const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'test-zip-unit-'));
await fs.writeFile(path.join(tmp, 'README.md'), '# Zip Unit Test\n');

const res = new PassThrough();
const headers = {};
const chunks = [];
res.on('data', (c) => chunks.push(c));
res.setHeader = (k, v) => {
  headers[k.toLowerCase()] = v;
};

const outcome = await streamZipToResponse(tmp, 'zip-unit-store', res);
assert.equal(outcome.aborted, false);
assert.ok(outcome.sizeBytes > 0);
assert.equal(headers['content-type'], 'application/zip');
assert.equal(headers['content-disposition'], 'attachment; filename="zip-unit-store.zip"');

const buf = Buffer.concat(chunks);
assert.equal(buf[0], 0x50);
assert.equal(buf[1], 0x4b);

await new Promise((r) => setTimeout(r, 50));
assert.equal(await fs.pathExists(tmp), false);
console.log('test-zip passed!');
