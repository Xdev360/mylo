/* Mylo's service worker: keeps the app's own files on the device so it opens
   at once, on a slow connection or none.
   - Built files (/_next/static, hashed, never change): from the device first.
   - Pictures and icons (/figma, /brand, icons): from the device, refreshed behind.
   - Screens (page loads): the network first, the saved copy if it is slow or
     there is no connection, and with nothing saved the offline screen.
   - Everything else (the router's data, Supabase, the API) goes to the network
     untouched, so nothing live is ever served stale. */
const V = 'mylo-v3';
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
    // Screens: the network first, so a new version shows on the first open
    // after an update. If it has not answered in 2.5 seconds, or there is no
    // connection, the saved copy opens instead, and with nothing saved the
    // offline screen.
    e.respondWith((async () => {
      const saved = await caches.match(req, { ignoreSearch: true });
      const fresh = fetch(req).then(res => put(PAGES, req, res));
      if (!saved) return fresh.catch(() => caches.match('/offline'));
      const slow = new Promise(r => setTimeout(() => r(null), 2500));
      const first = await Promise.race([fresh.catch(() => null), slow]);
      if (first) return first;
      e.waitUntil(fresh.catch(() => {}));
      return saved;
    })());
  }
});

// Push from the server (lib/push.ts): shown when Mylo is not open on screen.
// When it is open, the app tells you itself, so the tray stays quiet.
self.addEventListener('push', e => {
  let m = {};
  try { m = e.data ? e.data.json() : {}; } catch { m = { title: 'Mylo', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    if (list.some(c => c.visibilityState === 'visible' && c.focused)) return;
    return self.registration.showNotification(m.title || 'Mylo', {
      body: m.body || '', tag: m.tag || undefined, renotify: !!m.tag,
      icon: '/icon-192.png', badge: '/favicon-48.png', data: { url: m.url || '/today' }
    });
  }));
});

// A tap on one of Mylo's notifications opens the screen it is about.
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || '/today';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) { if ('focus' in c) { c.navigate(url).catch(() => {}); return c.focus(); } }
    return self.clients.openWindow(url);
  }));
});
