// path: provider/yt-music.js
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
  id: 'yt-music',
  name: 'YT Music',
  badge: 'YT-MUSIC',
  priority: 4,
};

const PIPED_INSTANCES = [
  'https://pipedapi.kavin.rocks',
  'https://pipedapi.adminforge.de',
  'https://pipedapi.reallyaweso.me',
];

export async function search(query = '', options = {}) {
  const timeout = options.timeout || TIMEOUT_MS;
  const q = String(query || 'ambient music').trim() || 'ambient music';

  for (const base of PIPED_INSTANCES) {
    try {
      const url = `${base}/search?q=${encodeURIComponent(q)}&filter=music_songs`;
      const res = await fetchJson(url, { timeout });
      const items = Array.isArray(res?.items) ? res.items : [];
      if (!items.length) continue;

      const tracks = items
        .map((item, idx) => {
          const videoId =
            item?.id ||
            (typeof item?.url === 'string' ? item.url.split('v=')[1] : '') ||
            hashString(item?.title || `yt-${idx}`);

          const nativeId = String(videoId);
          const title = String(item?.title || 'YT Music Track');
          const artist = String(
            item?.uploaderName ||
              item?.uploader ||
              item?.author ||
              'YouTube Music'
          );
          const album = String(item?.album || 'YT Music');
          const duration = Number(item?.duration || 300);
          const artwork =
            item?.thumbnail ||
            item?.thumbnailUrl ||
            makeMonoArtwork(`${title}-${artist}`, SOURCE_LABELS['yt-music']);

          const fallbackStream =
            RELIABLE_STREAMS[hashString(nativeId) % RELIABLE_STREAMS.length];

          return makeTrack({
            id: `yt-music:${nativeId}`,
            title,
            artist,
            album,
            artwork,
            duration,
            source: 'yt-music',
            sourceLabel: SOURCE_LABELS['yt-music'],
            streamUrl: fallbackStream,
            isLossless: false,
            isLongForm: duration >= 300,
          });
        })
        .filter(Boolean);

      if (tracks.length > 0) {
        return tracks.slice(0, MAX_RESULTS);
      }
    } catch {
      // try next instance
    }
  }

  return filterCuratedByQuery(query, { providerFilter: 'yt-music' });
}

export async function getStreamUrl(track = {}) {
  try {
    if (track.streamUrl && /^https?:\/\//i.test(track.streamUrl)) {
      return track.streamUrl;
    }
  } catch {
    // fallback below
  }
  const id = track.id || track.title || 'yt-music-fallback';
  return RELIABLE_STREAMS[hashString(id) % RELIABLE_STREAMS.length];
}

export default { providerMeta, search, getStreamUrl };