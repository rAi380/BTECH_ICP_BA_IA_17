import { ZipArchive } from 'archiver';
import fs from 'fs-extra';

/**
 * Streams a generated temp directory as a zip directly to the Express response
 * under `<slug>/` without buffering the whole archive in memory.
 * Uses archiver v8's native ESM ZipArchive and guarantees idempotent temp-dir
 * deletion on finish, stream error, or client abort (`close`).
 */
export function streamZipToResponse(tempDir, slug, res) {
  return new Promise((resolve, reject) => {
    let cleaned = false;
    let settled = false;

    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      fs.remove(tempDir).catch(() => {});
    };

    const fail = (err) => {
      cleanup();
      if (!settled) {
        settled = true;
        reject(err);
      }
    };

    const archive = new ZipArchive({ zlib: { level: 9 } });

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="${slug}.zip"`);

    archive.on('warning', (err) => {
      if (err.code !== 'ENOENT') fail(err);
    });
    archive.on('error', fail);
    res.on('error', fail);

    // Client aborted mid-download -> stop archiving and clean up temp dir.
    res.on('close', () => {
      if (!res.writableEnded) {
        archive.abort();
        cleanup();
        if (!settled) {
          settled = true;
          resolve({ sizeBytes: archive.pointer(), aborted: true });
        }
      }
    });

    res.on('finish', () => {
      cleanup();
      if (!settled) {
        settled = true;
        resolve({ sizeBytes: archive.pointer(), aborted: false });
      }
    });

    archive.pipe(res);
    archive.directory(tempDir, slug);
    archive.finalize().catch(fail);
  });
}
