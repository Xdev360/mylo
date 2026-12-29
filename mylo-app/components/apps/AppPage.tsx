'use client';

import '@/styles/home.css';
import '@/styles/store.css';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import ScreenHeader from '@/components/ui/ScreenHeader';
import { STORE, storeApp, type StoreApp } from '@/lib/apps/catalogue';
import { remind, useUnlocks } from '@/lib/apps/unlocks';
import CodeSheet from './CodeSheet';
import { GlassIcon, TONE } from './GlassIcon';
import { Chip } from './Store';
import { useRemoved } from './useRemoved';

const KIND: Record<StoreApp['shelf'], string> = { together: 'Together', focus: 'Lock in', move: 'Move', play: 'Play' };
/* Mylo's own pages, where codes are posted. Fill these in and they show. */
const PAGES: [string, string][] = [];

/* The pictures slide by themselves until you touch them. */
function Preview({ a }: { a: StoreApp }) {
  const box = useRef<HTMLDivElement>(null), held = useRef(false);
  const n = a.shots ?? 0, pics = [...(a.art ? [{ src: a.art, art: true }] : []), ...Array.from({ length: n }, (_, i) => ({ src: `/store/${a.id}-${i + 1}.webp`, art: false }))];
  const [at, setAt] = useState(0);
  useEffect(() => {
    if (pics.length < 2 || window.matchMedia('(prefers-reduced-motion:reduce)').matches) return;
    const t = setInterval(() => { const el = box.current; if (!el || held.current || document.hidden) return; const w = (el.children[1] as HTMLElement).offsetLeft - (el.children[0] as HTMLElement).offsetLeft, end = el.scrollLeft + el.clientWidth >= el.scrollWidth - 8; el.scrollTo({ left: end ? 0 : el.scrollLeft + w, behavior: 'smooth' }); }, 3200);
    return () => clearInterval(t);
  }, [pics.length]);
  if (!pics.length) return null;
  return <section aria-label="Preview"><h2>Preview</h2>
    <div className="st3-shots" ref={box} onPointerDown={() => { held.current = true; }} onScroll={e => { const el = e.currentTarget, w = pics.length > 1 ? (el.children[1] as HTMLElement).offsetLeft - (el.children[0] as HTMLElement).offsetLeft : 1; setAt(Math.min(pics.length - 1, Math.round(el.scrollLeft / w))); }}>
      {pics.map((p, i) => <span key={p.src} className={p.art ? `is-art${a.tint ? ' is-cut' : ''}` : a.wide && p.src.endsWith('-1.webp') ? 'is-wide' : ''} style={{ ['--p' as string]: a.tint ?? TONE[a.id] }}><img src={p.src} alt={`${a.title}, picture ${i + 1}`} loading={i > 1 ? 'lazy' : 'eager'} /></span>)}
    </div>
    {pics.length > 1 && <div className="st3-dots" aria-hidden>{pics.map((p, i) => <i key={p.src} className={i === at ? 'is-on' : ''} />)}</div>}
  </section>;
}

/* One app in the Store: what it is, what it looks like, and what stands
   between you and it. Also what you see when you open an app you don't have. */
