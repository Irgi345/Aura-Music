// js/search.js
import { getState, setState } from './state.js';
import { set } from './storage.js';
import { showToast } from './toast.js';
import {
  qs,
  qsa,
  debounce,
  escapeHTML,
  formatTime,
  getFallbackArtwork,
  hydrateImageFallbacks
} from './utils.js';
import { DEFAULT_TRACKS, CATEGORIES } from './config.js';

let searchBound = false;

const PROVIDER_FILTERS = [
  { id: 'all', label: 'Semua' },
  { id: 'audius', label: 'Audius' },
  { id: 'archive-5plus', label: 'Archive 5+ Min' },
  { id: 'soundfreely', label: 'SoundFreely' }
];

function getSeededSearchHistory() {
  const state = getState();
  if (state.searchHistory && state.searchHistory.length > 0) {
    return state.searchHistory;
  }
  return [DEFAULT_TRACKS[0], DEFAULT_TRACKS[1]];
}

function saveSearchHistory(trackOrQuery) {
  if (!trackOrQuery) return;
  const state = getState();
  let next;
  if (typeof trackOrQuery === 'string') {
    const q = trackOrQuery.trim();
    if (!q) return;
    const filtered = state.searchHistory.filter(
      (item) => (item.title || item.query || '').toLowerCase() !== q.toLowerCase()
    );
    next = [q, ...filtered].slice(0, 10);
  } else {
    const filtered = state.searchHistory.filter(
      (item) => item.id !== trackOrQuery.id
    );
    next = [trackOrQuery, ...filtered].slice(0, 10);
  }
  setState({ searchHistory: next });
  set('search-history', next);
}

function renderCategories(container) {
  if (!container) return;
  container.innerHTML = CATEGORIES.map(
    (cat) => `
    <button type="button" class="category-card" data-category-id="${escapeHTML(cat.id)}" data-query="${escapeHTML(cat.query)}">
      <div class="cat-thumb"></div>
      <div class="cat-label">${escapeHTML(cat.label)}</div>
      ${cat.badge ? `<span class="cat-badge">${escapeHTML(cat.badge)}</span>` : ''}
    </button>
  `
  ).join('');
}

export function renderRecent() {
  const viewRoot = qs('#view-root');
  if (!viewRoot) return;

  const recentWrap =
    qs('#search-recent', viewRoot) ||
    qs('.search-recent', viewRoot);
  if (!recentWrap) return;

  const items = getSeededSearchHistory();
  recentWrap.innerHTML = items
    .map((item) => {
      if (typeof item === 'string') {
        return `
          <div class="recent-item" data-query="${escapeHTML(item)}">
            <img src="${getFallbackArtwork()}" alt="" class="recent-art">
            <div class="recent-meta">
              <div class="recent-title">${escapeHTML(item)}</div>
              <div class="recent-sub">Pencarian</div>
            </div>
            <span class="recent-dur"></span>
          </div>
        `;
      }
      return `
        <div class="recent-item" data-track-id="${escapeHTML(item.id)}">
          <img src="${item.artwork || getFallbackArtwork()}" alt="${escapeHTML(item.title)}" class="recent-art" onerror="this.onerror=null;this.src=window.__AURA_FALLBACK_ART__||''">
          <div class="recent-meta">
            <div class="recent-title">${escapeHTML(item.title)}</div>
            <div class="recent-sub">${escapeHTML(item.artist)}</div>
          </div>
          <span class="recent-dur">${formatTime(item.duration)}</span>
          <button type="button" class="icon-btn recent-remove" aria-label="Hapus">&times;</button>
        </div>
      `;
    })
    .join('');

  hydrateImageFallbacks(recentWrap);

  recentWrap.onclick = async (ev) => {
    const removeBtn = ev.target.closest('.recent-remove');
    const itemEl = ev.target.closest('.recent-item');
    if (!itemEl) return;

    if (removeBtn) {
      ev.stopPropagation();
      const id = itemEl.getAttribute('data-track-id');
      const q = itemEl.getAttribute('data-query');
      const state = getState();
      const next = state.searchHistory.filter((x) =>
        id ? x.id !== id : (x.query || x) !== q
      );
      setState({ searchHistory: next });
      set('search-history', next);
      renderRecent();
      return;
    }

    const id = itemEl.getAttribute('data-track-id');
    const q = itemEl.getAttribute('data-query');
    if (id) {
      const track = DEFAULT_TRACKS.find((t) => t.id === id) || DEFAULT_TRACKS[0];
      const playerMod = await import('./player.js');
      playerMod.playTrack(track, { context: 'PENCARIAN TERAKHIR' });
    } else if (q) {
      const input = qs('#search-input');
      if (input) input.value = q;
      runSearch(q);
    }
  };
}

