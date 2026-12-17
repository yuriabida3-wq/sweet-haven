const VERSION = 'v1797412111';
const SHELL_CACHE   = `sh-admin-shell-${VERSION}`;
const RUNTIME_CACHE = `sh-admin-runtime-${VERSION}`;

const SHELL_ASSETS = [
  '/sweethaven.html',
  '/style.css',
  '/promo-engine.js',
  '/receipt.js',
  '/pwa-admin.js',
  '/logo3.png',
  '/logo3.webp'
];

const BYPASS_PATTERNS = [
  /\/api\//,
  /\/\.netlify\/functions\//,
  /\/functions\//
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then(async (cache) => {
      await Promise.allSettled(SHELL_ASSETS.map(async (url) => {
        try {
          const res = await fetch(url, { cache: 'no-cache' });
          if (res && res.ok) await cache.put(url, res);
        } catch (_) {}
      }));
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter(k => k.startsWith('sh-admin-') && k !== SHELL_CACHE && k !== RUNTIME_CACHE)
        .map(k => caches.delete(k))
    );
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (BYPASS_PATTERNS.some(p => p.test(url.pathname))) return;

  if (req.mode === 'navigate') {
    event.respondWith((async () => {
      try {
        return await fetch(req);
      } catch {
        const cached = await caches.match('/sweethaven.html', { ignoreSearch: true });
        return cached || Response.error();
      }
    })());
    return;
  }

  event.respondWith(staleWhileRevalidate(req));
});

async function staleWhileRevalidate(req) {
  const runtime = await caches.open(RUNTIME_CACHE);
  let cached = await caches.match(req);
  if (!cached) cached = await caches.match(req, { ignoreSearch: true });
  const networkPromise = fetch(req).then((res) => {
    if (res && res.ok && (res.type === 'basic' || res.type === 'cors')) {
      runtime.put(req, res.clone()).catch(() => {});
    }
    return res;
  }).catch(() => null);
  if (cached) return cached;
  const fresh = await networkPromise;
  return fresh || Response.error();
}
