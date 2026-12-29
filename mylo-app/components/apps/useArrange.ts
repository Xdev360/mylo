'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { useLocal } from '@/lib/core/local';
import { useSession } from '@/lib/account/session';
import { supabase } from '@/lib/account/supabase';
import type { Glass } from './GlassIcon';

/* Move the apps around like on a phone. Hold an icon, everything jiggles, drag
   it where you want; hold it by the edge to reach the other page. Done keeps
   the layout, on this phone and on the account. */
type Layout = Glass[][];
const PER_PAGE = 16;
const HOLD = 380;

/* The saved order laid over today's apps: gone ones drop out, new ones join
   their usual page, and a page never holds more than sixteen. */
function fit(saved: unknown, home: Layout): Layout {
  const known = new Set(home.flat());
  const seen = new Set<Glass>();
  const src = Array.isArray(saved) ? saved : [];
  const out = home.map((_, i) => (Array.isArray(src[i]) ? src[i] as Glass[] : []).filter(id => known.has(id) && !seen.has(id) && !!seen.add(id)));
  home.forEach((ids, i) => ids.forEach(id => { if (!seen.has(id)) out[i].push(id); }));
  if (out[0].length > PER_PAGE) out[1].unshift(...out[0].splice(PER_PAGE));
  return out;
}

/* The icon under the finger is drawn once and moved here, not re-rendered. */
const place = (a: { x: number; y: number; dx: number; dy: number }) => { const g = document.getElementById('hs-ghost'); if (g) g.style.transform = `translate(${a.x - a.dx}px, ${a.y - a.dy}px)`; };

const tiles = () => [...document.querySelectorAll<HTMLElement>('.hs-pages [data-app]')];

export function useLayout(home: Layout) {
  const { user } = useSession();
  const [saved, setSaved] = useLocal<Layout | null>('mylo.apps.layout.v1', null);
  const onAccount = user?.user_metadata?.apps_layout as unknown;
  const layout = useMemo(() => fit(saved ?? onAccount, home), [saved, onAccount, home]);
  const uid = user?.id;
  const keep = useCallback((l: Layout) => { if (uid) void supabase().auth.updateUser({ data: { apps_layout: l } }).catch(() => {}); }, [uid]);
  return [layout, setSaved as (l: Layout) => void, keep] as const;
}

