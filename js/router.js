// js/router.js
import { getState, setState } from './state.js';
import { ROUTES } from './config.js';
import * as ui from './ui.js';

function parseHash() {
  const raw =
    typeof window !== 'undefined' ? window.location.hash || '#/home' : '#/home';
  const clean = raw.replace(/^#\/?/, '');
  const [pathPart, queryPart] = clean.split('?');
  const routeName = (pathPart || 'home').toLowerCase();
  const params = new URLSearchParams(queryPart || '');

  if (routeName === 'fullscreen') {
    return {
      route: getState().route || 'home',
      isFullscreen: true,
      query: params
    };
  }

  const route = ROUTES.includes(routeName) ? routeName : 'home';
  return {
    route,
    isFullscreen: false,
    query: params
  };
}

export async function handleRoute() {
  const parsed = parseHash();

  if (parsed.isFullscreen) {
    const playerMod = await import('./player.js');
    playerMod.openFullscreen();
    return;
  }

  const root = document.querySelector('#fullscreen-player-root');
  if (root && root.classList.contains('is-open')) {
    root.classList.remove('is-open');
    document.body.classList.remove('is-fullscreen');
  }

  setState({
    route: parsed.route,
    isFullscreen: false
  });

  await ui.renderRoute(parsed.route);
}

export function navigate(route) {
  const clean = ROUTES.includes(route) ? route : 'home';
  if (typeof window !== 'undefined') {
    window.location.hash = `#/${clean}`;
  }
}

export function bindNavButtons() {
  const backBtn = document.querySelector('#btn-nav-back');
  const forwardBtn = document.querySelector('#btn-nav-forward');

  backBtn?.addEventListener('click', () => window.history.back());
  forwardBtn?.addEventListener('click', () => window.history.forward());

  document.addEventListener('click', (ev) => {
    const routeBtn = ev.target.closest('[data-route]');
    if (!routeBtn) return;
    const route = routeBtn.getAttribute('data-route');
    if (route && ROUTES.includes(route)) {
      ev.preventDefault();
      navigate(route);
    }
  });

  const fsBack = document.querySelector('#fs-back');
  const fsForward = document.querySelector('#fs-forward');
  fsBack?.addEventListener('click', () => window.history.back());
  fsForward?.addEventListener('click', () => window.history.forward());

  window.addEventListener('hashchange', () => {
    handleRoute();
  });
}

export function initRouter() {
  bindNavButtons();
  if (!window.location.hash) {
    window.location.hash = '#/home';
  } else {
    handleRoute();
  }
}