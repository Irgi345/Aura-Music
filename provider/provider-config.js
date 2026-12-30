// path: provider/provider-config.js
export const TIMEOUT_MS = 4000;
export const MAX_RESULTS = 12;

export const SOURCE_LABELS = {
  audius: 'AUDIUS',
  archive: 'ARCHIVE 5+ MIN',
  soundfreely: 'SOUNDFREELY',
  'yt-music': 'YT-MUSIC',
  jiosaavn: 'JIOSAAVN',
  openverse: 'OPENVERSE',
  zade: 'ZADE',
};

export const PROVIDER_IDS = [
  'audius',
  'archive',
  'soundfreely',
  'yt-music',
  'jiosaavn',
  'openverse',
  'zade',
];

export const RELIABLE_STREAMS = [
  'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
  'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3',
  'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3',
  'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-4.mp3',
  'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-5.mp3',
  'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-6.mp3',
  'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-7.mp3',
  'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-8.mp3',
];

export function hashString(input = '') {
  const str = String(input);
  let hash = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash >>> 0);
}

export function makeMonoArtwork(seed, label = 'AURA') {
  const safeLabel = String(label || 'AURA')
    .toUpperCase()
    .replace(/[^A-Z0-9 +&-]/g, '')
    .slice(0, 18) || 'AURA';

  const pattern = hashString(seed || safeLabel) % 5;

  let motif = '';

  if (pattern === 0) {
    // (a) Arsitektur garis perspektif
    motif = `
      <g stroke="#26262A" stroke-width="6" fill="none">
        <rect x="60" y="60" width="480" height="480" />
        <line x1="300" y1="300" x2="60" y2="60" />
        <line x1="300" y1="300" x2="540" y2="60" />
        <line x1="300" y1="300" x2="60" y2="540" />
        <line x1="300" y1="300" x2="540" y2="540" />
        <line x1="300" y1="300" x2="300" y2="60" />
        <line x1="300" y1="300" x2="300" y2="540" />
        <line x1="300" y1="300" x2="60" y2="300" />
        <line x1="300" y1="300" x2="540" y2="300" />
      </g>
      <rect x="250" y="250" width="100" height="100" fill="#121416" stroke="#A1A1AA" stroke-width="4" />
    `;
  } else if (pattern === 1) {
    // (b) Ombak sinusoidal
    motif = `
      <g fill="none" stroke-linecap="round">
        <path d="M0 250 C 100 160, 200 340, 300 250 S 500 160, 600 250" stroke="#26262A" stroke-width="18" />
        <path d="M0 310 C 100 220, 200 400, 300 310 S 500 220, 600 310" stroke="#A1A1AA" stroke-width="6" opacity="0.7" />
        <path d="M0 370 C 100 280, 200 460, 300 370 S 500 280, 600 370" stroke="#121416" stroke-width="28" />
      </g>
    `;
  } else if (pattern === 2) {
    // (c) Bulan sabit + kota
    motif = `
      <circle cx="390" cy="180" r="74" fill="#A1A1AA" />
      <circle cx="420" cy="160" r="66" fill="#09090B" />
      <g fill="#121416" stroke="#26262A" stroke-width="4">
        <rect x="70" y="360" width="70" height="180" />
        <rect x="160" y="300" width="85" height="240" />
        <rect x="265" y="390" width="60" height="150" />
        <rect x="345" y="330" width="95" height="210" />
        <rect x="460" y="270" width="75" height="270" />
      </g>
      <g fill="#A1A1AA" opacity="0.65">
        <rect x="185" y="330" width="12" height="18" />
        <rect x="215" y="330" width="12" height="18" />
        <rect x="185" y="370" width="12" height="18" />
        <rect x="370" y="360" width="14" height="20" />
        <rect x="405" y="360" width="14" height="20" />
        <rect x="482" y="305" width="14" height="20" />
      </g>
    `;
  } else if (pattern === 3) {
    // (d) Piringan vinyl
    motif = `
      <circle cx="300" cy="300" r="220" fill="#121416" stroke="#26262A" stroke-width="10" />
      <circle cx="300" cy="300" r="175" fill="none" stroke="#26262A" stroke-width="4" />
      <circle cx="300" cy="300" r="130" fill="none" stroke="#26262A" stroke-width="4" />
      <circle cx="300" cy="300" r="85" fill="none" stroke="#26262A" stroke-width="4" />
      <circle cx="300" cy="300" r="48" fill="#A1A1AA" opacity="0.85" />
      <circle cx="300" cy="300" r="16" fill="#09090B" />
      <path d="M160 220 A 170 170 0 0 1 230 140" stroke="#A1A1AA" stroke-width="6" fill="none" stroke-linecap="round" opacity="0.6" />
    `;
  } else {
    // (e) Waveform bar
    const heights = [80, 160, 240, 130, 310, 190, 280, 110, 220, 150, 300, 170, 90];
    const barWidth = 24;
    const gap = 14;
    const totalWidth = heights.length * barWidth + (heights.length - 1) * gap;
    const startX = Math.round((600 - totalWidth) / 2);
    const bars = heights
      .map((h, i) => {
        const x = startX + i * (barWidth + gap);
        const y = Math.round(300 - h / 2);
        const fill = i % 3 === 0 ? '#A1A1AA' : i % 2 === 0 ? '#26262A' : '#121416';
        return `<rect x="${x}" y="${y}" width="${barWidth}" height="${h}" rx="8" fill="${fill}" />`;
      })
      .join('');
    motif = `<g>${bars}</g>`;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600">
    <rect width="600" height="600" fill="#09090B" />
    <rect x="20" y="20" width="560" height="560" rx="24" fill="#09090B" stroke="#121416" stroke-width="4" />
    ${motif}
    <rect x="36" y="534" width="236" height="30" rx="8" fill="#121416" opacity="0.92" />
    <text x="48" y="555" fill="#A1A1AA" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="18" font-weight="700" letter-spacing="1.5">${safeLabel}</text>
  </svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export async function fetchJson(url, { timeout = TIMEOUT_MS, headers = {} } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const res = await fetch(url, {
      method: 'GET',
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        ...headers,
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} for ${url}`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchText(url, { timeout = TIMEOUT_MS, headers = {} } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const res = await fetch(url, {
      method: 'GET',
      signal: controller.signal,
      headers: {
        Accept: 'text/xml, text/html, text/plain, */*',
        ...headers,
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} for ${url}`);
    }
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

export function withTimeout(promise, ms = TIMEOUT_MS) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`Operation timed out after ${ms}ms`));
    }, ms);

    Promise.resolve(promise).then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      }
    );
  });
}

