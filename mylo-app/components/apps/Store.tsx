'use client';

import '@/styles/home.css';
import '@/styles/store.css';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useState } from 'react';
import ScreenHeader from '@/components/ui/ScreenHeader';
import { STORE, storeApp, type StoreApp } from '@/lib/apps/catalogue';
import { useUnlocks, type Out } from '@/lib/apps/unlocks';
import CodeSheet from './CodeSheet';
import { GlassIcon, TONE } from './GlassIcon';
import { useRemoved } from './useRemoved';

/* The Store (Figma "Mylo · Store and new apps", row 1). Every app is here so
   people see what is coming; only what is out can be opened. Apps that come
   with Mylo are already on the Apps screen, so they are not listed. */
const SHELVES: [StoreApp['shelf'] | 'all', string][] = [['all', 'All'], ['together', 'Together'], ['focus', 'Lock in'], ['move', 'Move'], ['play', 'Play']];
const FRONT = ['games', 'milestones', 'lift', 'comics', 'challenges'];
const Ico = ({ d, s = 20 }: { d: string; s?: number }) => <svg viewBox="0 0 24 24" width={s} height={s} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>;
export const LOCK = 'M7 11V7a5 5 0 0 1 10 0v4M5 11h14a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2', KEYI = 'm15.5 7.5 2.300 2.300a1 1 0 0 0 1.400 0l2.100-2.100a1 1 0 0 0 0-1.400L19 4M21 2l-9.600 9.600M7.500 21a5.500 5.500 0 1 0 0-11 5.500 5.500 0 0 0 0 11', CHEV = 'm9 18 6-6-6-6';

export function Chip({ has, out, saved }: { has: boolean; out: Out; saved?: boolean }) {
  if (has) return <span className="st3-chip is-open">Open</span>;
  if (saved) return <span className="st3-chip is-code"><Ico d="M20 6 9 17l-5-5" s={15} />Saved</span>;
  if (out === 'code') return <span className="st3-chip is-code"><Ico d={KEYI} s={15} />Code</span>;
  return <span className="st3-chip"><Ico d={LOCK} s={15} />Soon</span>;
}

/* To Ember: what is left, and what to do about it. */
export function EmberCard({ xp }: { xp: number }) {
  return (
    <Link href="/store/ember" className="st3-ember">
      <span className="st3-ember-n"><b>{Math.max(0, 500 - xp).toLocaleString()} XP to Ember</b><small>From Ember you can use app codes</small><i><em style={{ width: `${Math.max(4, Math.min(100, xp / 5))}%` }} /></i></span><Ico d={CHEV} />
    </Link>
  );
}

