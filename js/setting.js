// js/setting.js (kompatibel dengan import ./setting.js maupun ./settings.js)
import { getState, setState } from './state.js';
import { get, set, clearAll, getStorageBytes } from './storage.js';
import { showToast } from './toast.js';
import { qs, qsa } from './utils.js';
import { CANONICAL_STATS, DEFAULT_SETTINGS } from './config.js';

/**
 * Helper query yang aman baik qs mendukung (selector, root) maupun hanya (selector).
 */
function queryIn(root, selector) {
  if (!root || !selector) return null;
  if (typeof root.querySelector === 'function') {
    return root.querySelector(selector);
  }
  return typeof qs === 'function' ? qs(selector) : null;
}

function queryAllIn(root, selector) {
  if (!root || !selector) return [];
  if (typeof root.querySelectorAll === 'function') {
    return Array.from(root.querySelectorAll(selector));
  }
  return typeof qsa === 'function' ? Array.from(qsa(selector)) : [];
}

/**
 * Terapkan pengaturan ke state global (providerFilter, autoplaySimilar, tema).
 */
export function applySettings() {
  const state = getState() || {};
  const s = state.settings || DEFAULT_SETTINGS || {};

  setState({
    providerFilter: s.provider || 'all',
    autoplaySimilar: s.autoplay !== false
  });

  try {
    const theme =
      s.theme ||
      document.documentElement.getAttribute('data-theme') ||
      'dark';
    document.documentElement.setAttribute('data-theme', theme);
  } catch (_err) {
    // ignore
  }
}

function formatCacheSize() {
  const bytes = typeof getStorageBytes === 'function' ? getStorageBytes() : 0;
  if (bytes > 250000) {
    const mb = bytes / (1024 * 1024);
    return `${mb.toFixed(1)} MB`;
  }
  return CANONICAL_STATS?.cacheMB || '0 MB';
}

/**
 * Render nilai pengaturan ke elemen UI di dalam #view-root.
 */
export function renderSettingsUI() {
  const viewRoot = qs('#view-root') || document;
  if (!viewRoot) return;

  const state = getState() || {};
  const s = state.settings || DEFAULT_SETTINGS || {};

  const providerVal = s.provider || 'all';
  const qualityVal = s.quality || '320kbps';

  // Segmented provider
  queryAllIn(viewRoot, '.segmented__item, [data-provider]').forEach((btn) => {
    const val =
      btn.getAttribute('data-provider') || btn.getAttribute('data-value');
    btn.classList.toggle('is-active', val === providerVal);
  });

  // Select kualitas
  const qualitySelect = queryIn(
    viewRoot,
    '#setting-quality, select[name="quality"]'
  );
  if (qualitySelect) {
    qualitySelect.value = qualityVal;
  }

  // Toggles
  const prio = queryIn(
    viewRoot,
    '#setting-prioritize5min, [name="prioritize5Min"]'
  );
  if (prio) prio.checked = Boolean(s.prioritize5Min);

  const autoplay = queryIn(viewRoot, '#setting-autoplay, [name="autoplay"]');
  if (autoplay) autoplay.checked = s.autoplay !== false;

  const synced = queryIn(
    viewRoot,
    '#setting-syncedLyrics, [name="syncedLyrics"]'
  );
  if (synced) synced.checked = s.syncedLyrics !== false;

  // Range crossfade
  const range = queryIn(
    viewRoot,
    '#setting-crossfade, input[type="range"][name="crossfade"]'
  );
  if (range) {
    range.value = String(Number(s.crossfade) || 0);
  }
  const valTxt = queryIn(viewRoot, '.value-txt');
  if (valTxt) {
    valTxt.textContent = `${Number(s.crossfade) || 0} dtk`;
  }

  // Cache size
  const cacheEl = queryIn(viewRoot, '#cache-size');
  if (cacheEl) {
    cacheEl.textContent = formatCacheSize();
  }
}

/**
 * Bind seluruh interaksi di view Settings.
 * Menggunakan AbortController agar listener lama otomatis dilepas saat view dirender ulang.
 */