function parseDurationSeconds(value, fallback = 300) {
  if (typeof value === 'number' && Number.isFinite(value)) {
    if (value > 20000) return Math.max(1, Math.round(value / 1000));
    return Math.max(0, Math.round(value));
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return fallback;
    if (trimmed.includes(':')) {
      const parts = trimmed.split(':').map((p) => Number(p));
      if (parts.every((n) => Number.isFinite(n))) {
        if (parts.length === 2) return Math.max(0, Math.round(parts[0] * 60 + parts[1]));
        if (parts.length === 3) {
          return Math.max(0, Math.round(parts[0] * 3600 + parts[1] * 60 + parts[2]));
        }
      }
    }
    const num = Number(trimmed);
    if (Number.isFinite(num)) {
      if (num > 20000) return Math.max(1, Math.round(num / 1000));
      return Math.max(0, Math.round(num));
    }
  }
  return fallback;
}

export function makeTrack(partial = {}) {
  const rawSource = String(partial.source || 'audius').toLowerCase();
  const source = rawSource === 'archive-5plus' ? 'archive' : rawSource;
  const sourceLabel =
    partial.sourceLabel ||
    SOURCE_LABELS[source] ||
    source.toUpperCase();

  const title = String(partial.title || 'Untitled Track').trim() || 'Untitled Track';
  const artist = String(partial.artist || 'Unknown Artist').trim() || 'Unknown Artist';
  const album = String(partial.album || 'Single').trim() || 'Single';

  const duration = parseDurationSeconds(partial.duration, 300);
  const isLongForm = duration >= 300;

  const nativeIdRaw =
    partial.nativeId ||
    (typeof partial.id === 'string' && partial.id.includes(':')
      ? partial.id.slice(partial.id.indexOf(':') + 1)
      : '') ||
    `${hashString(`${title}|${artist}|${album}`)}`;

  const nativeId = String(nativeIdRaw);
  const id =
    partial.id && typeof partial.id === 'string' && partial.id.includes(':')
      ? partial.id
      : `${source}:${nativeId}`;

  const artwork =
    partial.artwork && typeof partial.artwork === 'string'
      ? partial.artwork
      : makeMonoArtwork(`${title}-${artist}`, sourceLabel);

  const fallbackStream =
    RELIABLE_STREAMS[hashString(id) % RELIABLE_STREAMS.length];

  const streamUrl =
    partial.streamUrl && typeof partial.streamUrl === 'string' && partial.streamUrl.trim()
      ? partial.streamUrl.trim()
      : fallbackStream;

  const defaultLossless =
    source === 'audius' || source === 'archive' || source === 'jiosaavn';
  const isLossless =
    typeof partial.isLossless === 'boolean'
      ? partial.isLossless
      : defaultLossless;

  return {
    id,
    title,
    artist,
    album,
    artwork,
    duration,
    source,
    sourceLabel,
    streamUrl,
    isLossless,
    isLongForm,
    nativeId,
    provider: source,
  };
}

