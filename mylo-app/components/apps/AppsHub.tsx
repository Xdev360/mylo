'use client';

import '@/styles/home.css';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useRef, useState } from 'react';
import { GATES, featureOf, gate, useTester, type Feature } from '@/lib/apps';
import { useStore } from '@/lib/store';
import { useStreak } from '@/lib/goals';
import { LEVELS, useRewards } from '@/lib/rewards';
import { FlameUnlocked, FreezeSheet, LaterSheet, LockedSheet } from './Moments';
import { GlassIcon, TONE, type Glass } from './GlassIcon';

/* Apps · home screen D (Figma "Mylo · App icon and home screen", 1472:2): the
   Apps tab as a phone home screen on the person's own theme as wallpaper.
   Two glass widgets on top (Mylo AI, and the next app to open), then the
   icon grid. A tile behind a level shows a lock and a bar to that level; one
   not out yet says Soon. Page two holds the coming soon apps. The result
   moments that land here open with ?moment=flame, freeze or later. */
type App = { id: Glass; title: string; href: string; gate?: Feature; soon?: boolean };
const PAGE_1: App[] = [
  { id: 'mylo', title: 'Mylo AI', href: '/ai' },
  { id: 'focus', title: 'Focus', href: '/focus' },
  { id: 'vibe', title: 'Vibe', href: '/feed' },
  { id: 'journal', title: 'Journal', href: '/journal' },
  { id: 'milestones', title: 'Milestones', href: '/milestones' },
  { id: 'customise', title: 'Customise', href: '/mylo' },
  { id: 'games', title: 'Games', href: '/games', gate: 'games' },
  { id: 'challenges', title: 'Challenges', href: '/challenges', gate: 'challenges' },
  { id: 'pets', title: 'Pets', href: '/pets', gate: 'pets' },
  { id: 'chest', title: 'Sunday chest', href: '/chest', gate: 'chest' },
  { id: 'house', title: 'House', href: '/house' },
  { id: 'visits', title: 'Visits', href: '/visits' },
  { id: 'eggs', title: 'Eggs', href: '/eggs' },
  { id: 'photo', title: 'Photo studio', href: '/photo' },
  { id: 'themes', title: 'Themes', href: '/themes' },
  { id: 'widgets', title: 'Widgets', href: '/widgets' }
];
const PAGE_2: App[] = [
  { id: 'resub', title: 'Resub', href: '/apps/soon/resub', soon: true },
  { id: 'lift', title: 'Lift', href: '/apps/soon/lift', soon: true },
  { id: 'stride', title: 'Stride', href: '/apps/soon/stride', soon: true },
  { id: 'wake', title: 'Wake', href: '/apps/soon/wake', soon: true },
  { id: 'style', title: 'Mylo style', href: '/style' }
];

