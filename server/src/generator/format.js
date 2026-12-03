import path from 'node:path';
import fs from 'fs-extra';
import prettier from 'prettier';

const FORMATTABLE_EXTS = new Set(['.js', '.jsx', '.json', '.css', '.html']);

/**
 * Walks dir recursively in sorted order and returns relative POSIX paths.
 */
export async function listFileTree(rootDir, relBase = '') {
  const current = relBase ? path.join(rootDir, relBase) : rootDir;
  const entries = await fs.readdir(current, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));

  const files = [];
  for (const entry of entries) {
    const relPath = relBase ? `${relBase}/${entry.name}` : entry.name;
    if (entry.isDirectory()) {
      files.push(...(await listFileTree(rootDir, relPath)));
    } else if (entry.isFile()) {
      files.push(relPath);
    }
  }
  return files;
}

/**
 * Runs Prettier across generated JS/JSX/JSON/CSS/HTML files so output is clean and deterministic.
 */
export async function formatOutputDirectory(rootDir) {
  const files = await listFileTree(rootDir);

  for (const relPath of files) {
    const ext = path.extname(relPath).toLowerCase();
    if (!FORMATTABLE_EXTS.has(ext)) continue;

    const fullPath = path.join(rootDir, relPath);
    const raw = await fs.readFile(fullPath, 'utf8');
    const formatted = await prettier.format(raw, {
      filepath: fullPath,
      singleQuote: true,
      printWidth: 100,
    });
    await fs.writeFile(fullPath, formatted, 'utf8');
  }

  return files;
}
