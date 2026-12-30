'use client';

import '@/styles/streak-hello.css';
import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import Mylo from '@/components/mylo/Mylo';
import { FLAME } from '@/components/rewards/draw';
import { useHydrated } from '@/lib/core/local';
import { iso, thisWeek, todayIso } from '@/lib/core/dates';
import { calm, tap } from '@/lib/core/spring';
import { checkinDays, useMeta, useStreak } from '@/lib/goals';
import { useStore } from '@/lib/goals/store';
import { useLook } from '@/lib/mylo';

/* The first thing you see each day: your Mylo hops in under your flame, the
   number rolls up if you added a day since last time (+1), then the flame
   flies into the streak on Today and the screen opens behind it. Two and a
   half seconds, once a day, and a tap skips it. "+1" is only ever shown when
   the streak really grew. */
const KEY = 'mylo.streak.hello.v1', WHERE = ['/today', '/plan/morning'];
type Seen = { day: string; n: number };
const read = (): Seen | null => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } };
const keep = (s: Seen) => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode */ } };
const pill = () => [...document.querySelectorAll<HTMLElement>('.streak, .g-streak')].find(e => { const b = e.getBoundingClientRect(); return b.width > 0 && b.top >= 0 && b.top < innerHeight; });

export default function StreakHello() {
  const ready = useHydrated(), path = usePathname(), n = useStreak();
  const { items } = useStore();
  const [show, setShow] = useState<{ n: number; up: boolean } | null>(null);
  const [day, setDay] = useState('');
  // Left open overnight, it says hello again in the morning.
  useEffect(() => { const f = () => { if (document.visibilityState === 'visible') setDay(todayIso()); }; f(); document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f); }, []);
  const some = items.length > 0;
  useEffect(() => {
    if (!ready || !day || !WHERE.includes(path)) return;
    const last = read(); if (last?.day === day) return;
    // Someone brand new meets Today first; their hello starts tomorrow.
    if (!some || (!last && n === 0)) { if (!some) return; keep({ day, n }); return; }
    keep({ day, n }); setShow({ n, up: n > (last?.n ?? n - 1) });
  }, [ready, day, path, some]); // eslint-disable-line react-hooks/exhaustive-deps
  return show ? <Hello n={show.n} up={show.up} onDone={() => setShow(null)} /> : null;
}