export function renderCategoriesUI() {
  const viewRoot = qs('#view-root');
  if (!viewRoot) return;
  const catWrap =
    qs('#search-categories', viewRoot) ||
    qs('.search-categories', viewRoot);
  if (catWrap) {
    renderCategories(catWrap);
  }
}

export async function runSearch(query) {
  const viewRoot = qs('#view-root');
  if (!viewRoot) return;

  const q = String(query || '').trim();
  const state = getState();

  const recentWrap = qs('#search-recent', viewRoot) || qs('.search-recent', viewRoot);
  const catWrap = qs('#search-categories', viewRoot) || qs('.search-categories', viewRoot);
  const resultsWrap =
    qs('#search-results', viewRoot) ||
    qs('.search-results', viewRoot);

  if (q.length < 2) {
    if (resultsWrap) {
      resultsWrap.innerHTML = '';
      resultsWrap.classList.remove('is-visible');
    }
    if (recentWrap) recentWrap.classList.remove('is-hidden');
    if (catWrap) catWrap.classList.remove('is-hidden');
    renderRecent();
    renderCategoriesUI();
    return;
  }

  if (recentWrap) recentWrap.classList.add('is-hidden');
  if (catWrap) catWrap.classList.add('is-hidden');

  if (resultsWrap) {
    resultsWrap.classList.add('is-visible');
    resultsWrap.innerHTML = `<div class="search-loading">Mencari "${escapeHTML(q)}"...</div>`;
  }

  let results = [];
  try {
    const pm = await import('../provider/provider-manager.js');
    if (pm && typeof pm.searchAll === 'function') {
      const providerFilter = state.providerFilter || 'all';
      const minDuration = providerFilter === 'archive-5plus' ? 300 : 0;
      results = await pm.searchAll(q, {
        providerFilter,
        minDuration,
        limit: 20
      });
    }
  } catch (_err) {
    results = [];
  }

  if (!Array.isArray(results) || results.length === 0) {
    // Fallback lokal berdasarkan kata kunci
    const ql = q.toLowerCase();
    results = DEFAULT_TRACKS.filter(
      (t) =>
        t.title.toLowerCase().includes(ql) ||
        t.artist.toLowerCase().includes(ql) ||
        (t.album || '').toLowerCase().includes(ql)
    );
  }

  // Terapkan filter provider di sisi klien jika perlu
  if (state.providerFilter && state.providerFilter !== 'all') {
    results = results.filter((t) => {
      if (state.providerFilter === 'archive-5plus') {
        return t.isLongForm || t.source === 'archive' || (t.duration || 0) >= 300;
      }
      return String(t.source || '').toLowerCase() === state.providerFilter;
    });
  }

  if (!resultsWrap) return;

  if (!results.length) {
    resultsWrap.innerHTML = `<div class="search-empty">Tidak ada hasil untuk "${escapeHTML(q)}"</div>`;
    return;
  }

  resultsWrap.innerHTML = results
    .map(
      (t, idx) => `
      <div class="search-result-row" data-result-index="${idx}">
        <img class="sr-art" src="${t.artwork || getFallbackArtwork()}" alt="${escapeHTML(t.title)}" onerror="this.onerror=null;this.src=window.__AURA_FALLBACK_ART__||''">
        <div class="sr-meta">
          <div class="sr-title">${escapeHTML(t.title)}</div>
          <div class="sr-artist">${escapeHTML(t.artist)}</div>
        </div>
        <span class="sr-badge">${escapeHTML(t.sourceLabel || 'AUDIUS')}</span>
        <span class="sr-dur">${formatTime(t.duration)}</span>
      </div>
    `
    )
    .join('');

  hydrateImageFallbacks(resultsWrap);

  resultsWrap.onclick = async (ev) => {
    const row = ev.target.closest('.search-result-row');
    if (!row) return;
    const idx = Number(row.getAttribute('data-result-index'));
    const track = results[idx];
    if (!track) return;
    saveSearchHistory(track);
    const playerMod = await import('./player.js');
    const qMod = await import('./queue.js');
    qMod.setQueue(results, idx, { contextLabel: 'PLAYING FROM SEARCH' });
    playerMod.playTrack(track, {
      context: 'PLAYING FROM SEARCH',
      index: idx
    });
  };
}

