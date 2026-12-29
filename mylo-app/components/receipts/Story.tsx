'use client';

import '@/styles/receipts.css';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Count from '@/components/motion/Count';
import { canGoBack, goBack } from '@/components/shell/NavMotion';
import Mylo from '@/components/mylo/Mylo';
import { iso } from '@/lib/core/dates';
import { MONTHS, longOpen, num, receiptOf, useReceiptData, yearStory } from '@/lib/goals/receipts';
import { useLook, type Look } from '@/lib/mylo';
import { calm, tap } from '@/lib/core/spring';
import { Paper, useKit } from './Paper';

/* The long receipt as story cards (Figma "Year · 1" to "8"). Tap the right to
   go on, the left to go back, hold to stop. A card with nothing true to say is
   left out. */
const STAY = 6200;
type Card = { id: string; bg: string; dark?: boolean; stay?: number; body: React.ReactNode };

function Clock({ hour }: { hour: number }) {
  return (
    <svg viewBox="0 0 300 330" className="ys-clock" aria-hidden>
      <g className="ys-bells"><circle cx="82" cy="70" r="44" fill="#F5B03A" stroke="#fff" strokeWidth="8" /><circle cx="218" cy="70" r="44" fill="#F5B03A" stroke="#fff" strokeWidth="8" /><path d="m84 268-26 40M216 268l26 40" stroke="#fff" strokeWidth="30" strokeLinecap="round" /><path d="m84 268-26 40M216 268l26 40" stroke="#B93A30" strokeWidth="16" strokeLinecap="round" />
        <circle cx="150" cy="176" r="122" fill="#C8443A" stroke="#fff" strokeWidth="8" /><circle cx="150" cy="176" r="98" fill="#fff" />
        {Array.from({ length: 12 }, (_, i) => <path key={i} d="M150 90v13" stroke="#111114" strokeWidth={i % 3 ? 4 : 7} strokeLinecap="round" transform={`rotate(${i * 30} 150 176)`} />)}
        <g className="ys-min"><path d="M150 176V104" stroke="#111114" strokeWidth="7" strokeLinecap="round" /></g><g className="ys-hr" style={{ ['--h' as string]: `${360 + (hour % 12) * 30}deg` }}><path d="M150 176v-46" stroke="#111114" strokeWidth="10" strokeLinecap="round" /></g><circle cx="150" cy="176" r="9" fill="#E8574A" /></g>
    </svg>
  );
}