function Hello({ n, up, onDone }: { n: number; up: boolean; onDone: () => void }) {
  const [look] = useLook();
  const { items } = useStore();
  const { all } = useMeta();
  const root = useRef<HTMLDivElement>(null), fire = useRef<HTMLSpanElement>(null), veil = useRef<HTMLDivElement>(null), gone = useRef(false), end = useRef(onDone);
  useEffect(() => { end.current = onDone; });
  const [today] = useState(todayIso);
  const [week] = useState(() => { const days = new Set([...items.filter(i => i.done && i.doneAt).map(i => iso(new Date(i.doneAt!))), ...checkinDays(all)]); return thisWeek(new Date()).map(d => ({ id: iso(d), on: days.has(iso(d)) })); });
  const newest = up ? week.filter(d => d.on).at(-1)?.id : undefined, ticked = week.some(d => d.id === today && d.on);

  const leave = useCallback(() => {
    if (gone.current) return; gone.current = true;
    const el = root.current, f = fire.current, v = veil.current; if (!el || !f || !v) { end.current(); return; }
    el.classList.add('is-leaving');
    if (calm()) { el.animate({ opacity: [1, 0] }, { duration: 260, fill: 'forwards' }).finished.finally(() => end.current()); return; }
    const to = pill(), a = f.getBoundingClientRect(), b = to?.querySelector('img')?.getBoundingClientRect() ?? to?.getBoundingClientRect();
    const tx = b ? b.left + b.width / 2 : innerWidth / 2, ty = b ? b.top + b.height / 2 : -60, dx = tx - (a.left + a.width / 2), dy = ty - (a.top + a.height / 2), s = b ? 20 / a.width : .2;
    // A small dip first, then an arc into the corner.
    const fly = f.animate([
      { transform: 'none', easing: 'cubic-bezier(.4,0,.6,1)' },
      { transform: 'translate(0, 14px) scale(1.06, .94)', offset: .2, easing: 'cubic-bezier(.5,0,.3,1)' },
      { transform: `translate(${dx * .4}px, ${dy * .82}px) scale(${.45 + s * .5}) rotate(14deg)`, offset: .66, easing: 'cubic-bezier(.3,0,.5,1)' },
      { transform: `translate(${dx}px, ${dy}px) scale(${s})` }], { duration: 620, fill: 'forwards' });
    v.animate({ clipPath: [`circle(150% at ${tx}px ${ty}px)`, `circle(0% at ${tx}px ${ty}px)`] }, { duration: 560, delay: 130, easing: 'cubic-bezier(.6,0,.2,1)', fill: 'forwards' });
    fly.finished.then(() => { tap(14); to?.animate([{ transform: 'none' }, { transform: 'scale(1.22)', offset: .35 }, { transform: 'scale(.96)', offset: .7 }, { transform: 'none' }], { duration: 420, easing: 'ease-out' }); }).catch(() => {}).finally(() => end.current());
  }, []);
  useEffect(() => { const a = setTimeout(() => { if (up) tap(18); }, 820), t = setTimeout(leave, calm() ? 1300 : up ? 2150 : 1800); return () => { clearTimeout(a); clearTimeout(t); }; }, [leave, up]);

  const was = String(n - 1).padStart(String(n).length, ' '), now = String(n);
  return (
    <div ref={root} className={`sh${up ? ' is-up' : ''}${n ? '' : ' is-cold'}`} onPointerDown={leave} role="status" aria-label={n ? `${n} day streak` : 'No streak yet'}>
      <div ref={veil} className="sh-veil" />
      <div className="sh-in" aria-hidden>
        <div className="sh-top">
          <span ref={fire} className="sh-fire"><svg viewBox="0 0 48 48"><defs><linearGradient id="sh-g" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#FFC23D" /><stop offset=".55" stopColor="#FF8A1F" /><stop offset="1" stopColor="#F4511E" /></linearGradient></defs><path className="sh-out" d={FLAME} fill={n ? 'url(#sh-g)' : undefined} /><path className="sh-core" d="M24 24c4.800 4 7.200 7.700 7.200 11.800 0 4.300-2.600 6.700-7.200 6.700s-7.200-2.400-7.200-6.700C16.800 31.700 19.200 28 24 24Z" /></svg></span>
          {up && <b className="sh-plus">+1</b>}
          {up && Array.from({ length: 8 }, (_, i) => <i key={i} className="sh-spark" style={{ ['--a' as string]: `${i * 45 + 12}deg` }} />)}
          <span className="sh-mylo"><Mylo look={look.style ? look : { ...look, eyes: null, mouth: null, face: n ? 'laugh' : look.face }} size={112} /></span>
        </div>
        <p className="sh-n">{[...now].map((c, i) => up && c !== was[i] ? <span key={i} className="sh-roll"><i><span>{was[i] === ' ' ? '\u00a0' : was[i]}</span><span>{c}</span></i></span> : <span key={i}>{c}</span>)}</p>
        <p className="sh-l">{n ? 'day streak' : 'Tick one thing to light it'}</p>
        {n > 0 && <div className="sh-week">{week.map((d, i) => <span key={d.id} className={`${d.on ? 'is-on' : ''}${d.id === newest ? ' is-new' : ''}${d.id === today && !d.on ? ' is-today' : ''}`}><i>{d.on && <svg viewBox="0 0 24 24"><path d="m6 12.500 4 4 8-9" /></svg>}</i>{'MTWTFSS'[i]}</span>)}</div>}
        {n > 0 && !ticked && <p className="sh-hint">One tick today makes it {n + 1}</p>}
      </div>
    </div>
  );
}
