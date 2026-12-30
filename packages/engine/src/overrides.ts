import fs from 'node:fs';
import path from 'node:path';
import { KROPY_OVERRIDE_KEYS, type KropyOverridesMap } from './types.js';

/**
 * Discovers conventional `.astro` UI override files inside `overridesDir`
 * (e.g. `src/overrides/BlogIndex.astro`, `src/overrides/GalleryDetail.astro`).
 * Returns absolute POSIX-normalized paths suitable for Vite virtual module imports.
 */
export function discoverOverrides(
  rootDir: string,
  overridesDir: string = './src/overrides',
): KropyOverridesMap {
  const absOverridesDir = path.resolve(rootDir, overridesDir);
  const found: KropyOverridesMap = {};

  if (!fs.existsSync(absOverridesDir)) {
    return found;
  }

  for (const key of KROPY_OVERRIDE_KEYS) {
    const candidate = path.join(absOverridesDir, `${key}.astro`);
    if (fs.existsSync(candidate)) {
      found[key] = candidate.replace(/\\/g, '/');
    }
  }

  return found;
}
