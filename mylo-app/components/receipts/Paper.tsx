'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { calm, tap } from '@/lib/core/spring';
import { loadImg } from '@/lib/core/picture';
import { myloPicture } from '@/lib/rewards/sticker-picture';
import { useLook } from '@/lib/mylo';
import type { Receipt } from '@/lib/goals/receipts';
import { W, paint, printTime, type Kit } from './draw';

/* What every receipt needs before it can print: the font, the app icon and
   your own Mylo, laughing. */
export function useKit(hide = false): Kit | null {
  const [look] = useLook();
  const [kit, setKit] = useState<Omit<Kit, 'hide'> | null>(null);
  useEffect(() => {
    let live = true;
    void Promise.all([loadImg('/icon-192.png?v=20261214').catch(() => null), myloPicture(look, look.style ? undefined : 'laugh').catch(() => null), document.fonts?.ready, document.fonts?.load(`600 20px ${getComputedStyle(document.body).fontFamily}`).catch(() => null)])
      .then(([icon, mylo]) => { if (live) setKit({ font: getComputedStyle(document.body).fontFamily || 'sans-serif', icon, mylo }); });
    return () => { live = false; };
  }, [look]);
  return useMemo(() => (kit ? { ...kit, hide } : null), [kit, hide]);
}

const say = (r: Receipt) => `${r.title}. ${r.sub}. ${r.lines.map(l => `${l.label} ${l.value}`).join(', ')}. Total ${r.total} XP. ${r.foot.big} ${r.foot.small}.`;

/* The paper. With `print` it feeds out of the slot line by line, then the
   total rolls up and the stamp lands. */
export function Paper({ r, kit, print = false, onDone, className = '' }: { r: Receipt; kit: Kit | null; print?: boolean; onDone?: () => void; className?: string }) {
  const cv = useRef<HTMLCanvasElement>(null), done = useRef(onDone);
  const [ratio, setRatio] = useState(1.9);
  useEffect(() => { done.current = onDone; });
  const { font, icon, mylo, hide } = kit ?? { font: '', icon: null, mylo: null, hide: false };
  useEffect(() => {
    const c = cv.current; if (!c || !font) return;
    const k2: Kit = { font, icon, mylo, hide };
    const H = paint(null, r, k2), k = Math.min(3, (window.devicePixelRatio || 1) * Math.max(1, c.clientWidth / W || 1));
    c.width = Math.round(W * k); c.height = Math.round(H * k); setRatio(H / W);
    const ctx = c.getContext('2d')!;
    if (!print || calm()) { paint(ctx, r, k2, k, Infinity, H); c.style.transform = ''; done.current?.(); return; }
    const T = printTime(H), N = Math.round(H / 26); let raf = 0, t0 = 0, last = -1, over = false;
    const frame = (now: number) => {
      t0 ||= now; const t = (now - t0) / 1000, u = Math.min(1, t / T), n = Math.floor(u * N), f = u * N - n;
      // A printer steps: a line feeds, then a breath.
      const pos = Math.min(1, (n + Math.min(1, f / .72) ** 2 * (3 - 2 * Math.min(1, f / .72))) / N);
      c.style.transform = `translateY(${(pos - 1) * 100}%)`;
      if (n !== last && u < 1) { last = n; if (n % 3 === 0) tap(3); }
      paint(ctx, r, k2, k, t, H);
      if (!over && t > T + (r.stamp ? .95 : .5)) { over = true; if (r.stamp) tap(24); done.current?.(); }
      if (t < T + 1.6) raf = requestAnimationFrame(frame); else paint(ctx, r, k2, k, Infinity, H);
    };
    c.style.transform = 'translateY(-100%)'; raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [r, font, icon, mylo, hide, print]);
  return <canvas ref={cv} role="img" aria-label={say(r)} className={`rc-paper ${className}`} style={{ aspectRatio: `1 / ${ratio}` }} />;
}
