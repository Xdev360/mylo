'use client';

import { useEffect } from 'react';

/* Turns on public/sw.js, which keeps the app's files on the device so it
   opens at once. Only on the real site: while developing, files change under it. */
export default function Keep() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    const on = () => { navigator.serviceWorker.register('/sw.js').catch(() => { /* private mode, or blocked */ }); };
    if (document.readyState === 'complete') on(); else { window.addEventListener('load', on, { once: true }); return () => window.removeEventListener('load', on); }
  }, []);
  return null;
}
