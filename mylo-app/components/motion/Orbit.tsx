'use client';

import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef } from 'react';
import { LENS, ORBIT, Spring, calm, clamp, run, tap } from '@/lib/core/spring';

/* Things on an invisible drum. In 'orbit' the one in front faces you and the
   rest turn away, smaller and further back; it follows the finger, keeps the
   speed of a flick and settles on the nearest one. In 'grid' the same things
   (never remounted) glide into a honeycomb and swell under the finger like a
   lens. Going between the two can be turned round half way. */
export type OrbitItem = { id: string; node: React.ReactNode; label: string; dim?: boolean };
export type OrbitHandle = { go: (i: number) => void; rect: (i: number) => DOMRect | null; el: (i: number) => HTMLElement | null };

export default function Orbit({ items, index, onIndex, mode = 'orbit', onPick, height, itemSize = ORBIT.item, aspect = 1, handle, className = '' }: {
  items: OrbitItem[]; index: number; onIndex: (i: number) => void; mode?: 'orbit' | 'grid'; onPick?: (i: number) => void;
  /* Stage height as a share of its width. */
  height?: number; itemSize?: number; aspect?: number; handle?: React.Ref<OrbitHandle>; className?: string;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const els = useRef<(HTMLButtonElement | null)[]>([]);
  const n = items.length;
  const loops = n >= 6;
  const slots = Math.max(n, 7);
  const st = useRef<{ q: Spring; p: Spring; lens: Spring; w: number; h: number; px: number; py: number; s: Spring[]; dx: Spring[]; dy: Spring[]; tilt: Spring[]; front: number; stop: (() => void) | null } | null>(null);
  const live = useRef({ mode, onIndex, onPick, index, n, loops, slots, itemSize });
  useLayoutEffect(() => { live.current = { mode, onIndex, onPick, index, n, loops, slots, itemSize }; });

  const boot = () => (st.current ??= {
    q: new Spring(index, 'standard', 0.0005), p: new Spring(mode === 'grid' ? 1 : 0, 'standard', 0.0005), lens: new Spring(0, 'responsive', 0.002), w: 350, h: 300, px: 0, py: 0,
    s: items.map(() => new Spring(1, 'responsive', 0.001)), dx: items.map(() => new Spring(0, 'responsive', 0.05)), dy: items.map(() => new Spring(0, 'responsive', 0.05)),
    tilt: items.map(() => new Spring(0, 'expressive', 0.05)), front: index, stop: null
  });

  /* Where each thing rests in the honeycomb: two, one, two, one. */
  const cell = useCallback((i: number, w: number, h: number) => {
    const row3 = Math.floor(i / 3) * 2 + (i % 3 === 2 ? 1 : 0);
    const rows = Math.floor((live.current.n - 1) / 3) * 2 + ((live.current.n - 1) % 3 === 2 ? 2 : 1);
    const stepY = Math.min(w * 0.215, (h - w * 0.32) / Math.max(1, rows - 1));
    const x = i % 3 === 2 ? 0 : i % 3 === 0 ? -w * 0.31 : w * 0.31;
    return { x, y: (row3 - (rows - 1) / 2) * stepY };
  }, []);

  const paint = useCallback(() => {
    const s = st.current; if (!s) return;
    const { n, loops, slots } = live.current;
    const { w, h } = s, R = w * ORBIT.radius, D = w * ORBIT.camera, p = s.p.x;
    const front = Math.round(s.q.x);
    for (let i = 0; i < n; i++) {
      const el = els.current[i]; if (!el) continue;
      let d = i - s.q.x;
      if (loops) d = ((d + n / 2) % n + n) % n - n / 2;
      const th = clamp((2 * Math.PI * d) / slots, -Math.PI, Math.PI);
      const x = R * Math.sin(th), z = R * (Math.cos(th) - 1), k = D / (D - z * 2.1);
      const ox = x * k * 0.92, oy = -h * 0.02 + (1 - Math.cos(th)) * h * 0.02, os = k * (0.62 + 0.38 * Math.max(0, Math.cos(th)));
      const show = clamp((Math.cos(th) + 0.3) / 0.6, 0, 1);
      const g = cell(i, w, h);
      const gs = 0.6 * s.s[i].x;
      const edge = w * 0.5 - w * live.current.itemSize * gs * 0.5 - 6, gx = clamp(g.x + s.dx[i].x, -edge, edge);
      const sx = ox + (gx - ox) * p, sy = oy + (g.y + s.dy[i].x - oy) * p, sc = os + (gs - os) * p;
      // Past side-on a face would read backwards, so it stops turning there.
      const ry = clamp((th * 180) / Math.PI, -74, 74) * (1 - p) + s.tilt[i].x;
      el.style.transform = `translate3d(${sx.toFixed(2)}px,${sy.toFixed(2)}px,0) perspective(${(w * 1.6).toFixed(0)}px) rotateY(${ry.toFixed(2)}deg) scale(${sc.toFixed(4)})`;
      el.style.opacity = (show + (1 - show) * p).toFixed(3);
      el.style.zIndex = String(Math.round((1 - p) * (Math.cos(th) + 1) * 100 + p * s.s[i].x * 100));
      el.style.visibility = show < 0.01 && p < 0.05 ? 'hidden' : 'visible';
      el.dataset.front = String(p < 0.5 && Math.abs(d) < 0.5);
    }
    const at = loops ? ((front % n) + n) % n : clamp(front, 0, n - 1);
    if (at !== s.front) { s.front = at; if (p < 0.5) { tap(4); live.current.onIndex(at); } }
  }, [cell]);

  const kick = useCallback(() => {
    const s = st.current; if (!s) return;
    s.stop?.();
    s.stop = run(dt => {
      const { n } = live.current;
      let on = s.q.step(dt); on = s.p.step(dt) || on; on = s.lens.step(dt) || on;
      const sig = s.w * LENS.sigma, cap = s.w * LENS.maxShift;
      for (let i = 0; i < n; i++) {
        const c = cell(i, s.w, s.h), dx = c.x - s.px, dy = c.y - s.py, d = Math.hypot(dx, dy) || 0.001;
        const f = Math.exp(-(d * d) / (2 * sig * sig));
        s.s[i].to = 1 + (LENS.rest + LENS.gain * f - 1) * s.lens.x;
        // Neighbours make room: pushed away most at the lens's edge, never far.
        const push = cap * Math.exp(-((d - sig * 1.5) ** 2) / (2 * (sig * 0.8) ** 2)) * s.lens.x;
        s.dx[i].to = (dx / d) * push; s.dy[i].to = (dy / d) * push;
        on = s.s[i].step(dt) || on; on = s.dx[i].step(dt) || on; on = s.dy[i].step(dt) || on; on = s.tilt[i].step(dt) || on;
      }
      paint();
      return on;
    });
  }, [cell, paint]);

  useLayoutEffect(() => {
    const el = stage.current!, s = boot();
    const fit = () => { s.w = el.clientWidth || 350; s.h = el.clientHeight || 300; paint(); };
    fit();
    const ro = new ResizeObserver(fit); ro.observe(el);
    return () => { ro.disconnect(); s.stop?.(); };
  // The springs are made once and live as long as the screen.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paint]);

  useEffect(() => { const s = st.current; if (!s) return; s.p.to = mode === 'grid' ? 1 : 0; if (mode === 'orbit') s.lens.to = 0; if (calm()) { s.p.set(s.p.to); } kick(); }, [mode, kick]);
  const near = (i: number) => { const s = st.current!; const { n, loops } = live.current; if (!loops) return i; const base = Math.round(s.q.to); return base + (((i - base) % n + n + n / 2) % n) - n / 2; };
  useEffect(() => {
    const s = st.current; if (!s || s.front === index) return;
    s.front = index; s.q.to = near(index); if (calm()) s.q.set(s.q.to); kick();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, kick]);
  useImperativeHandle(handle, () => ({
    go: i => { const s = st.current!; s.q.to = near(i); kick(); },
    rect: i => els.current[i]?.firstElementChild?.getBoundingClientRect() ?? null,
    el: i => (els.current[i]?.firstElementChild as HTMLElement) ?? null
  }));

  /* The finger. */
  const g = useRef<{ x: number; y: number; q: number; vx: number; lx: number; lt: number; moved: boolean; axis: '' | 'x' | 'y'; id: number } | null>(null);
  const swallow = useRef(false);
  const at = (e: React.PointerEvent) => { const r = stage.current!.getBoundingClientRect(); const s = st.current!; s.px = e.clientX - r.left - r.width / 2; s.py = e.clientY - r.top - r.height / 2; };
  const down = (e: React.PointerEvent) => {
    const s = st.current!; if (e.button) return;
    g.current = { x: e.clientX, y: e.clientY, q: s.q.x, vx: 0, lx: e.clientX, lt: e.timeStamp, moved: false, axis: '', id: e.pointerId };
    swallow.current = false;
    if (live.current.mode === 'grid') { at(e); s.lens.to = 1; kick(); } else { s.q.to = s.q.x; s.q.v = 0; }
  };
  const move = (e: React.PointerEvent) => {
    const d = g.current; if (!d) return; const s = st.current!;
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (!d.axis && Math.hypot(dx, dy) > 6) { d.axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y'; d.moved = true; swallow.current = true; if (live.current.mode === 'grid' || d.axis === 'x') { try { stage.current!.setPointerCapture(d.id); } catch { /* gone */ } } }
    if (live.current.mode === 'grid') { at(e); kick(); return; }
    if (d.axis !== 'x') return;
    const per = s.w * ORBIT.dragPerItem, dt = Math.max(1, e.timeStamp - d.lt);
    d.vx = d.vx * 0.6 + ((e.clientX - d.lx) / dt) * 1000 * 0.4; d.lx = e.clientX; d.lt = e.timeStamp;
    let q = d.q - dx / per;
    const { n, loops } = live.current;
    if (!loops) q = q < 0 ? q * 0.35 : q > n - 1 ? n - 1 + (q - n + 1) * 0.35 : q;
    s.q.x = s.q.to = q; s.q.v = 0; paint();
  };
  const up = (e: React.PointerEvent) => {
    const d = g.current; g.current = null; if (!d) return; const s = st.current!;
    if (live.current.mode === 'grid') { s.lens.to = 0; kick(); return; }
    if (d.axis !== 'x') { s.q.to = Math.round(s.q.x); kick(); return; }
    const per = s.w * ORBIT.dragPerItem, v = e.timeStamp - d.lt > 80 ? 0 : -d.vx / per, from = Math.round(d.q);
    let t = Math.round(s.q.x + v * ORBIT.predict);
    t = clamp(t, from - ORBIT.maxFlick, from + ORBIT.maxFlick);
    const { n, loops } = live.current; if (!loops) t = clamp(t, 0, n - 1);
    s.q.v = clamp(v, -14, 14); s.q.to = t; kick();
  };
  const click = (i: number) => {
    if (swallow.current) { swallow.current = false; return; }
    const s = st.current!;
    if (live.current.mode === 'orbit' && i !== s.front) { s.q.to = near(i); kick(); return; }
    // A little spin on the one you touch.
    if (!calm()) { s.tilt[i].v = 420; kick(); }
    tap(); live.current.onPick?.(i);
  };

  return (
    <div ref={stage} className={`orb ${mode === 'grid' ? 'is-grid' : 'is-orbit'} ${className}`} style={{ aspectRatio: `1 / ${height ?? (mode === 'grid' ? 1.24 : 0.7)}`, ['--orb-item' as string]: `${itemSize * 100}%`, ['--orb-ar' as string]: aspect }}
         onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
         onKeyDown={e => { if (e.key === 'ArrowRight') onIndex((index + 1) % n); if (e.key === 'ArrowLeft') onIndex((index - 1 + n) % n); }}>
      {items.map((it, i) => (
        <button key={it.id} ref={el => { els.current[i] = el; }} type="button" className={`orb-it${it.dim ? ' is-dim' : ''}`} aria-label={it.label} aria-current={i === index ? 'true' : undefined}
                tabIndex={i === index || mode === 'grid' ? 0 : -1} draggable={false} onClick={() => click(i)}>{it.node}</button>
      ))}
    </div>
  );
}
