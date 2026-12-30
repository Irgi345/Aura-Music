// path: provider/provider-manager.js
import {
  TIMEOUT_MS,
  PROVIDER_IDS,
  RELIABLE_STREAMS,
  withTimeout,
  filterCuratedByQuery,
  hashString,
} from './provider-config.js';

import * as audius from './audius.js';
import * as archive from './internet-archive.js';
import * as soundfreely from './soundfreely.js';
import * as ytMusic from './yt-music.js';
import * as jiosaavn from './jio-saavn.js';
import * as openverse from './openverse.js';
import * as zade from './zade.js';

const PROVIDERS = {
  audius,
  archive,
  soundfreely,
  'yt-music': ytMusic,
  jiosaavn,
  openverse,
  zade,
};

const cache = new Map();
const CACHE_TTL = 60000;

function getCache(key) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.ts > CACHE_TTL) {
    cache.delete(key);
    return null;
  }
  return entry.data;
}

function setCache(key, data) {
  cache.set(key, { ts: Date.now(), data });
}

function dedupeKey(track) {
  return `${String(track?.title || '').trim().toLowerCase()}::${String(track?.artist || '').trim().toLowerCase()}`;
}

export async function searchAll(query = '', options = {}) {
  const {
    providerFilter = 'all',
    minDuration = 0,
    limit = 24,
  } = options;

  const normalizedFilter = String(providerFilter || 'all').toLowerCase();
  const effectiveMinDuration =
    normalizedFilter === 'archive-5plus'
      ? Math.max(Number(minDuration) || 0, 300)
      : Number(minDuration) || 0;

  const cacheKey = `${String(query || '').trim().toLowerCase()}|${normalizedFilter}|${effectiveMinDuration}|${limit}`;
  const cached = getCache(cacheKey);
  if (cached) return cached;

  let targetIds = [...PROVIDER_IDS];

  if (normalizedFilter === 'audius') {
    targetIds = ['audius'];
  } else if (normalizedFilter === 'archive-5plus' || normalizedFilter === 'archive') {
    targetIds = ['archive'];
  } else if (normalizedFilter === 'soundfreely') {
    targetIds = ['soundfreely'];
  } else if (PROVIDER_IDS.includes(normalizedFilter)) {
    targetIds = [normalizedFilter];
  }

  const settled = await Promise.allSettled(
    targetIds.map((id) => {
      const provider = PROVIDERS[id];
      if (!provider || typeof provider.search !== 'function') {
        return Promise.resolve([]);
      }
      return withTimeout(
        provider.search(query, { timeout: TIMEOUT_MS }),
        TIMEOUT_MS + 500
      );
    })
  );

  let combined = [];
  for (const item of settled) {
    if (item.status === 'fulfilled' && Array.isArray(item.value)) {
      combined.push(...item.value);
    }
  }

  combined = combined.filter(
    (t) => t && typeof t.duration === 'number' && t.duration >= effectiveMinDuration
  );

  const seen = new Set();
  const unique = [];
  for (const track of combined) {
    const key = dedupeKey(track);
    if (!seen.has(key)) {
      seen.add(key);
      unique.push(track);
    }
  }

  const qTrim = String(query || '').trim();

  unique.sort((a, b) => {
    if (!qTrim) {
      const aCurated = a.id?.includes(':curated-') ? 1 : 0;
      const bCurated = b.id?.includes(':curated-') ? 1 : 0;
      if (aCurated !== bCurated) return bCurated - aCurated;
    }
    const longDiff = Number(Boolean(b.isLongForm)) - Number(Boolean(a.isLongForm));
    if (longDiff !== 0) return longDiff;
    const durDiff = (a.duration || 0) - (b.duration || 0);
    if (durDiff !== 0) return durDiff;
    return String(a.title || '').localeCompare(String(b.title || ''));
  });

  if (unique.length < 3) {
    const fallbackFilter =
      normalizedFilter === 'all' ? null : normalizedFilter;
    const curated = filterCuratedByQuery(query, {
      providerFilter: fallbackFilter,
      minDuration: effectiveMinDuration,
      limit,
    });

    for (const track of curated) {
      const key = dedupeKey(track);
      if (!seen.has(key)) {
        seen.add(key);
        unique.push(track);
      }
      if (unique.length >= Math.max(3, Math.min(limit, 12))) break;
    }
  }

  const result = unique.slice(0, limit);
  setCache(cacheKey, result);
  return result;
}

export async function resolveStream(track = {}) {
  const fallbackUrl =
    RELIABLE_STREAMS[hashString(track?.id || track?.title || 'stream') % RELIABLE_STREAMS.length];

  try {
    if (!track || typeof track !== 'object') {
      return fallbackUrl;
    }

    const source = String(track.source || track.provider || '').toLowerCase();
    const provider = PROVIDERS[source];

    if (
      track.streamUrl &&
      typeof track.streamUrl === 'string' &&
      /^https?:\/\//i.test(track.streamUrl) &&
      !track.streamUrl.includes('placeholder') &&
      !track.id?.includes(':curated-') &&
      provider &&
      typeof provider.getStreamUrl === 'function'
    ) {
      try {
        const resolved = await withTimeout(
          provider.getStreamUrl(track),
          TIMEOUT_MS + 500
        );
        if (resolved && typeof resolved === 'string' && /^https?:\/\//i.test(resolved)) {
          return resolved;
        }
      } catch {
        return track.streamUrl;
      }
    }

    if (
      track.streamUrl &&
      typeof track.streamUrl === 'string' &&
      /^https?:\/\//i.test(track.streamUrl) &&
      !track.streamUrl.includes('placeholder')
    ) {
      return track.streamUrl;
    }

    if (provider && typeof provider.getStreamUrl === 'function') {
      const resolved = await withTimeout(
        provider.getStreamUrl(track),
        TIMEOUT_MS + 500
      );
      if (resolved && typeof resolved === 'string' && /^https?:\/\//i.test(resolved)) {
        return resolved;
      }
    }
  } catch {
    // fallback below
  }

  return fallbackUrl;
}

export function getProviderById(id) {
  return PROVIDERS[String(id || '').toLowerCase()] || null;
}

export { PROVIDER_IDS };

export default {
  searchAll,
  resolveStream,
  getProviderById,
  PROVIDER_IDS,
};