import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'fs-extra';
import { mergeInjections } from '../src/generator/merge.js';

const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'test-merge-unit-'));
try {
  const targetRel = 'server/src/index.js';
  const targetPath = path.join(tmp, targetRel);
  await fs.ensureDir(path.dirname(targetPath));
  await fs.writeFile(
    targetPath,
    [
      "import express from 'express';",
      '// @imports',
      'function setup() {',
      '  // @mount-routes',
      '}',
    ].join('\n')
  );

  await mergeInjections(tmp, [
    {
      [targetRel]: {
        '// @imports': ["import a from './a.js';", "import b from './b.js';"],
      },
    },
  ]);

  const out = await fs.readFile(targetPath, 'utf8');
  assert.match(out, /import a from '\.\/a\.js';\nimport b from '\.\/b\.js';/);
  assert.doesNotMatch(out, /@mount-routes/);

  await assert.rejects(
    () => mergeInjections(tmp, [{ 'no/such/file.js': { '// @imports': ['x'] } }]),
    /no\/such\/file\.js/
  );
  console.log('test-merge passed!');
} finally {
  await fs.remove(tmp);
}
