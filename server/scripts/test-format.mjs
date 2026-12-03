import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'fs-extra';
import { formatOutputDirectory, listFileTree } from '../src/generator/format.js';

const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'test-format-unit-'));
try {
  await fs.writeFile(path.join(tmp, 'b.js'), 'const   x="hello"\n');
  await fs.ensureDir(path.join(tmp, 'sub'));
  await fs.writeFile(path.join(tmp, 'sub', 'a.json'), '{"b":1,"a":2}');

  const files = await formatOutputDirectory(tmp);
  assert.deepEqual(files, ['b.js', 'sub/a.json']);

  const formattedJs = await fs.readFile(path.join(tmp, 'b.js'), 'utf8');
  assert.equal(formattedJs, "const x = 'hello';\n");

  const tree = await listFileTree(tmp);
  assert.deepEqual(tree, ['b.js', 'sub/a.json']);
  console.log('test-format passed!');
} finally {
  await fs.remove(tmp);
}