export default function AppPage({ id, onIn }: { id: string; onIn?: () => void }) {
  const a = storeApp(id);
  const { has, known, outOf, saved, ember, xp, reminded, signedIn } = useUnlocks();
  const { removed, remove, putBack } = useRemoved();
  const q = useSearchParams();
  const [asking, setAsking] = useState(!!q.get('code'));
  const [bad, setBad] = useState(false);
  if (!a || (outOf(a.id) === 'hidden' && !has(a.id))) return <main className="screen on-desk st2"><ScreenHeader title="Store" fallback="/store" /><p className="st2-p">That app isn&rsquo;t here.</p></main>;
  const mine = has(a.id), out = outOf(a.id), kept = saved(a.id), off = removed.includes(a.id), told = reminded.includes(a.id), shut = !mine && out !== 'code';
  const near = STORE.filter(x => x.id !== a.id && (x.shelf === a.shelf || x.shelf === 'focus') && outOf(x.id) !== 'hidden').slice(0, 2);
  const facts: [string, string, string][] = [['Opens with', mine ? 'Yours' : out === 'code' ? 'A code' : out === 'phone' ? 'Phone app' : 'A code', mine ? 'On your Apps' : 'From our posts'], ['Level', 'Ember', '500 XP'], ['Kind', KIND[a.shelf], a.group ? 'With friends' : 'On your own']];
  if (out === 'phone' && !mine) facts[0][2] = 'On the App Store';
  if (out === 'open') { facts[0] = ['Opens with', 'Nothing', 'It is yours']; facts[1] = ['Level', 'Any', 'No XP needed']; }
  const ask = async () => { setBad(false); if (!(await remind(a.id, !told))) setBad(true); };
  return (
    <main className="screen on-desk st2 st3" style={{ ['--t' as string]: TONE[a.id] }}>
      <ScreenHeader fallback="/store" />
      <div className="st2-head"><GlassIcon id={a.id} size={104} bold /><div><h1>{a.title}</h1><p>{a.tag}</p>{known && (mine ? <Link href={a.href} className="st2-now" onClick={() => putBack(a.id)}>Open</Link> : <Chip has={false} out={out} saved={kept} />)}</div></div>
      <dl className="st3-facts">{facts.map(([k, v, s]) => <div key={k}><dt>{k}</dt><dd>{v}<small>{s}</small></dd></div>)}</dl>

      {known && shut && <section className="st3-note"><h2>{out === 'phone' ? 'Waiting for the phone app' : 'Locked until we post it'}</h2>
        <p>{out === 'phone' ? 'This needs Mylo on your phone from the App Store. It opens the day that is out.' : 'The day it opens we post the code on our pages.'}</p>
        {signedIn ? <button type="button" className={`st2-btn${told ? ' is-soft' : ''}`} aria-pressed={told} onClick={ask}>{told ? 'We will tell you' : 'Tell me when it is out'}</button> : <Link href={`/signin?next=/store/${a.id}`} className="st2-btn">Sign in and we will tell you</Link>}
        {bad && <p className="st2-bad" role="alert">That didn&rsquo;t save. Try again</p>}</section>}
      {known && !mine && out === 'code' && <section className="st3-how"><h2>{kept ? 'Your code is saved' : 'How to open it'}</h2>
        <ol><li className={ember ? 'is-done' : ''}><span>1</span><div><b>Reach Ember</b><small>{ember ? 'Done' : `${xp.toLocaleString()} of 500 XP`}</small>{!ember && <i><em style={{ width: `${Math.max(4, xp / 5)}%` }} /></i>}</div></li>
          <li className={kept ? 'is-done' : ''}><span>2</span><div><b>Use the code we posted</b><small>{kept ? `Done. ${a.title} opens by itself at Ember` : 'It is on our pages'}</small></div></li></ol>
        {!ember && <Link href="/store/ember" className="st2-btn">Get to Ember</Link>}
        {!kept && <button type="button" className={`st2-btn${ember ? '' : ' is-soft'}`} onClick={() => setAsking(true)}>Enter a code</button>}</section>}

      <Preview key={a.id} a={a} />
      <p className="st2-about">{a.about}</p>
      <ul className="st2-does">{a.does.map(d => <li key={d}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M20 6 9 17l-5-5" /></svg>{d}</li>)}</ul>
      {!mine && PAGES.length > 0 && <section><h2>Where codes are posted</h2><p>Following is up to you</p><div className="st3-pages">{PAGES.map(([n, u]) => <a key={n} href={u} target="_blank" rel="noreferrer">{n}</a>)}</div></section>}
      <section><h2>Goes well with</h2><div className="st3-rows">{near.map(x => <Link key={x.id} href={`/store/${x.id}`} className="st3-row"><GlassIcon id={x.id} size={62} bold /><span className="st3-t"><b>{x.title}</b><small>{x.tag}</small></span>{known && <Chip has={has(x.id)} out={outOf(x.id)} saved={saved(x.id)} />}</Link>)}</div></section>
      {mine && <button type="button" className="st2-link" onClick={() => (off ? putBack(a.id) : remove(a.id))}>{off ? 'Put it back with my apps' : 'Take it off my apps'}</button>}
      <CodeSheet open={asking} start={q.get('code') ?? ''} want={a.id} onClose={() => { setAsking(false); if (q.get('code')) window.history.replaceState(null, '', window.location.pathname); if (mine) onIn?.(); }} />
    </main>
  );
}

/* Wrap a screen that belongs to an app: the app if you have it, its Store page if not. */
export function NeedApp({ app, children }: { app: string; children: React.ReactNode }) {
  const { has, known } = useUnlocks();
  // Once the locked page has shown, it stays until its "it's yours" sheet is closed.
  const [door, setDoor] = useState(false);
  if (known && !has(app) && !door) setDoor(true);
  if (has(app) && !door) return <>{children}</>;
  if (!known) return <main className="screen" aria-busy="true" />;
  return <AppPage id={app} onIn={() => setDoor(false)} />;
}
