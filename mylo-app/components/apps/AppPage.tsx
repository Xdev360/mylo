'use client';

import '@/styles/home.css';
import '@/styles/store.css';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import ScreenHeader from '@/components/ui/ScreenHeader';
import { storeApp } from '@/lib/apps/catalogue';
import { useUnlocks } from '@/lib/apps/unlocks';
import CodeSheet from './CodeSheet';
import { GlassIcon, TONE } from './GlassIcon';
import { useRemoved } from './useRemoved';

/* One app in the Store: what it is, what it looks like, and a way in. It is
   also what you see when you open an app you don't have yet. */
export default function AppPage({ id, onIn }: { id: string; onIn?: () => void }) {
  const a = storeApp(id);
  const { has, known } = useUnlocks();
  const { removed, remove, putBack } = useRemoved();
  const q = useSearchParams();
  const [asking, setAsking] = useState(!!q.get('code'));
  if (!a) return <main className="screen on-desk st2"><ScreenHeader title="Store" fallback="/store" /><p className="st2-p">That app isn&rsquo;t here.</p></main>;
  const mine = !a.code || has(a.code), off = removed.includes(a.id);
  return (
    <main className="screen on-desk st2" style={{ ['--t' as string]: TONE[a.id] }}>
      <ScreenHeader fallback="/store" />
      <div className="st2-head"><GlassIcon id={a.id} size={104} /><div><h1>{a.title}</h1><p>{a.tag}</p>{!a.soon && (mine ? <Link href={a.href} className="st2-now" onClick={() => putBack(a.id)}>Open</Link> : <button type="button" className="st2-now" disabled={!known} onClick={() => setAsking(true)}>Use a code</button>)}</div></div>
      {!!a.shots && <div className="st2-shots">{Array.from({ length: a.shots }, (_, i) => <span key={i}><img src={`/store/${a.id}-${i + 1}.webp`} alt={`${a.title}, screen ${i + 1}`} width={390} height={844} loading={i ? 'lazy' : 'eager'} /></span>)}</div>}
      <p className="st2-about">{a.about}</p>
      <ul className="st2-does">{a.does.map(d => <li key={d}><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M20 6 9 17l-5-5" /></svg>{d}</li>)}</ul>
      {a.group && !a.soon && <p className="st2-note">Made for friends. Once you have it, open it from the + in any room chat.</p>}
      <div className="st2-cta">
        {a.soon ? <button type="button" className="st2-btn" disabled>{a.soon}</button>
          : !mine ? <>
            <button type="button" className="st2-btn" disabled={!known} onClick={() => setAsking(true)}>Enter a code</button>
            {a.id === 'lift' && <Link href="/apps/soon/lift?look=1" className="st2-btn is-soft">Look around first</Link>}
            <p className="st2-where">No code yet? We share them in our posts, so keep an eye on our pages.</p>
          </> : <>
            <Link href={a.href} className="st2-btn" onClick={() => putBack(a.id)}>Open</Link>
            <button type="button" className="st2-link" onClick={() => (off ? putBack(a.id) : remove(a.id))}>{off ? 'Put it back with my apps' : 'Take it off my apps'}</button>
          </>}
      </div>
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
