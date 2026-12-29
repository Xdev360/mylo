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

/* The Store. What you can open now comes first, as big pictures; then what
   opens with a code; then everything still locked, as one tidy grid. Apps that
   come with Mylo are already on the Apps screen, so they are not listed. */
const FRONT = ['breathe', 'games', 'challenges', 'milestones', 'lift', 'stride', 'focus'];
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
  const all = STORE.filter(a => outOf(a.id) !== 'hidden' || has(a.id));
  const live = (a: StoreApp) => has(a.id) || outOf(a.id) === 'open' || outOf(a.id) === 'code';
  const heroes = FRONT.map(storeApp).filter((a): a is StoreApp => !!a && all.includes(a) && live(a)).slice(0, 4);
  const to = (a: StoreApp) => (has(a.id) && !removed.includes(a.id) ? a.href : `/store/${a.id}`);
  const row = (a: StoreApp, n?: number) => (
    <Link key={a.id} href={to(a)} className="st3-row">
      {n !== undefined && <span className="st3-n">{n}</span>}<GlassIcon id={a.id} size={62} bold /><span className="st3-t"><b>{a.title}</b><small>{a.tag}</small></span>{known && <Chip has={has(a.id)} out={outOf(a.id)} saved={saved(a.id)} />}
    </Link>
  );
  const mine = all.filter(a => has(a.id)), code = all.filter(a => !has(a.id) && outOf(a.id) === 'code'), locked = all.filter(a => !live(a));
  const best = top.map(storeApp).filter((a): a is StoreApp => !!a && live(a));
  return (
    <main className="screen on-desk st2 st3">
      <ScreenHeader title="Store" fallback="/apps" actions={<button type="button" className="st3-key" aria-label="Type in a code" onClick={() => setAsking(true)}><Ico d={KEYI} s={21} /></button>} />
      <div className="st3-heroes" data-n={heroes.length}>{heroes.map(a => (
        <Link key={a.id} href={to(a)} className={`st3-hero${a.tint ? ' is-cut' : ''}`} style={{ ['--p' as string]: a.tint ?? TONE[a.id] }}>
          {a.art ? <img src={a.art} alt="" /> : <span className="st3-hero-i"><GlassIcon id={a.id} size={132} bold /></span>}
          <span className="st3-hero-t"><b>{a.title}</b><small>{a.tag}</small></span>{known && <Chip has={has(a.id)} out={outOf(a.id)} saved={saved(a.id)} />}
        </Link>))}</div>
      {known && signedIn && !ember && <EmberCard xp={xp} />}
      {mine.length > 0 && <section><h2>Open now</h2><div className="st3-rows">{mine.map(a => row(a))}</div></section>}
      {code.length > 0 && <section><h2>Opens with a code</h2><p>Reach Ember, then use the code from our posts</p><div className="st3-rows">{code.map(a => row(a))}</div>
        <button type="button" className="st3-got" onClick={() => setAsking(true)}><Ico d={KEYI} /><b>Type in a code</b><Ico d={CHEV} /></button></section>}
      {best.length > 2 && <section><h2>Top this week</h2><p>What people opened the most</p><div className="st3-rows">{best.map((a, i) => row(a, i + 1))}</div></section>}
      {known && locked.length > 0 && <section><h2>Coming soon</h2><p>Tap one and we will tell you when it is out</p>
        <div className="st3-grid">{locked.map(a => <Link key={a.id} href={`/store/${a.id}`} aria-label={`${a.title}, coming soon`}><span><GlassIcon id={a.id} size={72} bold /><i><Ico d={LOCK} s={13} /></i></span><b>{a.title}</b></Link>)}</div></section>}
      <CodeSheet open={asking} start={q.get('code') ?? ''} onClose={() => { setAsking(false); if (q.get('code')) window.history.replaceState(null, '', '/store'); }} />
    </main>
  );
}
