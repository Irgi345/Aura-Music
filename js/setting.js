// js/settings.js
import { getState, setState } from './state.js';
import { get, set, clearAll, getStorageBytes } from './storage.js';
import { showToast } from './toast.js';
import { qs, qsa, escapeHTML } from './utils.js';
import { CANONICAL_STATS, DEFAULT_SETTINGS } from './config.js';

export function applySettings() {
  const { settings } = getState();
  setState({
    providerFilter: settings.provider || 'all',
    autoplaySimilar: settings.autoplay !== false
  });
}

function formatCacheSize() {
  const bytes = getStorageBytes();
  if (bytes > 250000) {
    const mb = bytes / (1024 * 1024);
    return `${mb.toFixed(1)} MB`;
  }
  return CANONICAL_STATS.cacheMB;
}

export function renderSettingsUI() {
  const viewRoot = qs('#view-root');
  if (!viewRoot) return;

  const state = getState();
  const s = state.settings || DEFAULT_SETTINGS;

  const providerVal = s.provider || 'all';
  const qualityVal = s.quality || '320kbps';

  // Segmented provider
  qsa('.segmented__item, [data-provider]', viewRoot).forEach((btn) => {
    const val = btn.getAttribute('data-provider') || btn.getAttribute('data-value');
    btn.classList.toggle('is-active', val === providerVal);
  });

  // Select kualitas
  const qualitySelect = qs('#setting-quality, select[name="quality"]', viewRoot);
  if (qualitySelect) {
    qualitySelect.value = qualityVal;
  }

  // Toggles
  const prio = qs('#setting-prioritize5min, [name="prioritize5Min"]', viewRoot);
  if (prio) prio.checked = Boolean(s.prioritize5Min);

  const autoplay = qs('#setting-autoplay, [name="autoplay"]', viewRoot);
  if (autoplay) autoplay.checked = s.autoplay !== false;

  const synced = qs('#setting-syncedLyrics, [name="syncedLyrics"]', viewRoot);
  if (synced) synced.checked = s.syncedLyrics !== false;

  // Range crossfade
  const range = qs('#setting-crossfade, input[type="range"][name="crossfade"]', viewRoot);
  if (range) {
    range.value = String(Number(s.crossfade) || 0);
  }
  const valTxt = qs('.value-txt', viewRoot);
  if (valTxt) {
    valTxt.textContent = `${Number(s.crossfade) || 0} dtk`;
  }

  // Cache size
  const cacheEl = qs('#cache-size', viewRoot);
  if (cacheEl) {
    cacheEl.textContent = formatCacheSize();
  }
}

export function bindSettings() {
  const viewRoot = qs('#view-root');
  if (!viewRoot) return;

  renderSettingsUI();

  const updateSettings = (patch, toastMsg) => {
    const current = getState().settings || DEFAULT_SETTINGS;
    const next = { ...current, ...patch };
    setState({ settings: next });
    set('settings', next);
    applySettings();
    if (toastMsg) {
      showToast(toastMsg, { type: 'success' });
    }
  };

  // Provider segmented
  viewRoot.addEventListener('click', (ev) => {
    const segBtn = ev.target.closest('.segmented__item, [data-provider]');
    if (segBtn) {
      const val = segBtn.getAttribute('data-provider') || segBtn.getAttribute('data-value');
      if (!val) return;
      qsa('.segmented__item, [data-provider]', viewRoot).forEach((b) =>
        b.classList.remove('is-active')
      );
      segBtn.classList.add('is-active');
      updateSettings({ provider: val });
    }
  });

  // Quality select
  const qualitySelect = qs('#setting-quality, select[name="quality"]', viewRoot);
  qualitySelect?.addEventListener('change', (ev) => {
    updateSettings({ quality: ev.target.value });
  });

  // Toggles
  qs('#setting-prioritize5min, [name="prioritize5Min"]', viewRoot)?.addEventListener(
    'change',
    (ev) => updateSettings({ prioritize5Min: ev.target.checked })
  );

  qs('#setting-autoplay, [name="autoplay"]', viewRoot)?.addEventListener(
    'change',
    (ev) => updateSettings({ autoplay: ev.target.checked })
  );

  qs('#setting-syncedLyrics, [name="syncedLyrics"]', viewRoot)?.addEventListener(
    'change',
    (ev) => updateSettings({ syncedLyrics: ev.target.checked })
  );

  // Crossfade range
  const range = qs('#setting-crossfade, input[type="range"][name="crossfade"]', viewRoot);
  if (range) {
    range.addEventListener('input', (ev) => {
      const val = Number(ev.target.value) || 0;
      const valTxt = qs('.value-txt', viewRoot);
      if (valTxt) valTxt.textContent = `${val} dtk`;
      updateSettings({ crossfade: val });
    });
  }

  // Reset data
  const resetBtn =
    qs('#btn-reset-data', viewRoot) ||
    qs('[data-action="reset-data"]', viewRoot) ||
    qsa('button', viewRoot).find((b) => /reset/i.test(b.textContent || ''));

  resetBtn?.addEventListener('click', () => {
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
      qsa('[data-close-modal]', modalRoot).forEach((b) =>
        b.addEventListener('click', () => {
          modalRoot.classList.remove('is-open');
          modalRoot.innerHTML = '';
        })
      );
      qs('#confirm-reset-data', modalRoot)?.addEventListener('click', () => {
        clearAll();
        window.location.reload();
      });
      return;
    }
    if (window.confirm('Bersihkan seluruh cache dan pengaturan ke awal?')) {
      clearAll();
      window.location.reload();
    }
  });

  // Simpan Perubahan
  const saveBtn =
    qs('#btn-save-settings', viewRoot) ||
    qsa('button', viewRoot).find((b) => /simpan perubahan/i.test(b.textContent || ''));
  saveBtn?.addEventListener('click', () => {
    const current = getState().settings;
    set('settings', current);
    showToast('Pengaturan disimpan', { type: 'success' });
    renderSettingsUI();
  });
}