export function useArrange({ layout, setLayout, keep, pages }: { layout: Layout; setLayout: (l: Layout) => void; keep: (l: Layout) => void; pages: RefObject<HTMLDivElement | null> }) {
  const [on, setOn] = useState(false);
  const [held, setHeld] = useState<Glass | null>(null);
  const [size, setSize] = useState(80);
  const at = useRef({ x: 0, y: 0, dx: 0, dy: 0 });
  const heldRef = useRef<Glass | null>(null);
  const lay = useRef(layout);
  useEffect(() => { lay.current = layout; }, [layout]);
  const timer = useRef(0);
  const settle = useRef(0);
  const edge = useRef(0);
  const ate = useRef(false);        // the click that ends a hold is not a tap
  const was = useRef(new Map<string, DOMRect>());


  const move = useCallback((id: Glass, page: number, index: number) => {
    const l = lay.current;
    const from = l.findIndex(p => p.includes(id));
    if (from === page && l[page].indexOf(id) === index) return;
    was.current = new Map(tiles().map(t => [t.dataset.app!, t.getBoundingClientRect()]));
    const next = l.map(p => p.filter(x => x !== id));
    next[page].splice(Math.min(index, next[page].length), 0, id);
    if (next[0].length > PER_PAGE) next[1].unshift(...next[0].splice(PER_PAGE));
    lay.current = next;
    settle.current = performance.now() + 230;
    navigator.vibrate?.(4);
    setLayout(next);
  }, [setLayout]);

  // Everything else slides to its new place.
  useLayoutEffect(() => { place(at.current); }, [held]);
  useLayoutEffect(() => {
    const old = was.current; if (!old.size) return;
    was.current = new Map();
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    for (const t of tiles()) {
      const a = old.get(t.dataset.app!); if (!a || t.dataset.app === heldRef.current) continue;
      const b = t.getBoundingClientRect(); const x = a.left - b.left, y = a.top - b.top;
      if (x || y) t.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.22,1,.36,1)' });
    }
  }, [layout]);

  const pick = useCallback((el: HTMLElement, id: Glass) => {
    const r = el.getBoundingClientRect();
    at.current.dx = at.current.x - r.left; at.current.dy = at.current.y - r.top;
    heldRef.current = id; ate.current = true;
    navigator.vibrate?.(14);
    setSize(r.width); setOn(true); setHeld(id);
  }, []);
  const drop = useCallback(() => {
    clearTimeout(timer.current); clearTimeout(edge.current); edge.current = 0;
    if (!heldRef.current) return;
    heldRef.current = null; setHeld(null); keep(lay.current);
    setTimeout(() => { ate.current = false; }, 60);
  }, [keep]);

  const follow = useRef<(x: number, y: number) => void>(() => {});
  const start = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => {
    let rest = 0;
    const over = () => {
      const id = heldRef.current; if (!id) return;
      // Icons still sliding: look again once they have settled, even if the finger rests.
      clearTimeout(rest);
      const wait = settle.current - performance.now();
      if (wait > 0) { rest = window.setTimeout(over, wait + 10); return; }
      const { x, y } = at.current;
      for (const t of tiles()) {
        if (t.dataset.app === id) continue;
        const r = t.getBoundingClientRect();
        if (x < r.left || x > r.right || y < r.top - 9 || y > r.bottom + 9) continue;
        const page = Number(t.closest<HTMLElement>('[data-page]')!.dataset.page);
// Take its spot, so the gap opens right under the finger.
        move(id, page, lay.current[page].indexOf(t.dataset.app as Glass)); return;
      }
      for (const s of pages.current?.querySelectorAll<HTMLElement>('[data-page]') ?? []) {
        const r = s.getBoundingClientRect(); const page = Number(s.dataset.page);
        const lastTile = [...s.querySelectorAll<HTMLElement>('[data-app]')].filter(t => t.dataset.app !== id).pop()?.getBoundingClientRect();
        const past = !lastTile || y > lastTile.bottom || (y > lastTile.top && x > lastTile.right);
        if (past && x > r.left && x < r.right && y > r.top && y < r.bottom + 60) { move(id, page, 99); return; }
      }
    };
    const turn = () => {
      const p = pages.current; if (!p || p.scrollWidth <= p.clientWidth + 4) return;
      const x = at.current.x, dir = x > innerWidth - 30 ? 1 : x < 30 ? -1 : 0;
      if (!dir) { clearTimeout(edge.current); edge.current = 0; return; }
      if (edge.current) return;
      edge.current = window.setTimeout(() => { edge.current = 0; settle.current = performance.now() + 450; p.scrollBy({ left: dir * p.clientWidth, behavior: 'smooth' }); }, 420);
    };
    const mv = (e: PointerEvent) => {
      at.current.x = e.clientX; at.current.y = e.clientY;
      if (!heldRef.current) { const s = start.current; if (s && Math.hypot(e.clientX - s.x, e.clientY - s.y) > 9) clearTimeout(timer.current); return; }
      place(at.current); over(); turn();
    };
    const up = (e: PointerEvent) => {
      if (e.type === 'pointercancel' && heldRef.current && e.pointerType === 'touch') return;   // the finger is still down, see touch()
      start.current = null; clearTimeout(timer.current); drop();
    };
    follow.current = (x, y) => { at.current.x = x; at.current.y = y; place(at.current); over(); turn(); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { drop(); setOn(false); } };
    addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    addEventListener('keydown', key);
    return () => {
      removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      removeEventListener('keydown', key);
      clearTimeout(timer.current); clearTimeout(edge.current); clearTimeout(rest);
    };
  }, [move, drop, pages]);

  /* A finger keeps talking to the icon it first touched, even after that icon
     has moved to the other page. So follow it there, and hold the page still. */
  const touch = (el: HTMLElement) => {
    const mv = (e: TouchEvent) => { if (!heldRef.current) return; if (e.cancelable) e.preventDefault(); const t = e.touches[0]; if (t) follow.current(t.clientX, t.clientY); };
    const end = () => { el.removeEventListener('touchmove', mv); el.removeEventListener('touchend', end); el.removeEventListener('touchcancel', end); drop(); };
    el.addEventListener('touchmove', mv, { passive: false }); el.addEventListener('touchend', end); el.addEventListener('touchcancel', end);
  };

  const bind = (id: Glass) => ({
    'data-app': id, draggable: false,
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      if (e.button) return;
      const el = e.currentTarget;
      at.current.x = e.clientX; at.current.y = e.clientY; start.current = { x: e.clientX, y: e.clientY };
      if (e.pointerType === 'touch') touch(el);
      if (e.pointerType !== 'mouse' && el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
      clearTimeout(timer.current);
      timer.current = window.setTimeout(() => { const now = tiles().find(t => t.dataset.app === id); if (now) pick(now, id); }, on ? 90 : HOLD);
    },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    onClickCapture: (e: React.MouseEvent) => { if (ate.current || on) { e.preventDefault(); e.stopPropagation(); } },
    onKeyDown: (e: React.KeyboardEvent) => {
      if (!on) return;
      const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -4, ArrowDown: 4 }[e.key]; if (!step) return;
      e.preventDefault();
      const page = lay.current.findIndex(p => p.includes(id));
      move(id, page, Math.max(0, Math.min(lay.current[page].length - 1, lay.current[page].indexOf(id) + step))); keep(lay.current);
    }
  });
  const done = () => { drop(); setOn(false); };
  return { on, held, size, bind, done };
}
