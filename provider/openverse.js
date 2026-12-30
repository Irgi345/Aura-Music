// path: provider/openverse.js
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
  id: 'openverse',
  name: 'Openverse',
  badge: 'OPENVERSE',
  priority: 6,
};

export async function search(query = '', options = {}) {
  const timeout = options.timeout || TIMEOUT_MS;
  const q = String(query || 'ambient').trim() || 'ambient';

  try {
    const url = `https://api.openverse.org/v1/audio/?q=${encodeURIComponent(q)}&page_size=10`;
    const res = await fetchJson(url, { timeout });
    const results = Array.isArray(res?.results) ? res.results : [];
    if (!results.length) {
      return filterCuratedByQuery(query, { providerFilter: 'openverse' });
    }

    const tracks = results
      .map((item, idx) => {
        const nativeId = String(item?.id || hashString(item?.title || `openverse-${idx}`));
        const title = String(item?.title || 'Openverse Audio');
        const artist = String(item?.creator || item?.artist || 'Openverse');
        const album = String(item?.album || item?.source || 'Openverse');

        const rawDuration = Number(item?.duration);
        const duration = Number.isFinite(rawDuration) && rawDuration > 0
          ? Math.max(1, Math.round(rawDuration > 20000 ? rawDuration / 1000 : rawDuration))
          : 300;

        const artwork =
          item?.thumbnail ||
          item?.artwork ||
          makeMonoArtwork(`${title}-${artist}`, SOURCE_LABELS.openverse);

        const streamUrl =
          item?.url ||
          item?.audio_url ||
          RELIABLE_STREAMS[hashString(nativeId) % RELIABLE_STREAMS.length];

        return makeTrack({
          id: `openverse:${nativeId}`,
          title,
          artist,
          album,
          artwork,
          duration,
          source: 'openverse',
          sourceLabel: SOURCE_LABELS.openverse,
          streamUrl,
          isLossless: false,
          isLongForm: duration >= 300,
        });
      })
      .filter(Boolean);

    if (tracks.length > 0) {
      return tracks.slice(0, MAX_RESULTS);
    }
  } catch {
    // fallback below
  }

  return filterCuratedByQuery(query, { providerFilter: 'openverse' });
}

export async function getStreamUrl(track = {}) {
  try {
    if (track.streamUrl && /^https?:\/\//i.test(track.streamUrl)) {
      return track.streamUrl;
    }
  } catch {
    // fallback below
  }
  const id = track.id || track.title || 'openverse-fallback';
  return RELIABLE_STREAMS[hashString(id) % RELIABLE_STREAMS.length];
}

export default { providerMeta, search, getStreamUrl };