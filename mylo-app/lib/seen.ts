'use client';

/* Things that move only while you can see them. One watcher for the whole app
   marks anything off the screen with .is-off, and globals.css holds it still,
   so a long chat full of stickers rests while you read elsewhere. */
let io: IntersectionObserver | null = null;
function watch(el: Element | null) {
  if (!el || typeof IntersectionObserver === 'undefined') return;
  io ??= new IntersectionObserver(list => { for (const e of list) e.target.classList.toggle('is-off', !e.isIntersecting); }, { rootMargin: '80px' });
  const o = io; o.observe(el);
  return () => o.unobserve(el);
}
export const useSeen = () => watch;