export const CURATED_FALLBACK_TRACKS = [
  makeTrack({
    id: 'audius:curated-1',
    title: 'Midnight Echoes',
    artist: 'Aura & The Architects',
    album: 'Architects of Sound Vol. 1',
    artwork: makeMonoArtwork('Midnight Echoes', 'AUDIUS'),
    duration: 342,
    source: 'audius',
    sourceLabel: 'AUDIUS',
    streamUrl: RELIABLE_STREAMS[0],
    isLossless: true,
    isLongForm: true,
  }),
  makeTrack({
    id: 'archive:curated-2',
    title: 'Nocturne Vol. 2',
    artist: 'Kiasmos Project',
    album: 'Nocturnes & Shadows',
    artwork: makeMonoArtwork('Nocturne Vol. 2', 'ARCHIVE 5+ MIN'),
    duration: 378,
    source: 'archive',
    sourceLabel: 'ARCHIVE 5+ MIN',
    streamUrl: RELIABLE_STREAMS[1],
    isLossless: true,
    isLongForm: true,
  }),
  makeTrack({
    id: 'soundfreely:curated-3',
    title: 'Velvet Horizon',
    artist: 'Sora & Nils',
    album: 'Horizon Lines',
    artwork: makeMonoArtwork('Velvet Horizon', 'SOUNDFREELY'),
    duration: 315,
    source: 'soundfreely',
    sourceLabel: 'SOUNDFREELY',
    streamUrl: RELIABLE_STREAMS[2],
    isLossless: false,
    isLongForm: true,
  }),
  makeTrack({
    id: 'audius:curated-4',
    title: 'Ocean Drifts',
    artist: 'Deep Wave Collective',
    album: 'Submerged Echoes',
    artwork: makeMonoArtwork('Ocean Drifts', 'AUDIUS'),
    duration: 424,
    source: 'audius',
    sourceLabel: 'AUDIUS',
    streamUrl: RELIABLE_STREAMS[3],
    isLossless: true,
    isLongForm: true,
  }),
  makeTrack({
    id: 'archive:curated-5',
    title: 'Luminous Night',
    artist: 'Olafur Arnalds',
    album: 'Luminous Works',
    artwork: makeMonoArtwork('Luminous Night', 'ARCHIVE 5+ MIN'),
    duration: 332,
    source: 'archive',
    sourceLabel: 'ARCHIVE 5+ MIN',
    streamUrl: RELIABLE_STREAMS[4],
    isLossless: true,
    isLongForm: true,
  }),
  makeTrack({
    id: 'audius:curated-6',
    title: 'Silent Pulse',
    artist: 'Vesper',
    album: '—',
    artwork: makeMonoArtwork('Silent Pulse', 'AUDIUS'),
    duration: 365,
    source: 'audius',
    sourceLabel: 'AUDIUS',
    streamUrl: RELIABLE_STREAMS[5],
    isLossless: true,
    isLongForm: true,
  }),
  makeTrack({
    id: 'archive:curated-7',
    title: 'Monolith',
    artist: 'Kairo',
    album: '—',
    artwork: makeMonoArtwork('Monolith', 'ARCHIVE 5+ MIN'),
    duration: 348,
    source: 'archive',
    sourceLabel: 'ARCHIVE 5+ MIN',
    streamUrl: RELIABLE_STREAMS[6],
    isLossless: true,
    isLongForm: true,
  }),
];

