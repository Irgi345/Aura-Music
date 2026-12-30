// js/config.js
import {
  CURATED_FALLBACK_TRACKS,
  RELIABLE_STREAMS,
  SOURCE_LABELS,
  makeMonoArtwork
} from '../provider/provider-config.js';

export const APP_NAME = 'Aura Music';
export const STORAGE_PREFIX = 'aura:';
export const APP_VERSION = '1.0.0';

const CANONICAL_DEFS = [
  {
    id: 'midnight-echoes',
    title: 'Midnight Echoes',
    artist: 'Aura & The Architects',
    album: 'Architects of Sound Vol. 1',
    duration: 342,
    source: 'audius',
    sourceLabel: 'AUDIUS',
    isLossless: true,
    isLongForm: true
  },
  {
    id: 'nocturne-vol-2',
    title: 'Nocturne Vol. 2',
    artist: 'Kiasmos Project',
    album: 'Nocturnes & Shadows',
    duration: 378,
    source: 'archive',
    sourceLabel: 'ARCHIVE 5+ MIN',
    isLossless: true,
    isLongForm: true
  },
  {
    id: 'velvet-horizon',
    title: 'Velvet Horizon',
    artist: 'Sora & Nils',
    album: 'Horizon Lines',
    duration: 315,
    source: 'soundfreely',
    sourceLabel: 'SOUNDFREELY',
    isLossless: false,
    isLongForm: true
  },
  {
    id: 'ocean-drifts',
    title: 'Ocean Drifts',
    artist: 'Deep Wave Collective',
    album: 'Submerged Echoes',
    duration: 424,
    source: 'audius',
    sourceLabel: 'AUDIUS',
    isLossless: true,
    isLongForm: true
  },
  {
    id: 'luminous-night',
    title: 'Luminous Night',
    artist: 'Olafur Arnalds',
    album: 'Luminous Works',
    duration: 332,
    source: 'archive',
    sourceLabel: 'ARCHIVE 5+ MIN',
    isLossless: true,
    isLongForm: true
  },
  {
    id: 'silent-pulse',
    title: 'Silent Pulse',
    artist: 'Vesper',
    album: 'Pulse Architecture',
    duration: 365,
    source: 'soundfreely',
    sourceLabel: 'SOUNDFREELY',
    isLossless: false,
    isLongForm: true
  },
  {
    id: 'monolith',
    title: 'Monolith',
    artist: 'Kairo',
    album: 'Deep Structures',
    duration: 348,
    source: 'audius',
    sourceLabel: 'AUDIUS',
    isLossless: true,
    isLongForm: true
  }
];

function getFallbackStream(index) {
  if (Array.isArray(RELIABLE_STREAMS) && RELIABLE_STREAMS.length > 0) {
    return RELIABLE_STREAMS[index % RELIABLE_STREAMS.length];
  }
  if (typeof RELIABLE_STREAMS === 'object' && RELIABLE_STREAMS !== null) {
    const vals = Object.values(RELIABLE_STREAMS);
    if (vals.length > 0) return vals[index % vals.length];
  }
  return '';
}

function normalizeTracks() {
  const curated = Array.isArray(CURATED_FALLBACK_TRACKS)
    ? CURATED_FALLBACK_TRACKS
    : [];

  return CANONICAL_DEFS.map((def, idx) => {
    const match =
      curated.find(
        (t) =>
          t &&
          ((t.id && t.id === def.id) ||
            (t.title && t.title.toLowerCase() === def.title.toLowerCase()))
      ) || curated[idx] || {};

    const streamUrl =
      match.streamUrl ||
      match.url ||
      getFallbackStream(idx) ||
      '';

    const artwork =
      match.artwork ||
      match.cover ||
      makeMonoArtwork
        ? match.artwork || match.cover || makeMonoArtwork(def.title, def.title.slice(0, 2).toUpperCase())
        : '';

    const sourceLabel =
      def.sourceLabel ||
      (SOURCE_LABELS && (SOURCE_LABELS[def.source] || SOURCE_LABELS.default)) ||
      String(def.source || 'AUDIUS').toUpperCase();

    return {
      id: def.id,
      title: def.title,
      artist: def.artist,
      album: def.album,
      artwork,
      duration: def.duration,
      source: def.source,
      sourceLabel,
      streamUrl,
      isLossless: Boolean(def.isLossless),
      isLongForm: Boolean(def.isLongForm)
    };
  });
}

export const DEFAULT_TRACKS = normalizeTracks();

