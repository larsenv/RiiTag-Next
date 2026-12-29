import fs from 'node:fs';
import path from 'node:path';
import { DATA } from '@/lib/constants/filePaths';

let cache = null;

function parseRegions(xml) {
  const regions = new Map();
  let gameId = null;

  for (const [, id, region] of xml.matchAll(
    /<id>([^<]*)<\/id>|<region>([^<]*)<\/region>/g
  )) {
    if (id !== undefined) {
      gameId = id;
    } else if (gameId !== null) {
      regions.set(
        gameId,
        region.split(',').map((entry) => entry.trim())
      );
      gameId = null;
    }
  }

  return regions;
}

async function loadRegions(filepath) {
  return parseRegions(await fs.promises.readFile(filepath, 'utf8'));
}

/**
 * Returns the regions of a Switch game, e.g. ['USA', 'EUR'], or null.
 *
 * The database is almost 20 MB big and parsing it blocks the whole server.
 * That's why only the regions are read, and only once until the file changes.
 */
export async function getSwitchGameRegions(gameId) {
  const filepath = path.resolve(DATA.IDS, 'switchtdb.xml');
  const { mtimeMs } = await fs.promises.stat(filepath);

  if (cache?.mtimeMs !== mtimeMs) {
    const loading = loadRegions(filepath);
    cache = { mtimeMs, regions: loading };
    loading.catch(() => {
      cache = null; // try again next time
    });
  }

  const regions = await cache.regions;
  return regions.get(gameId) ?? null;
}