function adaptCuratedForProvider(providerId, query, minDuration) {
  const label = SOURCE_LABELS[providerId] || providerId.toUpperCase();
  const base = CURATED_FALLBACK_TRACKS.filter((t) => t.duration >= minDuration);
  const pool = base.length >= 2 ? base : CURATED_FALLBACK_TRACKS;

  return pool.slice(0, 2).map((t, idx) =>
    makeTrack({
      id: `${providerId}:curated-${idx + 1}`,
      title: t.title,
      artist: t.artist,
      album: t.album,
      artwork: makeMonoArtwork(`${t.title}-${providerId}`, label),
      duration: t.duration,
      source: providerId,
      sourceLabel: label,
      streamUrl: RELIABLE_STREAMS[(hashString(`${providerId}:${idx}`) + idx) % RELIABLE_STREAMS.length],
      isLossless: providerId === 'audius' || providerId === 'archive' || providerId === 'jiosaavn',
      isLongForm: t.duration >= 300,
    })
  );
}

export function filterCuratedByQuery(query = '', options = {}) {
  const {
    providerFilter = null,
    minDuration = 0,
    limit = MAX_RESULTS,
  } = options;

  const q = String(query || '').trim().toLowerCase();
  const minDur = Number(minDuration) || 0;

  let normalizedFilter = providerFilter ? String(providerFilter).toLowerCase() : null;
  if (normalizedFilter === 'archive-5plus' || normalizedFilter === 'archive') {
    normalizedFilter = 'archive';
  }

  const matchesQuery = (t) => {
    if (!q) return true;
    return (
      t.title.toLowerCase().includes(q) ||
      t.artist.toLowerCase().includes(q) ||
      t.album.toLowerCase().includes(q) ||
      t.sourceLabel.toLowerCase().includes(q)
    );
  };

  const applyFilters = (list) =>
    list.filter((t) => {
      if (t.duration < minDur) return false;
      if (normalizedFilter && normalizedFilter !== 'all') {
        return t.source === normalizedFilter;
      }
      return true;
    });

  let results = CURATED_FALLBACK_TRACKS.filter((t) => matchesQuery(t));
  results = applyFilters(results);

  if (normalizedFilter && normalizedFilter !== 'all' && results.length < 2) {
    const adapted = adaptCuratedForProvider(normalizedFilter, q, minDur);
    const seen = new Set(results.map((t) => t.id));
    for (const track of adapted) {
      if (!seen.has(track.id)) {
        results.push(track);
        seen.add(track.id);
      }
      if (results.length >= 2) break;
    }
  }

  if (results.length < 2) {
    const fallbackBase = CURATED_FALLBACK_TRACKS.filter((t) => t.duration >= minDur);
    const padPool = fallbackBase.length >= 2 ? fallbackBase : CURATED_FALLBACK_TRACKS;
    const seen = new Set(results.map((t) => t.id));
    for (const track of padPool) {
      if (!seen.has(track.id)) {
        results.push(track);
        seen.add(track.id);
      }
      if (results.length >= 2) break;
    }
  }

  return results.slice(0, limit);
}

export default {
  TIMEOUT_MS,
  MAX_RESULTS,
  SOURCE_LABELS,
  PROVIDER_IDS,
  RELIABLE_STREAMS,
  CURATED_FALLBACK_TRACKS,
  makeMonoArtwork,
  fetchJson,
  fetchText,
  withTimeout,
  makeTrack,
  filterCuratedByQuery,
  hashString,
};