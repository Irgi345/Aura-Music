// path: provider/zade.js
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
  id: 'zade',
  name: 'Zade',
  badge: 'ZADE',
  priority: 7,
};

export async function search(query = '', options = {}) {
  const timeout = options.timeout || TIMEOUT_MS;
  const q = String(query || 'ambient').trim() || 'ambient';

  try {
    const url = `https://api.zade.example/search?q=${encodeURIComponent(q)}`;
    const res = await fetchJson(url, { timeout });

    const rawList =
      (Array.isArray(res?.items) && res.items) ||
      (Array.isArray(res?.data?.results) && res.data.results) ||
      (Array.isArray(res?.response?.tracks) && res.response.tracks) ||
      (Array.isArray(res?.results) && res.results) ||
      [];

    if (rawList.length > 0) {
      const tracks = rawList
        .map((item, idx) => {
          const title = String(item?.title || item?.name || 'Zade Track');
          const artist = String(item?.artist || item?.creator || item?.uploader || 'Zade');
          const album = String(item?.album || 'Zade');
          const nativeId = String(item?.id || hashString(`${title}-${artist}-${idx}`));

          const rawDuration = Number(item?.duration);
          const duration = Number.isFinite(rawDuration) && rawDuration > 0
            ? Math.max(1, Math.round(rawDuration > 20000 ? rawDuration / 1000 : rawDuration))
            : 300;

          const artwork =
            item?.artwork ||
            item?.thumbnail ||
            makeMonoArtwork(`${title}-${artist}`, SOURCE_LABELS.zade);

          const streamUrl =
            item?.streamUrl ||
            item?.audio_url ||
            item?.url ||
            RELIABLE_STREAMS[hashString(nativeId) % RELIABLE_STREAMS.length];

          return makeTrack({
            id: `zade:${nativeId}`,
            title,
            artist,
            album,
            artwork,
            duration,
            source: 'zade',
            sourceLabel: SOURCE_LABELS.zade,
            streamUrl,
            isLossless: false,
            isLongForm: duration >= 300,
          });
        })
        .filter(Boolean);

      if (tracks.length > 0) {
        return tracks.slice(0, MAX_RESULTS);
      }
    }
  } catch {
    // fallback below
  }

  return filterCuratedByQuery(query, { providerFilter: 'zade' });
}

export async function getStreamUrl(track = {}) {
  try {
    if (track.streamUrl && /^https?:\/\//i.test(track.streamUrl)) {
      return track.streamUrl;
    }
  } catch {
    // fallback below
  }
  const id = track.id || track.title || 'zade-fallback';
  return RELIABLE_STREAMS[hashString(id) % RELIABLE_STREAMS.length];
}

export default { providerMeta, search, getStreamUrl };