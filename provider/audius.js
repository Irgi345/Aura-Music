// path: provider/audius.js
import {
  TIMEOUT_MS,
  MAX_RESULTS,
  SOURCE_LABELS,
  RELIABLE_STREAMS,
  makeMonoArtwork,
  fetchJson,
  makeTrack,
  filterCuratedByQuery,
  hashString,
} from './provider-config.js';

export const providerMeta = {
  id: 'audius',
  name: 'Audius',
  badge: 'AUDIUS',
  priority: 1,
};

const HOSTS = [
  'https://discoveryprovider.audius.co',
  'https://api.audius.co',
];

export async function search(query = '', options = {}) {
  const timeout = options.timeout || TIMEOUT_MS;
  const q = String(query || 'ambient').trim() || 'ambient';

  for (const host of HOSTS) {
    try {
      const url = `${host}/v1/tracks/search?query=${encodeURIComponent(q)}&limit=10&app_name=AuraMusic`;
      const res = await fetchJson(url, { timeout });
      const rows = Array.isArray(res?.data) ? res.data : [];
      if (!rows.length) continue;

      const tracks = rows
        .filter((item) => item && item.is_streamable !== false)
        .map((item) => {
          const nativeId = String(item.id || item.track_id || hashString(item.title || 'track'));
          const title = String(item.title || 'Untitled Track');
          const artist = String(item.user?.name || item.user?.handle || 'Audius Artist');
          const album = String(item.genre || item.mood || 'Audius');
          const artwork =
            item.artwork?.['480x480'] ||
            item.artwork?.['150x150'] ||
            item.artwork?.['1000x1000'] ||
            makeMonoArtwork(`${title}-${artist}`, SOURCE_LABELS.audius);
          const duration = Number(item.duration || 300);
          const streamUrl = `${host}/v1/tracks/${encodeURIComponent(nativeId)}/stream?app_name=AuraMusic`;

          return makeTrack({
            id: `audius:${nativeId}`,
            title,
            artist,
            album,
            artwork,
            duration,
            source: 'audius',
            sourceLabel: SOURCE_LABELS.audius,
            streamUrl,
            isLossless: true,
            isLongForm: duration >= 300,
          });
        });

      if (tracks.length > 0) {
        return tracks.slice(0, MAX_RESULTS);
      }
    } catch {
      // try next host
    }
  }

  return filterCuratedByQuery(query, { providerFilter: 'audius' });
}

export async function getStreamUrl(track = {}) {
  try {
    if (track.streamUrl && /^https?:\/\//i.test(track.streamUrl)) {
      return track.streamUrl;
    }

    const nativeId =
      track.nativeId ||
      (typeof track.id === 'string' && track.id.includes(':')
        ? track.id.split(':').slice(1).join(':')
        : '');

    if (nativeId) {
      for (const host of HOSTS) {
        const candidate = `${host}/v1/tracks/${encodeURIComponent(nativeId)}/stream?app_name=AuraMusic`;
        if (/^https?:\/\//i.test(candidate)) {
          return candidate;
        }
      }
    }
  } catch {
    // fallback below
  }

  const id = track.id || track.title || 'audius-fallback';
  return RELIABLE_STREAMS[hashString(id) % RELIABLE_STREAMS.length];
}

export default { providerMeta, search, getStreamUrl };