// path: provider/jio-saavn.js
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
  id: 'jiosaavn',
  name: 'JioSaavn',
  badge: 'JIOSAAVN',
  priority: 5,
};

export async function search(query = '', options = {}) {
  const timeout = options.timeout || TIMEOUT_MS;
  const q = String(query || 'ambient').trim() || 'ambient';

  try {
    const url = `https://saavn.dev/api/search/songs?query=${encodeURIComponent(q)}&limit=10`;
    const res = await fetchJson(url, { timeout });
    const results = Array.isArray(res?.data?.results) ? res.data.results : [];
    if (!results.length) {
      return filterCuratedByQuery(query, { providerFilter: 'jiosaavn' });
    }

    const tracks = results
      .map((item, idx) => {
        const nativeId = String(item?.id || hashString(item?.name || `saavn-${idx}`));
        const title = String(item?.name || 'JioSaavn Track');
        const artist = Array.isArray(item?.artists?.primary)
          ? item.artists.primary.map((a) => a?.name).filter(Boolean).join(', ') ||
            'Unknown Artist'
          : 'Unknown Artist';
        const album = String(item?.album?.name || 'JioSaavn');
        const duration = Number(item?.duration || 300);

        const imageList = Array.isArray(item?.image) ? item.image : [];
        const artwork =
          imageList[2]?.url ||
          imageList[1]?.url ||
          imageList[0]?.url ||
          makeMonoArtwork(`${title}-${artist}`, SOURCE_LABELS.jiosaavn);

        const downloads = Array.isArray(item?.downloadUrl) ? item.downloadUrl : [];
        const streamUrl =
          downloads[2]?.url ||
          downloads[3]?.url ||
          downloads[1]?.url ||
          downloads[0]?.url ||
          RELIABLE_STREAMS[hashString(nativeId) % RELIABLE_STREAMS.length];

        return makeTrack({
          id: `jiosaavn:${nativeId}`,
          title,
          artist,
          album,
          artwork,
          duration,
          source: 'jiosaavn',
          sourceLabel: SOURCE_LABELS.jiosaavn,
          streamUrl,
          isLossless: true,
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

  return filterCuratedByQuery(query, { providerFilter: 'jiosaavn' });
}

export async function getStreamUrl(track = {}) {
  try {
    if (track.streamUrl && /^https?:\/\//i.test(track.streamUrl)) {
      return track.streamUrl;
    }
  } catch {
    // fallback below
  }
  const id = track.id || track.title || 'jiosaavn-fallback';
  return RELIABLE_STREAMS[hashString(id) % RELIABLE_STREAMS.length];
}

export default { providerMeta, search, getStreamUrl };