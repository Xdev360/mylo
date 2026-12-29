/* Mylo's service worker: keeps the app's own files on the device so it opens
   at once, on a slow connection or none.
   - Built files (/_next/static, hashed, never change): from the device first.
   - Pictures and icons (/figma, /brand, icons): from the device, refreshed behind.
   - Screens (page loads): the network first, so a new version shows at once;
     the saved copy when it is too slow or gone, then the offline screen.
   - Everything else (the router's data, Supabase, the API) goes to the network
     untouched, so nothing live is ever served stale. */
const V = 'mylo-v10';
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
  // Icons drawn as masks are left to the browser's own cache: going through
  // the worker on every repaint made them blink on phones.
  if (/^\/figma\/.*\.svg$/.test(url.pathname)) return;
  if (/^\/(figma|brand)\//.test(url.pathname) || /\.(png|webp|svg|ico|woff2)$/.test(url.pathname)) {
    e.respondWith(caches.match(req).then(hit => {
      const fresh = fetch(req, { cache: 'no-cache' }).then(res => put(ART, req, res)).catch(() => hit);
      return hit || fresh;
    }));
    return;
  }
  if (req.mode === 'navigate') {
    // Screens: the network first, so the page and its code match the newest
    // version. On a connection too slow to answer in a second and a half the
    // saved copy opens instead, and the new one is kept for next time.
    e.respondWith((async () => {
      const net = fetch(req).then(res => put(PAGES, req, res));
      const kept = await caches.match(req, { ignoreSearch: true });
      try {
        if (!kept) return await net;
        const late = new Promise(r => setTimeout(r, 1500, null));
        net.catch(() => {});
        return (await Promise.race([net, late])) || kept;
      } catch { return kept || caches.match('/offline'); }
    })());
  }
});

// Push from the server (lib/account/push.ts): shown when Mylo is not open on screen.
// When it is open, the app tells you itself, so the tray stays quiet.
self.addEventListener('push', e => {
  let m = {};
  try { m = e.data ? e.data.json() : {}; } catch { m = { title: 'Mylo', body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    // Mylo is open on screen: hand it over, and the app shows its own banner.
    // Android can report a backgrounded app as visible, so it must also have focus.
    const open = list.find(c => c.visibilityState === 'visible' && c.focused);
    if (open) { open.postMessage({ type: 'mylo-push', note: m }); return; }
    // Closed or in the background: the phone's tray, and a count on the icon.
    self.__unread = (self.__unread || 0) + 1;
    if (self.navigator && self.navigator.setAppBadge) self.navigator.setAppBadge(self.__unread).catch(() => {});
    // Every notification says the newest thing: who did what, just now. One
    // per chat (the tag), so a new message replaces that chat's last one
    // instead of piling old lines on top; the count rides in the title.
    const tag = m.tag || undefined;
    const chat = tag && tag.startsWith('room-');
    const show = n => self.registration.showNotification(
      chat && n > 1 ? `${m.title || 'Mylo'} (${n} new)` : (m.title || 'Mylo'), {
        body: m.body || '', tag, renotify: !!tag,
        icon: '/icon-192.png?v=20261216', badge: '/badge-96.png', vibrate: [40, 60, 40],
        timestamp: Date.now(), data: { url: m.url || '/today', n }
      });
    if (!chat) return show(1);
    return self.registration.getNotifications({ tag }).then(old => {
      const before = (old[0] && old[0].data && old[0].data.n) || 0;
      return show(before + 1);
    }).catch(() => show(1));
  }));
});

// A tap on one of Mylo's notifications opens the screen it is about.
self.addEventListener('notificationclick', e => {
  e.notification.close();
  self.__unread = 0;
  if (self.navigator && self.navigator.clearAppBadge) self.navigator.clearAppBadge().catch(() => {});
  const url = (e.notification.data && e.notification.data.url) || '/today';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) { if ('focus' in c) { c.navigate(url).catch(() => {}); return c.focus(); } }
    return self.clients.openWindow(url);
  }));
});
