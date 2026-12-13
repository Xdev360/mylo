'use client';

import { useEffect } from 'react';

/* Turns on public/sw.js, which keeps the app's files on the device so it
   opens at once. Only on the real site: while developing, files change under it.

   Updates: the phone checks for a new version every time Mylo comes back to
   the front. When a new one takes over, the page reloads once so the screens
   and their code always match. If a screen's code from an older version is
   gone (a "chunk" error after an update), the page reloads once as well. */
const RELOADED = 'mylo.reloaded.at';
function reloadOnce() {
  try {
    const last = Number(sessionStorage.getItem(RELOADED) || 0);
    if (Date.now() - last < 15000) return;
    sessionStorage.setItem(RELOADED, String(Date.now()));
  } catch { /* fine */ }
  window.location.reload();
}

export default function Keep() {
  useEffect(() => {
    const chunk = (e: ErrorEvent | PromiseRejectionEvent) => {
      const msg = String('reason' in e ? (e.reason?.message ?? e.reason) : e.message);
      if (/ChunkLoadError|Loading chunk|Failed to fetch dynamically imported module|Importing a module script failed/i.test(msg)) reloadOnce();
    };
    window.addEventListener('error', chunk);
    window.addEventListener('unhandledrejection', chunk);
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) {
      return () => { window.removeEventListener('error', chunk); window.removeEventListener('unhandledrejection', chunk); };
    }
    let reg: ServiceWorkerRegistration | null = null;
    const hadController = !!navigator.serviceWorker.controller;
    const onChange = () => { if (hadController) reloadOnce(); };
    navigator.serviceWorker.addEventListener('controllerchange', onChange);
    const check = () => { if (document.visibilityState === 'visible') reg?.update().catch(() => {}); };
    const on = () => {
      navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' })
        .then(r => { reg = r; r.update().catch(() => {}); })
        .catch(() => { /* private mode, or blocked */ });
    };
    if (document.readyState === 'complete') on(); else window.addEventListener('load', on, { once: true });
    document.addEventListener('visibilitychange', check);
    return () => {
      window.removeEventListener('error', chunk);
      window.removeEventListener('unhandledrejection', chunk);
      window.removeEventListener('load', on);
      navigator.serviceWorker.removeEventListener('controllerchange', onChange);
      document.removeEventListener('visibilitychange', check);
    };
  }, []);
  return null;
}
