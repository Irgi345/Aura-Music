// js/main.js
import { initApp } from './app.js';
import { makeMonoArtwork } from './utils.js';

window.__AURA_FALLBACK_ART__ = makeMonoArtwork('aura-fallback', 'AURA');

document.addEventListener('DOMContentLoaded', async () => {
  try {
    await initApp();
  } catch (err) {
    console.error('[AuraMusic] initApp error:', err);
  }
});

if ('serviceWorker' in navigator && typeof window !== 'undefined') {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./service-worker.js')
      .catch((err) => console.warn('[AuraMusic] SW registration skipped:', err));
  });
}

window.AuraMusic = {
  version: '1.0.0',
  state: () => import('./state.js')
};