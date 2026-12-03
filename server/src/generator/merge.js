import fs from 'fs-extra';
import { safeTargetPath } from './render.js';

// Known markers in base template files so unused markers are always stripped cleanly.
const KNOWN_FILE_MARKERS = {
  'server/src/index.js': ['// @imports', '// @mount-routes'],
  'server/scripts/seed.js': ['// @seed-imports', '// @seed-run'],
  'client/src/main.jsx': ['// @imports', '// @providers'],
  'client/src/App.jsx': ['// @imports', '{/* @routes */}'],
  'client/src/components/Navbar.jsx': ['{/* @nav-links */}'],
};

/**
 * Merges module injections into base files using line-based, file-scoped marker replacement.
 * Preserves marker line indentation and removes unused markers.
 */
export async function mergeInjections(rootDir, injections) {
  // Group injected lines by file -> marker in resolved module order.
  const fileMap = new Map();

  for (const [relFile, markers] of Object.entries(KNOWN_FILE_MARKERS)) {
    const markerMap = new Map();
    for (const marker of markers) {
      markerMap.set(marker, []);
    }
    fileMap.set(relFile, markerMap);
  }

  for (const injectObj of injections) {
    if (!injectObj || typeof injectObj !== 'object') continue;
    for (const [relFile, markersObj] of Object.entries(injectObj)) {
      if (!fileMap.has(relFile)) {
        fileMap.set(relFile, new Map());
      }
      const markerMap = fileMap.get(relFile);
      for (const [marker, lines] of Object.entries(markersObj || {})) {
        if (!markerMap.has(marker)) {
          markerMap.set(marker, []);
        }
        if (Array.isArray(lines)) {
          markerMap.get(marker).push(...lines);
        }
      }
    }
  }

  for (const [relFile, markerMap] of fileMap.entries()) {
    const fullPath = safeTargetPath(rootDir, relFile);
    const exists = await fs.pathExists(fullPath);

    // Check if any module explicitly targeted this file.
    const requestedMarkers = [...markerMap.entries()].filter(([, lines]) => lines.length > 0);

    if (!exists) {
      if (requestedMarkers.length > 0) {
        const [firstMarker] = requestedMarkers[0];
        throw new Error(`Merge target file "${relFile}" not found for marker "${firstMarker}".`);
      }
      continue;
    }

    const content = await fs.readFile(fullPath, 'utf8');
    const lines = content.split(/\r?\n/);
    const foundMarkers = new Set();
    const outLines = [];
    const orderedMarkers = [...markerMap.keys()].sort((a, b) => b.length - a.length);

    for (const line of lines) {
      let matchedMarker = null;
      for (const marker of orderedMarkers) {
        if (line.includes(marker)) {
          matchedMarker = marker;
          break;
        }
      }

      if (!matchedMarker) {
        outLines.push(line);
        continue;
      }

      foundMarkers.add(matchedMarker);
      const injected = markerMap.get(matchedMarker) || [];
      if (injected.length === 0) {
        // Delete unused markers instead of leaving dead comments behind.
        continue;
      }

      const indent = line.match(/^(\s*)/)?.[1] ?? '';
      for (const injLine of injected) {
        outLines.push(injLine === '' ? '' : `${indent}${injLine}`);
      }
    }

    for (const [marker] of requestedMarkers) {
      if (!foundMarkers.has(marker)) {
        throw new Error(`Marker "${marker}" not found in target file "${relFile}".`);
      }
    }

    await fs.writeFile(fullPath, outLines.join('\n'), 'utf8');
  }
}
