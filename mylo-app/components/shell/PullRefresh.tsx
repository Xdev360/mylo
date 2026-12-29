'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { reload as reloadRooms } from '@/lib/rooms/remote';

/* Pull down from the top of any screen to refresh: your account is pulled
   again, rooms and chats reload, the screen re-reads its data and Mylo on
   Today says hello again. Phones only; a mouse never starts a pull. */
const START = 64;   // how far to pull before letting go refreshes
const DEAD = 14;    // movement ignored before the circle shows
const STILL = 180;  // the page must have rested at the top this long (ms)

function scrolledInside(el: Element | null) {
  for (let n = el; n && n !== document.body; n = n.parentElement) {
    if (n.closest('[role="dialog"], .sheet, .si-sheet')) return true;
    if (n.scrollTop > 0) return true;
  }
  return false;
}

export default function PullRefresh() {
  const router = useRouter();
  const dot = useRef<HTMLDivElement>(null);
  const busy = useRef(false);

  useEffect(() => {
    if (!window.matchMedia('(pointer: coarse)').matches) return;
    const ui = dot.current;
    if (!ui) return;
    const icon = ui.querySelector('svg')!;
    let y0 = 0, x0 = 0, pull = 0, on = false, armed = false, lastScroll = 0;
    const scrolled = () => { lastScroll = performance.now(); };

    const show = (d: number) => {
      const k = Math.min(1, d / START);
      ui.classList.remove('is-back');
      ui.style.opacity = String(k);
      ui.style.translate = `0 ${Math.min(d, START + 12) * .75 - 44}px`;
      icon.style.rotate = `${d * 4}deg`;
    };
    const settle = () => {
      ui.classList.add('is-back'); ui.classList.remove('is-busy');
      ui.style.opacity = '0'; ui.style.translate = '0 -44px';
    };
    const refresh = async () => {
      busy.current = true;
      ui.classList.add('is-busy');
      ui.classList.add('is-back');
      ui.style.opacity = '1'; ui.style.translate = `0 ${START * .75 - 44}px`;
      const done = new Promise<void>(res => {
        const t = window.setTimeout(res, 5000);
        window.addEventListener('mylo:refreshed', () => { window.clearTimeout(t); res(); }, { once: true });
      });
      window.dispatchEvent(new Event('mylo:refresh'));
      try { reloadRooms(); } catch {}
      router.refresh();
      await Promise.all([done, new Promise(r => window.setTimeout(r, 700))]);
      settle();
      busy.current = false;
    };

    const down = (e: TouchEvent) => {
      if (busy.current || e.touches.length > 1 || window.scrollY > 0 || performance.now() - lastScroll < STILL || scrolledInside(e.target as Element)) { on = false; return; }
      on = true; armed = false; pull = 0;
      y0 = e.touches[0].clientY; x0 = e.touches[0].clientX;
    };
    const move = (e: TouchEvent) => {
      if (on && document.getElementById('hs-ghost')) { on = false; pull = 0; settle(); }   // an app icon is being dragged, not the page
      if (!on) return;
      const dy = e.touches[0].clientY - y0, dx = e.touches[0].clientX - x0;
      if (pull === 0 && dy < DEAD) {
        if (ui.style.opacity && ui.style.opacity !== '0') show(0);
        // Pushing back up at the top folds away what a pull opened (Chats' stories).
        const open = document.querySelector<HTMLElement>('[data-pull-reveal].is-open');
        if (open && dy < -24 && Math.abs(dy) > Math.abs(dx)) { open.classList.remove('is-open'); on = false; return; }
        if ((dy < -4 && !open) || Math.abs(dx) > DEAD) on = false;
        return;
      }
      if (pull === 0 && Math.abs(dx) > dy) { on = false; return; }
      if (window.scrollY > 0) { on = false; return; }
      e.preventDefault();
      // Dragging back up shrinks the pull to nothing; letting go then cancels it.
      pull = Math.max(0, Math.pow(Math.max(0, dy - DEAD) + 1, .85) - 1);
      // A screen with something folded at the top (Chats' stories) opens it first.
      const fold = document.querySelector<HTMLElement>('[data-pull-reveal]:not(.is-open)');
      if (fold && pull >= START * .7) {
        fold.classList.add('is-open');
        navigator.vibrate?.(8);
        on = false; pull = 0; settle();
        const shut = () => { if (window.scrollY > 90) { fold.classList.remove('is-open'); window.removeEventListener('scroll', shut); } };
        window.addEventListener('scroll', shut, { passive: true });
        return;
      }
      const past = pull >= START;
      if (past && !armed) { armed = true; navigator.vibrate?.(8); }
      if (!past) armed = false;
      show(pull);
    };
    const up = () => {
      if (!on) return;
      on = false;
      if (pull >= START) void refresh(); else settle();
      pull = 0;
    };
    window.addEventListener('scroll', scrolled, { passive: true });
    document.addEventListener('touchstart', down, { passive: true });
    document.addEventListener('touchmove', move, { passive: false });
    document.addEventListener('touchend', up);
    document.addEventListener('touchcancel', up);
    return () => {
      window.removeEventListener('scroll', scrolled);
      document.removeEventListener('touchstart', down);
      document.removeEventListener('touchmove', move);
      document.removeEventListener('touchend', up);
      document.removeEventListener('touchcancel', up);
    };
  }, [router]);

  return (
    <div ref={dot} className="pull-dot" aria-hidden>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 12a9 9 0 1 1-2.64-6.36" /><path d="M21 3v6h-6" />
      </svg>
    </div>
  );
}
