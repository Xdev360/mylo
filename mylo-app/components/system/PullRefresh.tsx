'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { reload as reloadRooms } from '@/lib/rooms-remote';

/* Pull down from the top of any screen to refresh: your account is pulled
   again, rooms and chats reload, the screen re-reads its data and Mylo on
   Today says hello again. Phones only; a mouse never starts a pull. */
const START = 70;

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
    const app = document.querySelector<HTMLElement>('.app');
    const ui = dot.current;
    if (!app || !ui) return;
    const icon = ui.querySelector('svg')!;
    let y0 = 0, x0 = 0, pull = 0, on = false, armed = false;

    const show = (d: number) => {
      const k = Math.min(1, d / START);
      ui.classList.remove('is-back');
      ui.style.opacity = String(k);
      ui.style.translate = `0 ${Math.min(d, START + 20) - 48}px`;
      icon.style.rotate = `${d * 3}deg`;
      app.style.transform = `translateY(${d * .45}px)`;
    };
    const settle = () => {
      app.classList.remove('is-pulling'); app.classList.add('is-settling');
      app.style.transform = '';
      ui.classList.add('is-back'); ui.classList.remove('is-busy');
      ui.style.opacity = '0'; ui.style.translate = '0 -48px';
      window.setTimeout(() => app.classList.remove('is-settling'), 320);
    };
    const refresh = async () => {
      busy.current = true;
      ui.classList.add('is-busy');
      ui.style.translate = `0 ${START - 48}px`;
      app.classList.add('is-settling'); app.style.transform = `translateY(${START * .45}px)`;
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
      if (busy.current || e.touches.length > 1 || window.scrollY > 0 || scrolledInside(e.target as Element)) { on = false; return; }
      on = true; armed = false; pull = 0;
      y0 = e.touches[0].clientY; x0 = e.touches[0].clientX;
    };
    const move = (e: TouchEvent) => {
      if (!on) return;
      const dy = e.touches[0].clientY - y0, dx = e.touches[0].clientX - x0;
      if (pull === 0 && (dy <= 0 || Math.abs(dx) > dy)) { on = false; return; }
      if (window.scrollY > 0) { on = false; return; }
      e.preventDefault();
      app.classList.add('is-pulling');
      pull = Math.pow(dy, .85);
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
    document.addEventListener('touchstart', down, { passive: true });
    document.addEventListener('touchmove', move, { passive: false });
    document.addEventListener('touchend', up);
    document.addEventListener('touchcancel', up);
    return () => {
      document.removeEventListener('touchstart', down);
      document.removeEventListener('touchmove', move);
      document.removeEventListener('touchend', up);
      document.removeEventListener('touchcancel', up);
    };
  }, [router]);

  return (
    <div ref={dot} className="ptr" aria-hidden>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 12a9 9 0 1 1-2.64-6.36" /><path d="M21 3v6h-6" />
      </svg>
    </div>
  );
}