export default function Store() {
  const { has, outOf, saved, top, ember, xp, known, signedIn } = useUnlocks();
  const { removed } = useRemoved();
  const q = useSearchParams();
  const [asking, setAsking] = useState(!!q.get('code'));
  const [week] = useState(() => Math.floor(Date.now() / 6048e5));
  const [shelf, setShelf] = useState<StoreApp['shelf'] | 'all'>('all');
  const all = STORE.filter(a => outOf(a.id) !== 'hidden' || has(a.id));
  const front = FRONT.map(storeApp).filter((a): a is StoreApp => !!a && all.includes(a)); const turn = week % Math.max(1, front.length);
  const heroes = [...front.slice(turn), ...front.slice(0, turn)];
  const to = (a: StoreApp) => (has(a.id) && !removed.includes(a.id) ? a.href : `/store/${a.id}`);
  const row = (a: StoreApp, n?: number) => (
    <Link key={a.id} href={to(a)} className={`st3-row${has(a.id) || outOf(a.id) === 'code' ? '' : ' is-shut'}`}>
      {n !== undefined && <span className="st3-n">{n}</span>}<GlassIcon id={a.id} size={58} /><span className="st3-t"><b>{a.title}</b><small>{a.tag}</small></span>{known && <Chip has={has(a.id)} out={outOf(a.id)} saved={saved(a.id)} />}
    </Link>
  );
  const pick = all.filter(a => shelf === 'all' || a.shelf === shelf), mine = pick.filter(a => has(a.id)), code = pick.filter(a => !has(a.id) && outOf(a.id) === 'code'), soon = pick.filter(a => !has(a.id) && (outOf(a.id) === 'soon' || outOf(a.id) === 'hidden')), phone = pick.filter(a => !has(a.id) && outOf(a.id) === 'phone');
  const best = top.map(storeApp).filter((a): a is StoreApp => !!a && all.includes(a));
  return (
    <main className="screen on-desk st2 st3">
      <ScreenHeader title="Store" fallback="/apps" actions={<button type="button" className="st3-key" aria-label="Type in a code" onClick={() => setAsking(true)}><Ico d={KEYI} s={21} /></button>} />
      <div className="st3-chips" role="group" aria-label="Kinds of app">{SHELVES.map(([id, t]) => <button key={id} type="button" aria-pressed={shelf === id} onClick={() => setShelf(id)}>{t}</button>)}</div>

      {shelf === 'all' && <div className="st3-heroes" aria-label="Featured">{heroes.map(a => {
        const o = outOf(a.id), open = has(a.id);
        return <Link key={a.id} href={to(a)} className="st3-hero">
          <span className="st3-hero-h"><small>{open ? 'Yours' : o === 'code' ? 'Out now' : 'Coming soon'}</small><b>{a.title}</b><span>{a.tag}</span></span>
          <span className={`st3-pic${a.tint ? ' is-cut' : ''}`} style={{ ['--p' as string]: a.tint ?? TONE[a.id] }}>{a.art ? <img src={a.art} alt="" /> : <GlassIcon id={a.id} size={120} />}<span className="st3-strip"><GlassIcon id={a.id} size={42} /><b>{a.title}</b>{known && <Chip has={open} out={o} saved={saved(a.id)} />}</span></span>
        </Link>; })}</div>}

      {shelf === 'all' && known && signedIn && !ember && <EmberCard xp={xp} />}
      {shelf === 'all' && best.length > 2 && <section><h2>Top this week</h2><p>What people opened the most</p><div className="st3-rows">{best.map((a, i) => row(a, i + 1))}</div></section>}
      {mine.length > 0 && <section><h2>Yours</h2><div className="st3-rows">{mine.map(a => row(a))}</div></section>}
      {code.length > 0 && <section><h2>Open with a code</h2><p>Reach Ember, then use the code we post</p><div className="st3-rows">{code.map(a => row(a))}</div>
        <button type="button" className="st3-got" onClick={() => setAsking(true)}><Ico d={KEYI} /><b>Got a code? Type it in</b><Ico d={CHEV} /></button></section>}
      {soon.length > 0 && <section><h2>Coming soon</h2><p>Locked until we post that it is out</p>
        <div className="st3-soon">{soon.filter(a => a.art).map(a => <Link key={a.id} href={`/store/${a.id}`} className="st3-card"><span className={`st3-pic${a.tint ? ' is-cut' : ''}`} style={{ ['--p' as string]: a.tint ?? TONE[a.id] }}><img src={a.art} alt="" loading="lazy" /><span className="st3-chip"><Ico d={LOCK} s={15} />Soon</span></span><b>{a.title}</b><small>{a.tag}</small></Link>)}</div>
        <div className="st3-rows">{soon.filter(a => !a.art).map(a => row(a))}</div></section>}
      {phone.length > 0 && <section><h2>When the phone app is out</h2><p>These need Mylo from the App Store to work</p><div className="st3-rows">{phone.map(a => row(a))}</div></section>}
      {!pick.length && <p className="st2-p">Nothing here yet.</p>}
      <CodeSheet open={asking} start={q.get('code') ?? ''} onClose={() => { setAsking(false); if (q.get('code')) window.history.replaceState(null, '', '/store'); }} />
    </main>
  );
}
