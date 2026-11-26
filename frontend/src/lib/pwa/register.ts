let registered = false;

const UPDATE_RELOAD_KEY = 'selorah:update-reload-at';

function reloadForUpdateOnce() {
  try {
    const last = Number(window.sessionStorage.getItem(UPDATE_RELOAD_KEY) || 0);
    if (Date.now() - last < 5000) return;
    window.sessionStorage.setItem(UPDATE_RELOAD_KEY, String(Date.now()));
  } catch {
    // Session storage can be blocked in private mode.
  }
  window.location.reload();
}

function isOfflineAsset(rawUrl: string) {
  try {
    const url = new URL(rawUrl);
    if (url.origin !== window.location.origin) return false;
    if (
      ['/api', '/rest', '/auth', '/storage', '/functions', '/realtime'].some((path) =>
        url.pathname.startsWith(path)
      )
    ) {
      return false;
    }
    if (/\.(mp4|webm|mov)$/i.test(url.pathname)) return false;
    if (url.pathname === '/service-worker.js') return false;
    if (
      url.pathname.startsWith('/src/') ||
      url.pathname.startsWith('/@vite/') ||
      url.pathname.startsWith('/node_modules/.vite/') ||
      url.pathname.startsWith('/@fs/')
    ) {
      return true;
    }
    return /\.(js|mjs|css|ts|tsx|jsx|png|jpg|jpeg|svg|webp|avif|woff2?|ttf|json|webmanifest)$/i.test(
      url.pathname
    );
  } catch {
    return false;
  }
}

function cacheLoadedAssets() {
  if (!('serviceWorker' in navigator)) return;

  const urls = Array.from(
    new Set(
      performance
        .getEntriesByType('resource')
        .map((entry) => entry.name)
        .filter(isOfflineAsset)
    )
  ).slice(0, 250);

  if (urls.length === 0) return;

  // The worker may not have controlled the first page load yet. Sending the
  // resources it actually fetched closes that gap, so a second visit works
  // offline even on a development server.
  void navigator.serviceWorker.ready
    .then((registration) => {
      const worker = registration.active || registration.waiting || registration.installing;
      worker?.postMessage({ type: 'CACHE_URLS', urls });
    })
    .catch(() => {
      // Caching is best effort.
    });
}

export function registerServiceWorker() {
  if (registered || typeof window === 'undefined') return;
  if (!('serviceWorker' in navigator)) return;
  registered = true;

  const hadController = Boolean(navigator.serviceWorker.controller);

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // The first install also claims the page. Only reload when an existing
    // controller is being replaced by a newer build, so the very first visit
    // does not reload for no reason.
    if (!hadController) return;
    reloadForUpdateOnce();
  });

  const register = () => {
    navigator.serviceWorker
      .register('/service-worker.js', { scope: '/', updateViaCache: 'none' })
      .then((registration) => {
        const check = async () => {
          try {
            await registration.update();
          } catch {
            // Offline or unsupported. The next online visit checks again.
          }
        };

        // The service worker calls skipWaiting during install. This message is
        // a fallback for a worker deployed before that change, which may still
        // be waiting for permission to activate.
        const activateWaiting = () => {
          if (registration.waiting && navigator.serviceWorker.controller) {
            registration.waiting.postMessage('SKIP_WAITING');
          }
        };

        registration.addEventListener('updatefound', () => {
          const worker = registration.installing;
          if (!worker) return;

          worker.addEventListener('statechange', () => {
            if (worker.state === 'installed' && navigator.serviceWorker.controller) {
              worker.postMessage('SKIP_WAITING');
            }
          });
        });

        activateWaiting();

        // Look for a new build when the app opens, regains focus, and every
        // minute while it stays open. The new worker activates itself, then
        // controllerchange reloads the page once without a prompt, so a
        // deployment reaches people without a hard refresh.
        void check();
        window.setInterval(() => void check(), 60 * 1000);
        window.addEventListener('focus', () => void check());
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') {
            void check();
            cacheLoadedAssets();
          }
        });
        window.addEventListener('pageshow', (event) => {
          if (event.persisted) {
            void check();
            cacheLoadedAssets();
          }
        });
      })
      .catch(() => {
        // Registration is best effort; the app still works without it.
      });
  };

  // Register immediately instead of waiting for `load`. On a slow connection
  // this starts the offline cache while the first screen is still opening.
  register();

  const cacheAfterLoad = () => {
    // Wait one tick so lazy dashboard chunks are included in the resource
    // timing list. The delayed pass catches chunks that finish later.
    window.setTimeout(cacheLoadedAssets, 250);
    window.setTimeout(cacheLoadedAssets, 3000);
  };

  if (document.readyState === 'complete') {
    cacheAfterLoad();
  } else {
    window.addEventListener('load', cacheAfterLoad, { once: true });
  }
}
