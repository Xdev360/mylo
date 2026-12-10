/* Mylo's service worker: keeps the app's own files on the device so it opens
   at once, on a slow connection or none.
   - Built files (/_next/static, hashed, never change): from the device first.
   - Pictures and icons (/figma, /brand, icons): from the device, refreshed behind.
   - Screens (page loads): the saved copy at once, refreshed behind for next
     time; with nothing saved and no connection, the offline screen.
   - Everything else (the router's data, Supabase, the API) goes to the network
     untouched, so nothing live is ever served stale. */
const V = 'mylo-v1';
const STATIC = `${V}-static`, ART = `${V}-art`, PAGES = `${V}-pages`;
const SHELL = ['/today', '/goals', '/chats', '/apps', '/offline'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(PAGES).then(c => Promise.allSettled(SHELL.map(u => c.add(new Request(u, { cache: 'reload' }))))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => !k.startsWith(V)).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

const put = (name, req, res) => { if (res && res.ok && res.type === 'basic') { const copy = res.clone(); caches.open(name).then(c => c.put(req, copy)).catch(() => {}); } return res; };

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.searchParams.has('_rsc') || req.headers.get('rsc') || url.pathname.startsWith('/api/')) return;

  if (url.pathname.startsWith('/_next/static/')) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => put(STATIC, req, res))));
    return;
  }
  if (/^\/(figma|brand)\//.test(url.pathname) || /\.(png|webp|svg|ico|woff2)$/.test(url.pathname)) {
    e.respondWith(caches.match(req).then(hit => {
      const fresh = fetch(req).then(res => put(ART, req, res)).catch(() => hit);
      return hit || fresh;
    }));
    return;
  }
  if (req.mode === 'navigate') {
    e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => {
      const fresh = fetch(req).then(res => put(PAGES, req, res));
      if (hit) { e.waitUntil(fresh.catch(() => {})); return hit; }
      return fresh.catch(() => caches.match('/offline'));
    }));
  }
});
