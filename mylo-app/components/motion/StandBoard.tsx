'use client';

import '@/styles/world.css';
import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import Mylo from '@/components/mylo/Mylo';
import { DEFAULT_LOOK, type Look } from '@/lib/mylo';
import { Spring, calm, clamp, run } from '@/lib/core/spring';

/* The leaderboard as a place: everyone's Mylo stands on their own bar, last
   on the left, first on the right. Slide it and the view climbs with the bars;
   the one in the middle is in full colour, and the Mylos sway with the speed. */
export type Stander = { id: string; name: string; value: number; label: string; look?: Record<string, unknown> | null; me?: boolean };
const TONES = ['#8B5CF6', '#38BDF8', '#F5A524', '#17A36A', '#FF7A3D', '#7CC51B', '#F0428A', '#F26B5E', '#5B6CF0', '#14B8A6'];
const COLOURS = ['lilac', 'sky', 'butter', 'mint', 'peach', 'sage', 'blush', 'sand', 'cloud', 'gold'];
const hash = (s: string) => [...s].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);

/* `list` comes first to last. */
export default function StandBoard({ list, className = '' }: { list: Stander[]; className?: string }) {
  const box = useRef<HTMLDivElement>(null), world = useRef<HTMLDivElement>(null);
  const cols = useRef<(HTMLDivElement | null)[]>([]);
  const order = [...list].reverse();
  const key = order.map(p => `${p.id}:${p.value}`).join('|');
  const st = useRef<{ h: Spring[]; cam: Spring; lean: Spring; last: number; c: number; stop: (() => void) | null } | null>(null);
  const data = useRef(order);
  useLayoutEffect(() => { data.current = order; });

  const kick = useCallback(() => {
    const el = box.current, w = world.current; if (!el || !w) return;
    const s = (st.current ??= { h: [], cam: new Spring(0, 'standard', 0.2), lean: new Spring(0, 'expressive', 0.05), last: el.scrollLeft, c: 0, stop: null });
    const n = data.current.length;
    const top = Math.max(1, ...data.current.map(p => p.value));
    while (s.h.length < n) s.h.push(new Spring(0, 'expressive', 0.2));
    data.current.forEach((p, i) => { s.h[i].to = 44 + (i / Math.max(1, n - 1)) * 70 + (p.value / top) * 120; if (calm()) s.h[i].set(s.h[i].to); });
    s.stop?.();
    let quiet = 0;
    s.stop = run(dt => {
      const first = cols.current[0]; if (!first) return false;
      const step = first.offsetWidth, x = el.scrollLeft, v = (x - s.last) / Math.max(dt, 0.004); s.last = x;
      const c = clamp(x / step, 0, n - 1); s.c = c;
      let m = Math.abs(v) > 2;
      s.lean.to = calm() ? 0 : clamp(v / 90, -11, 11); m = s.lean.step(dt) || m;
      for (let i = 0; i < n; i++) m = s.h[i].step(dt) || m;
      const a = Math.floor(c), b = Math.min(n - 1, a + 1), hc = s.h[a].x + (s.h[b].x - s.h[a].x) * (c - a);
      s.cam.to = hc; if (calm()) s.cam.set(hc); m = s.cam.step(dt) || m;
      w.style.transform = `translate3d(0,${(s.cam.x - 150).toFixed(1)}px,0)`;
      for (let i = 0; i < n; i++) {
        const col = cols.current[i]; if (!col) continue;
        const f = clamp(1 - Math.abs(i - c), 0, 1), e = f * f * (3 - 2 * f);
        col.style.setProperty('--h', `${s.h[i].x.toFixed(1)}px`); col.style.setProperty('--f', e.toFixed(3));
        const my = col.firstElementChild as HTMLElement;
        my.style.transform = `translate3d(0,${(-s.h[i].x).toFixed(1)}px,0) rotate(${(-s.lean.x * (0.7 + (i % 3) * 0.25)).toFixed(2)}deg) scale(${(0.8 + 0.24 * e + Math.min(0.05, Math.abs(s.h[i].v) / 4000)).toFixed(3)},${(0.8 + 0.24 * e).toFixed(3)})`;
      }
      quiet = m ? 0 : quiet + 1;
      return quiet < 6;
    });
  }, []);

  // Start on you (or the leader), climbing up from the ground.
  useLayoutEffect(() => {
    const el = box.current, first = cols.current[0]; if (!el || !first) return;
    const me = data.current.findIndex(p => p.me);
    el.scrollLeft = first.offsetWidth * (me < 0 ? data.current.length - 1 : me);
    kick();
  // Only when the people or their order change.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order.map(p => p.id).join('|')]);
  useEffect(() => { kick(); }, [key, kick]);
  useEffect(() => {
    const ro = new ResizeObserver(() => kick()); if (box.current) ro.observe(box.current);
    return () => { ro.disconnect(); st.current?.stop?.(); };
  }, [kick]);
  const to = (i: number) => box.current?.scrollTo({ left: (cols.current[0]?.offsetWidth ?? 0) * i, behavior: calm() ? 'auto' : 'smooth' });

  return (
    <div className={`sb ${className}`}>
      <span className="sb-sky" aria-hidden><i /><i /><i /></span>
      <div ref={box} className="sb-scroll" onScroll={kick} tabIndex={0} role="list" aria-label="Leaderboard">
        <div ref={world} className="sb-world">
          {order.map((p, i) => {
            const place = order.length - i, k = hash(p.id);
            const look = { ...DEFAULT_LOOK, ...(p.look ?? { colour: COLOURS[k % COLOURS.length] }) } as Look;
            return (
              <div key={p.id} ref={el => { cols.current[i] = el; }} className={`sb-col${p.me ? ' is-me' : ''}`} role="listitem" aria-label={`${place}. ${p.name}, ${p.label}`} style={{ ['--t' as string]: TONES[p.me ? 5 : k % TONES.length], ['--bl' as string]: `${(k % 30) / 10}s` }} onClick={() => to(i)}>
                <div className="sb-who"><span className="sb-mylo"><Mylo look={look} shadow={false} /></span><span className="sb-name">{p.name}</span></div>
                <div className="sb-bar"><span className="sb-fill" /><b>{place}</b><small>{p.label}</small></div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
