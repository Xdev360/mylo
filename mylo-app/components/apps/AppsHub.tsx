'use client';

import { SOON, SoonIcon } from './Soon';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import Icon from '@/components/Icon';
import { GATES, featureOf, gate, useTester, type Feature } from '@/lib/apps';
import { useStore } from '@/lib/store';
import { useStreak } from '@/lib/goals';
import { LEVELS, petName, useRewards } from '@/lib/rewards';
import { keyLine } from '@/components/rewards/Hub';
import { FlameUnlocked, FreezeSheet, LaterSheet, LockedSheet } from './Moments';

/* LX1 · Apps (launch, with locks), 878:114201. The Apps tab's root. A tile
   behind a level opens LX2; one whose release is not out yet opens LX6. The
   result moments that land here from elsewhere open with ?moment=flame (LX3),
   ?moment=freeze (LX4) or ?moment=later (LX6). */
type Tile = { id: string; title: string; sub: string; open?: string; icon: string; glyph: string; tone: 'blue' | 'green' | 'amber' | 'red'; href: string; gate?: Feature; badge?: 'flame' | 'blaze' };
const TILES: Tile[] = [
  { id: 'focus', title: 'Focus', sub: '25 min, room muted', icon: 'app-focus', glyph: 'goals/timer', tone: 'blue', href: '/focus' },
  { id: 'vibe', title: 'Vibe', sub: 'Post, like, add to story', icon: 'app-vibe', glyph: 'apps/i-heart', tone: 'red', href: '/feed' },
  { id: 'journal', title: 'Journal', sub: 'One line a night', icon: 'app-journal', glyph: 'apps/i-book', tone: 'green', href: '/journal' },
  { id: 'chest', title: 'Sunday chest', sub: 'Opens at Kindle', icon: 'app-chest', glyph: 'rewards/i-gift', tone: 'amber', href: '/chest', gate: 'chest' },
  { id: 'games', title: 'Games', sub: 'Opens at Flame', open: 'Chess and Chance with your room', icon: 'app-games', glyph: 'goals/trophy', tone: 'blue', href: '/games', gate: 'games', badge: 'flame' },
  { id: 'challenges', title: 'Challenges', sub: 'Opens at Flame', open: 'Dare a friend, or run one together', icon: 'app-challenges', glyph: 'profile/swords', tone: 'red', href: '/challenges', gate: 'challenges', badge: 'flame' },
  { id: 'pets', title: 'Pets', sub: 'Opens at Blaze', icon: 'app-pets', glyph: 'profile/egg', tone: 'green', href: '/pets', gate: 'pets', badge: 'blaze' },
  { id: 'milestones', title: 'Milestones', sub: 'Mark the big moments', icon: 'app-milestones', glyph: 'apps/i-flag', tone: 'amber', href: '/milestones' }
];
/* The rest of Mylo's place lives with the world screens. */
const PLACE = [
  { title: 'House', href: '/house' }, { title: 'Visits', href: '/visits' }, { title: 'Eggs', href: '/eggs' },
  { title: 'Photo studio', href: '/photo' }, { title: 'Mylo style', href: '/style' }, { title: 'Customise Mylo', href: '/mylo' },
  { title: 'Themes', href: '/themes' }, { title: 'Widgets', href: '/widgets' }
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
  const clearMoment = () => router.replace('/apps', { scroll: false });
  // Open tiles say where things stand, from the same numbers the rewards screens use.
  const rw = useRewards();
  const buddy = rw.state.pets.find(p => p.id === rw.state.out) ?? rw.state.pets[0];
  const live: Record<string, string> = rw.ready ? {
    chest: rw.canOpen ? 'Open chest' : keyLine(rw.week.toKey),
    pets: buddy ? petName(buddy) : 'Hatch an egg'
  } : {};

  const lockF = locked ?? lockedParam;
  const lockAt = lockF ? LEVELS.find(l => l.name === GATES[lockF].level)?.xp : undefined;
  const lockXp = rw.ready && lockAt && lockAt > rw.xp ? { toGo: lockAt - rw.xp, now: rw.xp, next: lockAt } : undefined;

  return (
    <main className="screen on-desk ax-hub">
      <header className="ax-title">
        <h1 className="ax-h1">Apps</h1>
        <p className="ax-14 c-2">Tools that live with Mylo</p>
      </header>

      <Link href="/ai" className="ax-ask">
        <span className="ax-ask-text">
          <span className="t-label ax-ask-label">Mylo AI</span>
          <span className="ax-ask-line">Plan my day around two meetings</span>
          <span className="ax-ask-btn">Ask Mylo</span>
        </span>
        <img className="ax-ask-mylo" src="/figma/apps/mylo-ai.svg" alt="" width={80} height={96} />
      </Link>

      <div className="ax-grid">
        {TILES.map(t => {
          const f = t.gate ?? featureOf(t.href);
          const state = f ? gate(f, rw.level.index, tester) : 'open';
          const body = (
            <>
              <span className={`ax-tile-ico is-${t.tone}`}><Icon name={t.glyph} size={24} /></span>
              <span className="ax-tile-text">
                <span className="ax-tile-title">{t.title}</span>
                <span className="ax-tile-sub">{state === 'open' ? live[t.id] ?? t.open ?? t.sub : t.sub}</span>
              </span>
              {state !== 'open' && <img className="ax-tile-lock" src="/figma/apps/i-lock-18.svg" alt="" width={18} height={18} />}
            </>
          );
          if (state === 'open') return <Link key={t.id} href={t.href} className="ax-tile">{body}</Link>;
          return (
            <button key={t.id} type="button" className="ax-tile is-locked" aria-label={`${t.title}. ${t.sub}. Locked`}
                    onClick={() => (state === 'level' ? setLocked(f!) : setLater(true))}>{body}</button>
          );
        })}
      </div>

      <section className="ax-place" aria-labelledby="ax-place-h">
        <h2 id="ax-place-h" className="ax-h2">Mylo&rsquo;s place</h2>
        <div className="card list ax-place-list">
          {PLACE.map(p => {
            const f = featureOf(p.href);
            const state = f ? gate(f, rw.level.index, tester) : 'open';
            const row = <><span className="ax-row-t">{p.title}</span><Icon name="chevron-right" size={20} className="c-3" /></>;
            if (state === 'open') return <Link key={p.href} href={p.href} className="ax-row">{row}</Link>;
            return (
              <button key={p.href} type="button" className="ax-row is-locked" onClick={() => (state === 'level' ? setLocked(f!) : setLater(true))}>
                <span className="ax-row-t">{p.title}</span>
                <span className="ax-row-later">{state === 'level' ? `Opens at ${GATES[f!].level}` : 'Coming soon'}</span>
                <img src="/figma/apps/i-lock-18.svg" alt="" width={16} height={16} />
              </button>
            );
          })}
        </div>
      </section>

      <section className="ax-place" aria-labelledby="ax-soon-h">
        <h2 id="ax-soon-h" className="ax-h2">Coming soon</h2>
        <div className="ax-grid">
          {SOON.map(t => (
            <Link key={t.id} href={`/apps/soon/${t.id}`} className="ax-tile">
              <SoonIcon id={t.id} />
              <span className="ax-tile-text"><span className="ax-tile-title">{t.title}</span><span className="ax-tile-sub">{t.sub}</span></span>
              <span className="ax-soon-chip">Soon</span>
            </Link>
          ))}
        </div>
      </section>

      <LockedSheet feature={locked ?? lockedParam} onClose={() => { setLocked(null); if (lockedParam) clearMoment(); }}
                   xp={lockXp} />
      <LaterSheet open={later || moment === 'later'} onClose={() => { setLater(false); if (moment) clearMoment(); }} />
      <FreezeSheet open={moment === 'freeze'} onClose={clearMoment} streak={ready ? streakNow : 0} />
      <FlameUnlocked open={moment === 'flame'} onClose={clearMoment} />
    </main>
  );
}
