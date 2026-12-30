// path: provider/internet-archive.js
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
  id: 'archive',
  name: 'Internet Archive',
  badge: 'ARCHIVE 5+ MIN',
  priority: 2,
};

function parseArchiveLength(value) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Math.max(0, Math.round(value));
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return 300;
    if (trimmed.includes(':')) {
      const parts = trimmed.split(':').map((n) => Number(n));
      if (parts.every((n) => Number.isFinite(n))) {
        if (parts.length === 2) return Math.max(0, Math.round(parts[0] * 60 + parts[1]));
        if (parts.length === 3) {
          return Math.max(0, Math.round(parts[0] * 3600 + parts[1] * 60 + parts[2]));
        }
      }
    }
    const num = Number(trimmed);
    if (Number.isFinite(num)) return Math.max(0, Math.round(num));
  }
  return 300;
}

function pickAudioFile(files = []) {
  const audioFiles = files.filter((f) => {
    const name = String(f?.name || '');
    return /\.(mp3|ogg|m4a|flac)$/i.test(name);
  });
  if (!audioFiles.length) return null;

  const score = (f) => {
    const name = String(f?.name || '').toLowerCase();
    const format = String(f?.format || '').toLowerCase();
    let s = 0;
    if (name.endsWith('.mp3') || format.includes('mp3')) s += 100;
    if (format.includes('vbr')) s += 30;
    if (name.endsWith('.ogg') || format.includes('ogg')) s += 40;
    if (name.endsWith('.flac') || format.includes('flac')) s += 20;
    return s;
  };

  audioFiles.sort((a, b) => score(b) - score(a));
  return audioFiles[0];
}

function encodeArchivePath(filename = '') {
  return String(filename)
    .split('/')
    .filter(Boolean)
    .map((seg) => encodeURIComponent(seg))
    .join('/');
}

export async function search(query = '', options = {}) {
  const timeout = options.timeout || TIMEOUT_MS;
  const q = String(query || 'ambient').trim() || 'ambient';

  try {
    const searchUrl =
      `https://archive.org/advancedsearch.php?q=${encodeURIComponent(`mediatype:audio AND (${q})`)}` +
      `&fl[]=identifier&fl[]=title&fl[]=creator&fl[]=year&rows=10&page=1&output=json`;

    const data = await fetchJson(searchUrl, { timeout });
    const docs = Array.isArray(data?.response?.docs) ? data.response.docs : [];
    if (!docs.length) {
      return filterCuratedByQuery(query, { providerFilter: 'archive-5plus' });
    }

    const metaTimeout = Math.max(1200, Math.min(2000, timeout));
    const enriched = await Promise.all(
      docs.map(async (doc) => {
        const identifier = String(doc?.identifier || '').trim();
        if (!identifier) return null;

        let meta = null;
        try {
          meta = await fetchJson(
            `https://archive.org/metadata/${encodeURIComponent(identifier)}`,
            { timeout: metaTimeout }
          );
        } catch {
          meta = null;
        }

        const files = Array.isArray(meta?.files) ? meta.files : [];
        const bestFile = pickAudioFile(files);

        const duration = parseArchiveLength(
          bestFile?.length ?? meta?.metadata?.length ?? 300
        );

        const title = String(doc.title || meta?.metadata?.title || 'Archive Recording');
        const artist = String(
          doc.creator ||
            meta?.metadata?.creator ||
            meta?.metadata?.artist ||
            'Internet Archive'
        );
        const album = String(
          meta?.metadata?.album ||
            meta?.metadata?.collection ||
            'Archive Audio'
        );

        const filename = bestFile?.name ? encodeArchivePath(bestFile.name) : '';
        const streamUrl = filename
          ? `https://archive.org/download/${encodeURIComponent(identifier)}/${filename}`
          : RELIABLE_STREAMS[hashString(identifier) % RELIABLE_STREAMS.length];

        const artwork = `https://archive.org/services/img/${encodeURIComponent(identifier)}`;

        return makeTrack({
          id: `archive:${identifier}`,
          title,
          artist,
          album,
          artwork: artwork || makeMonoArtwork(title, SOURCE_LABELS.archive),
          duration,
          source: 'archive',
          sourceLabel: SOURCE_LABELS.archive,
          streamUrl,
          isLossless: true,
          isLongForm: duration >= 300,
        });
      })
    );

    const tracks = enriched.filter(Boolean);
    if (tracks.length > 0) {
      return tracks.slice(0, MAX_RESULTS);
    }
  } catch {
    // fall through to curated
  }

  return filterCuratedByQuery(query, { providerFilter: 'archive-5plus' });
}

export async function getStreamUrl(track = {}) {
  try {
    if (track.streamUrl && /^https?:\/\//i.test(track.streamUrl)) {
      return track.streamUrl;
    }

    const identifier =
      track.identifier ||
      track.nativeId ||
      (typeof track.id === 'string' && track.id.includes(':')
        ? track.id.slice(track.id.indexOf(':') + 1)
        : '');

    if (identifier) {
      const meta = await fetchJson(
        `https://archive.org/metadata/${encodeURIComponent(identifier)}`,
        { timeout: Math.min(2500, TIMEOUT_MS) }
      );
      const files = Array.isArray(meta?.files) ? meta.files : [];
      const bestFile = pickAudioFile(files);
      if (bestFile?.name) {
        return `https://archive.org/download/${encodeURIComponent(identifier)}/${encodeArchivePath(bestFile.name)}`;
      }
    }
  } catch {
    // fallback below
  }

  const id = track.id || track.title || 'archive-fallback';
  return RELIABLE_STREAMS[hashString(id) % RELIABLE_STREAMS.length];
}

export default { providerMeta, search, getStreamUrl };