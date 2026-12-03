// Bump CACHE after every content change so installed copies refresh.
const CACHE = 'rc-v6';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'icon.svg', 'icon-180.png', 'icon-192.png', 'icon-512.png'];

// Fetch past the browser's HTTP cache (GitHub Pages lets it keep files for 10 minutes),
// so a new version never gets stored with stale files.
self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function store(req, res) {
  if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
  return res;
}

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;

  // The page itself: network first, so an online launch always shows the latest version;
  // the cached copy is the offline fallback.
  // Only the main page: previews in subfolders (preview/, preview-structure/) are left to the network,
  // so they never replace the cached copy of the document.
  const scope = new URL('./', self.registration.scope).pathname;
  if (e.request.mode === 'navigate' && url.pathname !== scope && url.pathname !== scope + 'index.html') return;
  if (e.request.mode === 'navigate') {
    e.respondWith(
      fetch(e.request, { cache: 'no-cache' })
        .then((res) => store(new Request('./'), res))
        .catch(() => caches.match('./').then((hit) => hit || caches.match('index.html')))
    );
    return;
  }

  // Icons and manifest: cache first, refreshed in the background.
  e.respondWith(
    caches.match(e.request, { ignoreSearch: true }).then((hit) => {
      const net = fetch(e.request, { cache: 'no-cache' }).then((res) => store(e.request, res)).catch(() => hit);
      return hit || net;
    })
  );
});