export default function AppsHub() {
  const router = useRouter();
  const params = useSearchParams();
  const moment = params.get('moment');
  const { ready } = useStore();
  const streakNow = useStreak();
  const lockedParam = params.get('locked') as Feature | null;
  const [locked, setLocked] = useState<Feature | null>(null);
  const [tester] = useTester();
  const [later, setLater] = useState(false);
  const [page, setPage] = useState(0);
  const pages = useRef<HTMLDivElement>(null);
  const clearMoment = () => router.replace('/apps', { scroll: false });
  const rw = useRewards();
  const xp = rw.ready ? rw.xp : 0;

  const stateOf = (a: App) => {
    if (a.soon) return 'soon' as const;
    const f = a.gate ?? featureOf(a.href);
    const s = f ? gate(f, rw.level.index, tester) : 'open';
    return s === 'release' ? 'later' as const : s;
  };
  const levelXp = (f: Feature) => LEVELS.find(l => l.name === GATES[f].level)?.xp ?? 0;
  const pctTo = (target: number) => {
    const from = LEVELS.filter(l => l.xp <= xp).pop()?.xp ?? 0;
    return target <= from ? 1 : Math.max(0.04, Math.min(1, (xp - from) / (target - from)));
  };

  // The next app to open: the nearest level gate still shut.
  const nextApp = PAGE_1.filter(a => stateOf(a) === 'level').map(a => ({ a, f: (a.gate ?? featureOf(a.href))! }))
    .sort((x, y) => levelXp(x.f) - levelXp(y.f))[0];
  const nextLevel = LEVELS.find(l => l.xp > xp);

  const lockF = locked ?? lockedParam;
  const lockAt = lockF ? levelXp(lockF) : undefined;
  const lockXp = rw.ready && lockAt && lockAt > xp ? { toGo: lockAt - xp, now: xp, next: lockAt } : undefined;

  const tile = (a: App) => {
    const st = stateOf(a);
    const f = a.gate ?? featureOf(a.href);
    const body = (
      <>
        <span className="hs-ico">
          <GlassIcon id={a.id} />
          {st === 'level' && <span className="hs-lock" aria-hidden><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg></span>}
          {(st === 'later' || st === 'soon') && <span className="hs-soon">Soon</span>}
        </span>
        <span className="hs-name">{a.title}</span>
        {st === 'level' && f && <span className="hs-bar" aria-hidden><i style={{ width: `${Math.round(pctTo(levelXp(f)) * 100)}%` }} /></span>}
      </>
    );
    const cls = `hs-app is-${st}`;
    const style = { ['--gi-tone' as string]: TONE[a.id] };
    if (st === 'open' || st === 'soon') return <Link key={a.id} href={a.href} className={cls} style={style} aria-label={st === 'soon' ? `${a.title}, coming soon` : a.title}>{body}</Link>;
    return (
      <button key={a.id} type="button" className={cls} style={style} aria-label={`${a.title}. ${st === 'level' ? `Opens at ${GATES[f!].level}` : 'Coming soon'}`}
              onClick={() => (st === 'level' ? setLocked(f!) : setLater(true))}>{body}</button>
    );
  };

  const onScroll = () => {
    const el = pages.current; if (!el) return;
    setPage(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
  };
  const goPage = (i: number) => pages.current?.scrollTo({ left: i * pages.current.clientWidth, behavior: 'smooth' });

  return (
    <main className="screen on-desk hs">
      <div className="hs-wall" aria-hidden />
      <header className="hs-top">
        <h1 className="hs-h1">Apps</h1>
        <Link href="/search" className="hs-round" aria-label="Search"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg></Link>
      </header>

      <div className="hs-widgets">
        <Link href="/ai" className="hs-widget hs-ai">
          <span className="hs-kicker is-violet">Mylo AI</span>
          <span className="hs-ai-q">Plan my<br />day?</span>
          <img className="hs-ai-mylo" src="/figma/apps/mylo-ai.svg" alt="" width={67} height={80} />
          <span className="hs-ask"><span>Ask Mylo</span><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg></span>
        </Link>
        {nextApp ? (
          <button type="button" className="hs-widget hs-next" onClick={() => setLocked(nextApp.f)}>
            <span className="hs-kicker">Opening next</span>
            <span className="hs-next-row"><GlassIcon id={nextApp.a.id} size={44} /><span><span className="hs-next-t">{nextApp.a.title}</span><span className="hs-next-s">Opens at {GATES[nextApp.f].level}</span></span></span>
            <span className="hs-track"><i style={{ width: `${Math.round(pctTo(levelXp(nextApp.f)) * 100)}%` }} /></span>
            <span className="hs-next-foot"><span>{Math.max(0, levelXp(nextApp.f) - xp).toLocaleString()} XP to go</span><span>{Math.round(pctTo(levelXp(nextApp.f)) * 100)}%</span></span>
          </button>
        ) : (
          <Link href="/levels" className="hs-widget hs-next">
            <span className="hs-kicker">{nextLevel ? 'Next level' : 'Top level'}</span>
            <span className="hs-next-row"><GlassIcon id="milestones" size={44} /><span><span className="hs-next-t">{nextLevel?.name ?? rw.level.level.name}</span><span className="hs-next-s">{nextLevel ? nextLevel.perk : 'You reached the top'}</span></span></span>
            <span className="hs-track"><i style={{ width: `${Math.round((nextLevel ? pctTo(nextLevel.xp) : 1) * 100)}%` }} /></span>
            <span className="hs-next-foot"><span>{nextLevel ? `${(nextLevel.xp - xp).toLocaleString()} XP to go` : `${xp.toLocaleString()} XP`}</span><span>{Math.round((nextLevel ? pctTo(nextLevel.xp) : 1) * 100)}%</span></span>
          </Link>
        )}
      </div>

      <div className="hs-pages" ref={pages} onScroll={onScroll}>
        <section className="hs-page" aria-label="Apps">{PAGE_1.map(tile)}</section>
        <section className="hs-page" aria-label="Coming soon">
          <h2 className="hs-page-h">Coming soon</h2>
          {PAGE_2.map(tile)}
        </section>
      </div>
      <div className="hs-dots" role="tablist" aria-label="Pages">
        {[0, 1].map(i => <button key={i} type="button" role="tab" aria-selected={page === i} aria-label={`Page ${i + 1}`} className={page === i ? 'is-on' : ''} onClick={() => goPage(i)} />)}
      </div>

      <LockedSheet feature={locked ?? lockedParam} onClose={() => { setLocked(null); if (lockedParam) clearMoment(); }} xp={lockXp} />
      <LaterSheet open={later || moment === 'later'} onClose={() => { setLater(false); if (moment) clearMoment(); }} />
      <FreezeSheet open={moment === 'freeze'} onClose={clearMoment} streak={ready ? streakNow : 0} />
      <FlameUnlocked open={moment === 'flame'} onClose={clearMoment} />
    </main>
  );
}