export const LYRICS_DB = {
  'Midnight Echoes': `[00:00] Through the quiet city streets
[00:12] Midnight echoes in the dark
[00:24] Every shadow fades away
[00:36] When spot, what we your serve it
[00:48] Subtle translucent gray efforts backed
[01:00] Beautifully dimmed, subtle translucent gray
[01:12] You're warning this, simply trajent
[01:24] Midnight Echoes hold, subtle focus glow
[01:36] For has to softly warm tracked
[01:48] Adding loves and proine
[02:00] True pign the code murts out again
[02:12] Her betherp you can emezalie`,
  'Nocturne Vol. 2': `[00:00] Velvet nightfall over silent streets
[00:14] Cold reflections in the glass
[00:28] Distant sirens hum in minor keys
[00:42] Shadows linger as the hours pass
[00:56] Nocturne whispers in the architecture
[01:10] Concrete dreams and quiet light
[01:24] Every corridor becomes a mirror
[01:38] Guiding through the velvet night
[01:52] Hold the stillness, let the pulse decay
[02:08] Nocturne Vol. 2 drifts away`,
  'Velvet Horizon': `[00:00] Dunes of amber catch the fading sun
[00:15] Distant ridges painted rose and gold
[00:30] Quiet winds across the desert run
[00:45] Stories that the ancient sands have told
[01:00] Velvet horizon, soft against the sky
[01:16] Breathing slow beneath the evening glow
[01:32] Let the world outside begin to die
[01:48] Into the calm we let our spirits go
[02:04] Horizon lines dissolve into the dark
[02:20] Leaving only warmth and quiet spark`,
  'Ocean Drifts': `[00:00] Tidal rhythms washing on the shore
[00:16] Silver foam beneath the morning haze
[00:32] Every wave returns an echo more
[00:48] Lost inside the ocean's gentle maze
[01:04] Ocean drifts across the deep blue floor
[01:20] Weightless currents carrying the sound
[01:36] Open water asking nothing more
[01:52] Than to drift until the calm is found
[02:08] Submerged echoes rising from below
[02:24] Let the tide of silence overflow`
};

export const CATEGORIES = [
  {
    id: 'ambient-fokus',
    label: 'Ambient & Fokus',
    badge: '5+ min',
    query: 'ambient focus'
  },
  {
    id: 'long-form',
    label: 'Long-Form 5+ Min',
    badge: '5+ min',
    query: 'long form ambient'
  },
  {
    id: 'electronic-minimal',
    label: 'Electronic Minimal',
    badge: null,
    query: 'minimal electronic'
  },
  {
    id: 'instrumental',
    label: 'Instrumental',
    badge: null,
    query: 'instrumental'
  },
  {
    id: 'baru-dirilis',
    label: 'Baru Dirilis',
    badge: null,
    query: 'new releases'
  },
  {
    id: 'koleksi-klasik',
    label: 'Koleksi Klasik',
    badge: null,
    query: 'classic ambient'
  },
  {
    id: 'deep-listening',
    label: 'Deep Listening',
    badge: null,
    query: 'deep listening'
  },
  {
    id: 'lofi-architecture',
    label: 'Lo-Fi Architecture',
    badge: null,
    query: 'lofi architecture'
  }
];

export const DEFAULT_SETTINGS = {
  provider: 'all',
  quality: '320kbps',
  prioritize5Min: false,
  autoplay: true,
  crossfade: 4,
  syncedLyrics: true
};

export const DEFAULT_PROFILE = {
  name: 'Aura',
  bio: 'Exploring long-form ambient, minimal electronics, and deep focus soundscapes.'
};

export const CANONICAL_STATS = {
  likes: 24,
  playlists: 6,
  minutes: 1420,
  totalLikedDuration: 8335, // 02:18:45
  cacheMB: '18.4 MB'
};

export const CANONICAL_PLAYLISTS = [
  {
    id: 'pl-favorit-sepanjang-masa',
    name: 'Favorit Sepanjang Masa',
    tracks: DEFAULT_TRACKS.slice(0, 5).map((t) => t.id),
    isPublic: true,
    createdAt: 1700000000000
  },
  {
    id: 'pl-fokus-ambient-5-plus',
    name: 'Fokus & Ambient 5+ Min',
    tracks: DEFAULT_TRACKS.slice(1, 6).map((t) => t.id),
    isPublic: true,
    createdAt: 1700000100000
  },
  {
    id: 'pl-late-night-architecture',
    name: 'Late Night Architecture',
    tracks: DEFAULT_TRACKS.slice(0, 4).map((t) => t.id),
    isPublic: true,
    createdAt: 1700000200000
  },
  {
    id: 'pl-fokus-mendalam',
    name: 'Fokus Mendalam',
    tracks: [DEFAULT_TRACKS[1], DEFAULT_TRACKS[3], DEFAULT_TRACKS[4]],
    isPublic: false,
    createdAt: 1700000300000
  },
  {
    id: 'pl-nocturne-sessions',
    name: 'Nocturne Sessions',
    tracks: [DEFAULT_TRACKS[0], DEFAULT_TRACKS[1], DEFAULT_TRACKS[2]],
    isPublic: false,
    createdAt: 1700000400000
  },
  {
    id: 'pl-deep-drift',
    name: 'Deep Drift Collection',
    tracks: [DEFAULT_TRACKS[3], DEFAULT_TRACKS[6]],
    isPublic: true,
    createdAt: 1700000500000
  }
];

export const ROUTES = ['home', 'search', 'koleksi', 'profile', 'setting'];

export const ROUTE_TITLES = {
  home: 'Selamat Malam',
  search: 'Cari',
  koleksi: 'Koleksi Kamu',
  profile: 'Profile',
  setting: 'Pengaturan'
};