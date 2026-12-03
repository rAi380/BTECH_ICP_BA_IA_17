import path from 'node:path';
import fs from 'fs-extra';

/**
 * Deduplicates env key descriptors by `key` while preserving first-seen order.
 * If any module marks a key as required, required stays true (never downgraded).
 * Only placeholder examples are written — never real credentials.
 */
export function dedupeEnvKeys(envKeys = []) {
  const byKey = new Map();

  for (const item of envKeys) {
    if (!item?.key) continue;
    const existing = byKey.get(item.key);
    if (!existing) {
      byKey.set(item.key, {
        key: item.key,
        example: item.example ?? '',
        comment: item.comment ?? item.key,
        required: Boolean(item.required),
      });
    } else {
      byKey.set(item.key, {
        key: item.key,
        example: existing.example || item.example || '',
        comment: existing.comment || item.comment || item.key,
        required: existing.required || Boolean(item.required),
      });
    }
  }

  return [...byKey.values()];
}

/**
 * Writes `<rootDir>/.env.example` containing placeholder values only (never real secrets).
 */
export async function buildEnvExample(rootDir, envKeys = []) {
  const deduped = dedupeEnvKeys(envKeys);

  const blocks = deduped.map((entry) => {
    const flag = entry.required ? 'required' : 'optional';
    return `# ${entry.comment} (${flag})\n${entry.key}=${entry.example}`;
  });

  const content = blocks.length > 0 ? `${blocks.join('\n\n')}\n` : '# No environment keys configured\n';
  await fs.writeFile(path.join(rootDir, '.env.example'), content, 'utf8');
  return deduped;
}
