// path: provider/soundfreely.js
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
  id: 'soundfreely',
  name: 'SoundFreely',
  badge: 'SOUNDFREELY',
  priority: 3,
};

function parseDuration(val) {
  if (typeof val === 'number' && Number.isFinite(val)) {
    return val > 20000 ? Math.round(val / 1000) : Math.round(val);
  }
  if (typeof val === 'string') {
    const t = val.trim();
    if (t.includes(':')) {
      const p = t.split(':').map(Number);
      if (p.every(Number.isFinite)) {
        if (p.length === 2) return Math.round(p[0] * 60 + p[1]);
        if (p.length === 3) return Math.round(p[0] * 3600 + p[1] * 60 + p[2]);
      }
    }
    const n = Number(t);
    if (Number.isFinite(n)) return n > 20000 ? Math.round(n / 1000) : Math.round(n);
  }
  return 300;
}

export async function search(query = '', options = {}) {
  const timeout = options.timeout || TIMEOUT_MS;
  const q = String(query || 'ambient').trim() || 'ambient';

  try {
    const url = `https://freemusicarchive.org/api/get/tracks.json?limit=10&q=${encodeURIComponent(q)}`;
    const data = await fetchJson(url, { timeout });

    const raw =
      (Array.isArray(data?.results) && data.results) ||
      (Array.isArray(data?.tracks) && data.tracks) ||
      (Array.isArray(data?.dataset) && data.dataset) ||
      (Array.isArray(data?.data?.results) && data.data.results) ||
      [];

    const tracks = raw
      .map((item, idx) => {
        const title = String(item?.title || item?.track_title || 'SoundFreely Track');
        const artist = String(
          item?.artist_name ||
            item?.artist?.artist_name ||
            item?.artist ||
            'Free Music Archive'
        );
        const album = String(item?.album_title || item?.album || 'SoundFreely');
        const duration = parseDuration(
          item?.track_duration || item?.duration || item?.length || 300
        );
        if (duration < 300) return null;

        const fileUrl =
          item?.file_url ||
          item?.track_file_url ||
          item?.audio_url ||
          item?.url ||
          RELIABLE_STREAMS[(idx + hashString(title)) % RELIABLE_STREAMS.length];

        const artwork =
          item?.artwork_url ||
          item?.image_url ||
          makeMonoArtwork(`${title}-${artist}`, SOURCE_LABELS.soundfreely);

        const nativeId = String(item?.id || item?.track_id || hashString(`${title}-${artist}`));

        return makeTrack({
          id: `soundfreely:${nativeId}`,
          title,
          artist,
          album,
          artwork,
          duration,
          source: 'soundfreely',
          sourceLabel: SOURCE_LABELS.soundfreely,
          streamUrl: fileUrl,
          isLossless: false,
          isLongForm: true,
        });
      })
      .filter(Boolean);

    if (tracks.length > 0) {
      return tracks.slice(0, MAX_RESULTS);
    }
  } catch {
    // gracefully fallback to curated
  }

  return filterCuratedByQuery(query, {
    providerFilter: 'soundfreely',
    minDuration: 300,
  });
}

export async function getStreamUrl(track = {}) {
  try {
    if (track.streamUrl && /^https?:\/\//i.test(track.streamUrl)) {
      return track.streamUrl;
    }
  } catch {
    // fallback below
  }
  const id = track.id || track.title || 'soundfreely-fallback';
  return RELIABLE_STREAMS[hashString(id) % RELIABLE_STREAMS.length];
}

export default { providerMeta, search, getStreamUrl };