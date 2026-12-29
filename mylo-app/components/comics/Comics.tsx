'use client';

import '@/styles/soon3.css';
import '@/styles/store.css';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import ShareSheet from '@/components/apps/mini/ShareSheet';
import ScreenHeader from '@/components/ui/ScreenHeader';
import { useLocal } from '@/lib/core/local';
import { CHAPTERS, isOut, nextFriday, page } from '@/lib/comics';

const READ = 'mylo.comics.read.v1';
/* The shelf: this week's chapter, what comes next, and every one so far. */
export default function Comics() {
  const [read] = useLocal<Record<string, number>>(READ, {});
  const list = CHAPTERS.filter(c => isOut(c)).sort((a, b) => b.n - a.n), top = list[0];
  if (!top) return <main className="screen on-desk st2"><ScreenHeader title="Comics" fallback="/apps" /><p className="st2-p">The first chapter is on its way.</p></main>;
  const at = read[top.n] ?? 0;
  return (
    <main className="screen on-desk st2 st3 cm">
      <ScreenHeader title="Comics" fallback="/apps" />
      <Link href={`/comics/${top.n}`} className="cm-top"><img src={page(top.n, 0)} alt={`Cover of chapter ${top.n}, ${top.title}`} /><span><small>Chapter {top.n}</small><b>{top.title}</b><p>{top.line}</p><em>{at >= top.pages - 1 ? 'Read it again' : at > 0 ? `Carry on, page ${at + 1}` : 'Read'}</em></span></Link>
      <section className="cm-next"><b>Next chapter</b><p>{nextFriday().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}. A new one every Friday.</p></section>
      {list.length > 1 && <section><h2>All chapters</h2><div className="cm-all">{list.map(c => <Link key={c.n} href={`/comics/${c.n}`}><img src={page(c.n, 0)} alt="" loading="lazy" /><b>{c.n}. {c.title}</b></Link>)}</div></section>}
    </main>
  );
}

/* The reader. One page at a time, right to left: swipe right, tap the left
   half, or press the left arrow to go on. */
export function Reader({ n }: { n: number }) {
  const c = CHAPTERS.find(x => x.n === n && isOut(x));
  const [read, setRead] = useLocal<Record<string, number>>(READ, {});
  const [at, setAt] = useState(0), [bars, setBars] = useState(true), [hint, setHint] = useState(true), [send, setSend] = useState(false);
  const box = useRef<HTMLDivElement>(null), from = useRef<{ x: number; y: number } | null>(null), pages = c?.pages ?? 0;
  const go = (i: number) => { const el = box.current; if (!el) return; const t = Math.max(0, Math.min(pages, i)); (el.children[t] as HTMLElement).scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth', inline: 'center', block: 'nearest' }); };
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'ArrowLeft' || e.key === ' ') { e.preventDefault(); go(at + 1); } if (e.key === 'ArrowRight') go(at - 1); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); });
  const been = read[n] ?? 0;
  useEffect(() => { if (at > been) setRead(r => ({ ...r, [n]: at })); }, [at, n, been, setRead]);
  if (!c) return <main className="screen on-desk st2"><ScreenHeader title="Comics" fallback="/comics" /><p className="st2-p">That chapter isn&rsquo;t out yet.</p><Link className="st2-btn" href="/comics">See the ones that are</Link></main>;
  const share = () => setSend(true);
  return (
    <main className={`cr${bars ? ' is-bars' : ''}`}>
      <header><Link href="/comics" aria-label="Back to comics" className="cr-round"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18M6 6l12 12" /></svg></Link><span><b>{c.title}</b><small>{at < pages ? `Page ${at + 1} of ${pages}` : 'The end'}</small></span><button type="button" className="cr-round" aria-label="Share this chapter" onClick={share}><svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.600 13.500 6.800 4M15.400 6.500l-6.800 4" /></svg></button></header>
      <div className="cr-pages" dir="rtl" ref={box} onScroll={e => { const el = e.currentTarget; const i = Math.round(Math.abs(el.scrollLeft) / Math.max(1, el.clientWidth)); setAt(i); if (i > 0) setHint(false); }}
           onPointerDown={e => { from.current = { x: e.clientX, y: e.clientY }; }} onPointerUp={e => { const f = from.current; from.current = null; if (!f || Math.hypot(e.clientX - f.x, e.clientY - f.y) > 8 || (e.target as HTMLElement).closest('a,button')) return; const x = e.clientX / window.innerWidth; if (x < 0.34) go(at + 1); else if (x > 0.66) go(at - 1); else setBars(b => !b); }}>
        {Array.from({ length: pages }, (_, i) => <section key={i}><img src={page(n, i)} alt={`Page ${i + 1}`} draggable={false} loading={i > 2 ? 'lazy' : 'eager'} /></section>)}
        <section className="cr-end"><div dir="ltr"><h2>That is chapter {n}</h2><p>The next one is out on {nextFriday().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}.</p><button type="button" className="st2-btn" onClick={share}>Send it to a friend</button><button type="button" className="st2-btn is-soft" onClick={() => go(0)}>Read it again</button><Link href="/comics" className="st2-link">All chapters</Link></div></section>
      </div>
      {hint && at === 0 && <p className="cr-hint" role="note"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M19 12H5M12 19l-7-7 7-7" /></svg>Swipe this way. It reads right to left</p>}
      <div className="cr-bar" aria-hidden><i style={{ width: `${(Math.min(at, pages) / pages) * 100}%` }} /></div>
      <div className="cr-sheet"><ShareSheet open={send} onClose={() => setSend(false)} title="Send this chapter" sub="It opens on page one for them." text={`Read this one. ${c.title}, chapter ${n} of Mylo Comics: ${typeof window === 'undefined' ? 'https://app.staymylo.com' : window.location.origin}/comics/${n}`} /></div>
    </main>
  );
}