export default function YearCards() {
  const params = useSearchParams(), router = useRouter();
  const now = new Date().getFullYear(), asked = Number(params.get('year')) || now;
  const year = longOpen(asked) && asked <= now ? asked : now - 1;
  const data = useReceiptData();
  const [look] = useLook();
  const kit = useKit();
  const [at, setAt] = useState(0), [hold, setHold] = useState(false);
  const down = useRef(0);
  const party: Look = useMemo(() => ({ ...look, eyes: null, mouth: null, face: 'laugh', outfit: 'party' }), [look]);
  const glad: Look = useMemo(() => ({ ...look, eyes: null, mouth: null, face: 'laugh' }), [look]);
  const paper = useMemo(() => (data ? receiptOf(data, 'year', String(year)) : null), [data, year]);

  const cards = useMemo<Card[]>(() => {
    if (!data || !paper) return [];
    const y = yearStory(data, year), hi = Math.max(1, ...y.months), out: Card[] = [];
    out.push({ id: 'open', bg: '#111114', body: <><p className="ys-k is-mid">{year} is printed</p><h2 className="ys-t is-mid">Here’s the long receipt</h2><div className="ys-rise"><Mylo look={party} shadow={false} /></div></> });
    out.push({ id: 'days', bg: '#3A7BFF', body: <><p className="ys-n"><Count to={y.days} /></p><h2 className="ys-t">{y.days === 1 ? 'day you showed up' : 'days you showed up'}</h2>
      <div className="ys-dots">{MONTHS.map((m, i) => <div key={m}><small>{m[0]}</small>{Array.from({ length: new Date(year, i + 1, 0).getDate() }, (_, d) => <i key={d} className={y.dots.has(iso(new Date(year, i, d + 1))) ? 'is-on' : ''} style={{ ['--d' as string]: `${i * 60 + d * 14}ms` }} />)}</div>)}</div><p className="ys-foot">Every bright dot is a day you did something for yourself.</p></> });
    if (y.months.filter(Boolean).length > 1) out.push({ id: 'month', bg: '#F5B03A', dark: true, body: <><p className="ys-k">Your best month</p><h2 className="ys-n is-word">{MONTHS[y.best]}</h2><p className="ys-k">{y.months[y.best]} days out of {new Date(year, y.best + 1, 0).getDate()}.</p>
      <div className="ys-bars">{y.months.map((n, i) => <div key={i} className={i === y.best ? 'is-best' : ''}><i style={{ height: `${Math.max(3, n / hi * 100)}%`, ['--d' as string]: `${200 + i * 60}ms` }} /><small>{MONTHS[i][0]}</small></div>)}</div></> });
    if (y.goals.length) out.push({ id: 'goals', bg: '#23895A', body: <><p className="ys-n"><Count to={y.goals.length} /></p><h2 className="ys-t">{y.goals.length === 1 ? 'goal finished' : 'goals finished'}</h2><ul className="ys-goals">{y.goals.slice(0, 5).map((g, i) => <li key={i} style={{ ['--d' as string]: `${500 + i * 130}ms` }}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.600" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m5 13 4 4L19 7" pathLength={1} /></svg><span>{g}</span></li>)}</ul>
      <div className="ys-peak"><svg viewBox="0 0 300 240" aria-hidden><path d="M8 236 118 70c12-18 36-18 48 0l126 166Z" fill="#1A6B45" stroke="#fff" strokeWidth="9" strokeLinejoin="round" /><path d="m96 104 22-34c12-18 36-18 48 0l24 34-22 16-22-14-24 18-22-18Z" fill="#fff" /><g className="ys-flag"><path d="M142 60V4" stroke="#fff" strokeWidth="8" strokeLinecap="round" /><path d="m146 6 46 16-46 18Z" fill="#E8574A" stroke="#fff" strokeWidth="5" strokeLinejoin="round" /></g></svg><span><Mylo look={glad} shadow={false} /></span></div></> });
    if (y.together > 1) out.push({ id: 'people', bg: '#7C4DEB', body: <><p className="ys-n"><Count to={y.together} /></p><h2 className="ys-t">things done with your people</h2><div className="ys-gang">{([['sky', 'wink'], ['', 'laugh'], ['peach', 'love']] as const).map(([c, f], i) => <span key={i} style={{ ['--d' as string]: `${300 + i * 130}ms` }}><Mylo look={c ? { ...look, style: null, skin: null, outfit: null, extras: [], eyes: null, mouth: null, colour: c, face: f } : glad} /></span>)}</div></> });
    if (y.hour !== null && y.ticks > 4) out.push({ id: 'time', bg: '#C8443A', body: <><p className="ys-k">Most ticks happened around</p><h2 className="ys-n is-word">{((y.hour + 11) % 12) + 1} {y.hour < 12 ? 'am' : 'pm'}</h2><p className="ys-k">{y.hour < 4 ? 'Long after everyone is asleep.' : y.hour < 8 ? 'So you are an early one.' : y.hour < 12 ? 'Mornings are your time.' : y.hour < 17 ? 'Right in the middle of the day.' : 'You finish strong.'}</p><Clock hour={y.hour} /></> });
    if (y.top[0]?.n > 1) out.push({ id: 'most', bg: '#FFFFFF', dark: true, body: <><p className="ys-k">You did this more than anything</p><h2 className="ys-n is-word">{y.top[0].title}</h2><ol className="ys-top">{y.top.map((t, i) => <li key={i} style={{ ['--d' as string]: `${350 + i * 110}ms` }}><small>{i + 1}</small><span>{t.title}</span><b>{num(t.n)}</b></li>)}</ol><div className="ys-hop"><Mylo look={glad} /></div></> });
    out.push({ id: 'paper', bg: '#111114', stay: 0, body: <><div className="ys-paper"><Paper r={paper} kit={kit} print /></div><button type="button" className="ys-btn" onPointerUp={e => e.stopPropagation()} onClick={() => router.push(`/receipts/year/${year}`)}>Share it</button></> });
    return out;
  }, [data, paper, year, party, glad, look, kit, router]);

  const n = cards.length;
  const go = useCallback((d: number) => { tap(); setAt(i => Math.max(0, Math.min(n - 1, i + d))); }, [n]);
  const leave = () => (canGoBack() ? goBack(router) : router.replace('/receipts'));
  const cur = cards[at];
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); if (e.key === 'Escape') router.replace('/receipts'); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [go, router]);
  if (!data) return <main className="ys no-tabs" aria-busy="true" />;
  if (!cur) return <main className="screen on-desk rc"><p className="rc-none">There is nothing on your {year} receipt yet. Tick something and come back.</p></main>;
  return (
    <main className={`ys no-tabs${cur.dark ? ' is-dark' : ''}${hold ? ' is-held' : ''}`} style={{ background: cur.bg }}>
      <div className="ys-in">
        <div className="ys-prog" aria-label={`Card ${at + 1} of ${n}`}>{cards.map((c, i) => <span key={c.id} className={i < at ? 'is-past' : ''}>{i === at && <i key={at} style={{ animationDuration: `${c.stay ?? STAY}ms`, animationName: c.stay === 0 || calm() ? 'none' : undefined, transform: c.stay === 0 || calm() ? 'none' : undefined }} onAnimationEnd={() => go(1)} />}</span>)}</div>
        <header className="ys-head"><b>mylo</b><button type="button" aria-label="Close" onClick={leave}><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M18 6 6 18M6 6l12 12" /></svg></button></header>
        <section key={cur.id} className={`ys-card is-${cur.id}`} aria-live="polite"
                 onPointerDown={() => { down.current = performance.now(); setHold(true); }} onPointerCancel={() => setHold(false)} onPointerLeave={() => setHold(false)}
                 onPointerUp={e => { setHold(false); if (performance.now() - down.current > 320) return; const b = e.currentTarget.getBoundingClientRect(); go(e.clientX - b.left < b.width * .32 ? -1 : 1); }}>{cur.body}</section>
      </div>
    </main>
  );
}
