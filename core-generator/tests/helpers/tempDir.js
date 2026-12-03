"use strict";

const fs = require("fs-extra");
const os = require("os");
const path = require("path");

const created = [];

async function makeTempDir(prefix = "cg-test-") {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), prefix));
  created.push(dir);
  return dir;
}

async function removeTempDirs() {
  await Promise.all(created.splice(0).map((d) => fs.remove(d)));
}

/** Write { "relative/path": "content" } into a directory. */
async function writeFiles(root, files) {
  for (const [rel, content] of Object.entries(files)) {
    const file = path.join(root, rel);
    await fs.ensureDir(path.dirname(file));
    await fs.writeFile(file, content);
  }
}

module.exports = { makeTempDir, removeTempDirs, writeFiles };