export function bindSearch() {
  const viewRoot = qs('#view-root');
  if (!viewRoot) return;

  const input = qs('#search-input', viewRoot);
  const resultsWrap = qs('#search-results', viewRoot);
  if (resultsWrap) {
    resultsWrap.classList.remove('is-visible');
  }

  renderRecent();
  renderCategoriesUI();

  // Sync provider pills active state
  const pills = qsa('.search-provider-pill, .pill-tab', viewRoot);
  pills.forEach((p) => {
    const val = p.getAttribute('data-provider') || p.getAttribute('data-value');
    if (val) {
      p.classList.toggle('is-active', val === (getState().providerFilter || 'all'));
    }
  });

  if (input && !input.dataset.bound) {
    input.dataset.bound = '1';
    const debouncedSearch = debounce((val) => {
      runSearch(val);
    }, 300);

    input.addEventListener('input', (ev) => {
      debouncedSearch(ev.target.value);
    });

    // Cek query param di hash (#/search?q=...)
    const checkHashQuery = () => {
      const hash = window.location.hash || '';
      const qIdx = hash.indexOf('?');
      if (qIdx >= 0) {
        const params = new URLSearchParams(hash.slice(qIdx + 1));
        const q = params.get('q');
        if (q) {
          input.value = q;
          runSearch(q);
        }
      }
    };
    checkHashQuery();
    window.addEventListener('hashchange', checkHashQuery);
  }

  // Clear button
  const clearBtn =
    qs('#search-clear', viewRoot) ||
    qs('[data-search-clear]', viewRoot);
  clearBtn?.addEventListener('click', () => {
    if (input) input.value = '';
    runSearch('');
  });

  // Hapus semua riwayat
  const clearHistoryBtn =
    qs('#btn-clear-history', viewRoot) ||
    qsa('button', viewRoot).find((b) => /hapus semua/i.test(b.textContent || ''));
  clearHistoryBtn?.addEventListener('click', () => {
    setState({ searchHistory: [] });
    set('search-history', []);
    renderRecent();
    showToast('Riwayat pencarian dihapus', { type: 'info' });
  });

  // Provider filter pills
  const handleFilterClick = (ev) => {
    const pill = ev.target.closest('[data-provider], .search-provider-pill');
    if (!pill) return;
    const val = pill.getAttribute('data-provider');
    if (!val) return;
    qsa('[data-provider], .search-provider-pill', viewRoot).forEach((p) =>
      p.classList.remove('is-active')
    );
    pill.classList.add('is-active');
    setState({ providerFilter: val });
    const curQ = input ? input.value : '';
    if (curQ.trim().length >= 2) {
      runSearch(curQ);
    }
  };
  viewRoot.addEventListener('click', handleFilterClick);

  // Kategori klik
  viewRoot.addEventListener('click', (ev) => {
    const cat = ev.target.closest('.category-card, [data-category-id]');
    if (!cat) return;
    const q = cat.getAttribute('data-query') || cat.textContent || '';
    if (input) input.value = q;
    runSearch(q);
  });

  searchBound = true;
}

export { PROVIDER_FILTERS };