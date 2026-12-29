'use client';

import '@/styles/home.css';
import '@/styles/store.css';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import ScreenHeader from '@/components/ui/ScreenHeader';
import { STORE, storeApp, type StoreApp } from '@/lib/apps/catalogue';
import { useUnlocks } from '@/lib/apps/unlocks';
import CodeSheet from './CodeSheet';
import { GlassIcon, TONE } from './GlassIcon';
import { useRemoved } from './useRemoved';

/* The Store: every app Mylo has. Some are there from the start, some open with
   a code from one of our posts. */
const SHELVES: [StoreApp['shelf'], string, string][] = [
  ['together', 'With your friends', 'Things to do in a room or a chat'],
  ['focus', 'Lock in', 'For the days you mean it'],
  ['yours', 'Make it yours', 'How Mylo looks and feels']
];
const FRONT = ['lift', 'resub', 'games', 'challenges'];

export default function Store() {
  const { has, known } = useUnlocks();
  const { removed, putBack } = useRemoved();
  const q = useSearchParams();
  const [asking, setAsking] = useState(!!q.get('code'));
  const front = storeApp(FRONT[Math.floor(Date.now() / 6048e5) % FRONT.length])!;
  const side = (a: StoreApp) => {
    if (a.soon) return <span className="st2-get is-off">Soon</span>;
    if (a.code && !has(a.code)) return <span className="st2-get">{known ? 'Code' : ''}</span>;
    if (removed.includes(a.id)) return <button type="button" className="st2-get is-ink" onClick={e => { e.preventDefault(); putBack(a.id); }}>Get</button>;
    return <span className="st2-get is-open">Open</span>;
  };
  const own = (a: StoreApp) => !a.soon && (!a.code || has(a.code)) && !removed.includes(a.id);
  return (
    <main className="screen on-desk st2">
      <ScreenHeader title="Store" fallback="/apps" />
      <Link href={`/store/${front.id}`} className="st2-front" style={{ ['--t' as string]: TONE[front.id] }}>
        <span className="st2-front-t"><small>This week</small><b>{front.title}</b><span>{front.tag}</span></span>
        <img src={`/store/${front.id}-1.webp`} alt="" width={390} height={844} />
      </Link>
      <button type="button" className="st2-have" onClick={() => setAsking(true)}>
        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2ZM13 5v2M13 17v2M13 11v2" /></svg>
        <span><b>Have a code?</b><small>Type it in and your app opens</small></span>
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="m9 18 6-6-6-6" /></svg>
      </button>
      {SHELVES.map(([id, title, sub]) => (
        <section key={id} className="st2-shelf" aria-labelledby={`sh-${id}`}>
          <h2 id={`sh-${id}`}>{title}</h2><p>{sub}</p>
          <div className="st2-rows">{STORE.filter(a => a.shelf === id).map(a => (
            <Link key={a.id} href={own(a) ? a.href : `/store/${a.id}`} className="st2-row">
              <GlassIcon id={a.id} size={62} /><span><b>{a.title}</b><small>{a.tag}</small></span>{side(a)}
            </Link>))}</div>
        </section>
      ))}
      <CodeSheet open={asking} start={q.get('code') ?? ''} onClose={() => { setAsking(false); if (q.get('code')) window.history.replaceState(null, '', '/store'); }} />
    </main>
  );
}