export function bindSettings() {
  const viewRoot = qs('#view-root');
  if (!viewRoot) return;

  renderSettingsUI();

  // Bersihkan listener sebelumnya jika ada (mencegah duplikasi event)
  if (viewRoot._settingsAbortController) {
    try {
      viewRoot._settingsAbortController.abort();
    } catch (_err) {
      // ignore
    }
  }
  const controller =
    typeof AbortController !== 'undefined' ? new AbortController() : null;
  viewRoot._settingsAbortController = controller;
  const listenerOpts = controller ? { signal: controller.signal } : undefined;

  const updateSettings = (patch, toastMsg) => {
    const current = getState()?.settings || DEFAULT_SETTINGS || {};
    const next = { ...current, ...patch };
    setState({ settings: next });
    set('settings', next);
    applySettings();
    if (toastMsg) {
      showToast(toastMsg, { type: 'success' });
    }
  };

  // Delegasi klik untuk provider segmented
  const onClick = (ev) => {
    const target = ev.target;
    if (!target || typeof target.closest !== 'function') return;
    const segBtn = target.closest('.segmented__item, [data-provider]');
    if (!segBtn || !viewRoot.contains(segBtn)) return;

    const val =
      segBtn.getAttribute('data-provider') ||
      segBtn.getAttribute('data-value');
    if (!val) return;

    queryAllIn(viewRoot, '.segmented__item, [data-provider]').forEach((b) =>
      b.classList.remove('is-active')
    );
    segBtn.classList.add('is-active');
    updateSettings({ provider: val });
  };

  viewRoot.addEventListener('click', onClick, listenerOpts);

  // Quality select
  const qualitySelect = queryIn(
    viewRoot,
    '#setting-quality, select[name="quality"]'
  );
  qualitySelect?.addEventListener(
    'change',
    (ev) => updateSettings({ quality: ev.target.value }),
    listenerOpts
  );

  // Toggles
  queryIn(
    viewRoot,
    '#setting-prioritize5min, [name="prioritize5Min"]'
  )?.addEventListener(
    'change',
    (ev) => updateSettings({ prioritize5Min: Boolean(ev.target.checked) }),
    listenerOpts
  );

  queryIn(viewRoot, '#setting-autoplay, [name="autoplay"]')?.addEventListener(
    'change',
    (ev) => updateSettings({ autoplay: Boolean(ev.target.checked) }),
    listenerOpts
  );

  queryIn(
    viewRoot,
    '#setting-syncedLyrics, [name="syncedLyrics"]'
  )?.addEventListener(
    'change',
    (ev) => updateSettings({ syncedLyrics: Boolean(ev.target.checked) }),
    listenerOpts
  );

  // Crossfade range
  const range = queryIn(
    viewRoot,
    '#setting-crossfade, input[type="range"][name="crossfade"]'
  );
  if (range) {
    range.addEventListener(
      'input',
      (ev) => {
        const val = Number(ev.target.value) || 0;
        const valTxt = queryIn(viewRoot, '.value-txt');
        if (valTxt) valTxt.textContent = `${val} dtk`;
        updateSettings({ crossfade: val });
      },
      listenerOpts
    );
  }

  // Reset data lokal
  const resetBtn =
    queryIn(viewRoot, '#btn-reset-data') ||
    queryIn(viewRoot, '[data-action="reset-data"]') ||
    queryAllIn(viewRoot, 'button').find((b) =>
      /reset/i.test(b.textContent || '')
    );

  resetBtn?.addEventListener(
    'click',
    () => {
      const modalRoot = qs('#modal-root');
      if (modalRoot) {
        modalRoot.innerHTML = `
          <div class="modal-backdrop">
            <div class="modal-card">
              <div class="modal-header">
                <h3>Reset Data Lokal</h3>
                <button type="button" class="modal-close" data-close-modal>&times;</button>
              </div>
              <div class="modal-body">
                <p>Bersihkan seluruh cache dan pengaturan ke awal?</p>
                <div class="modal-actions">
                  <button type="button" class="btn-ghost" data-close-modal>Batal</button>
                  <button type="button" class="btn-primary" id="confirm-reset-data">Reset</button>
                </div>
              </div>
            </div>
          </div>
        `;
        modalRoot.classList.add('is-open');

        const closeModal = () => {
          modalRoot.classList.remove('is-open');
          modalRoot.innerHTML = '';
        };

        queryAllIn(modalRoot, '[data-close-modal]').forEach((b) =>
          b.addEventListener('click', closeModal)
        );
        queryIn(modalRoot, '#confirm-reset-data')?.addEventListener(
          'click',
          () => {
            clearAll();
            window.location.reload();
          }
        );
        return;
      }

      if (window.confirm('Bersihkan seluruh cache dan pengaturan ke awal?')) {
        clearAll();
        window.location.reload();
      }
    },
    listenerOpts
  );

  // Simpan Perubahan
  const saveBtn =
    queryIn(viewRoot, '#btn-save-settings') ||
    queryAllIn(viewRoot, 'button').find((b) =>
      /simpan perubahan/i.test(b.textContent || '')
    );

  saveBtn?.addEventListener(
    'click',
    () => {
      const current = getState()?.settings || DEFAULT_SETTINGS || {};
      set('settings', current);
      showToast('Pengaturan disimpan', { type: 'success' });
      renderSettingsUI();
    },
    listenerOpts
  );
}