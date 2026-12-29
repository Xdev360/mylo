'use client';

import { storeApp } from '@/lib/apps/catalogue';
import { useEffect } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { featureOf, gate, localBuild, useKnown, useTester } from '@/lib/apps';
import { useUnlocks } from '@/lib/apps/unlocks';
import { useRewards } from '@/lib/rewards';
import { useSettled } from '@/lib/core/settled';

/* The roadmap, enforced everywhere and not only on the Apps tiles:
   - a screen whose release is not out sends the person to Apps with LX6
     ("Coming in a later update"); one behind a level they have not reached
     sends them to Apps with LX2 (the locked sheet);
   - reaching a new level opens the level screen, where L2 shows once;
   - ?tester=1 does that on a developer's own machine only. */
/* The level-up moment waits for a calm screen: never over a chat, a game,
   the feed, a story or a form. It shows the next time one of these is open. */
const CALM = ['/', '/today', '/goals', '/calendar', '/journal', '/apps', '/profile', '/rewards'];

/* A locked screen never shows, not even for a moment: until the account has
   said whether this one is open, its place is held empty. */
export function Held({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [tester] = useTester();
  const { hasFeature } = useUnlocks();
  const r = useRewards();
  const f = featureOf(path);
  if (!f || (f === 'chest' ? true : gate(f, r.ready ? r.level.index : 0, tester || hasFeature(f)) === 'open')) return <>{children}</>;
  return <main className="screen" aria-busy="true" />;
}

export default function Gates() {
  const path = usePathname();
  const params = useSearchParams();
  const router = useRouter();
  const [tester, setTester] = useTester();
  const { hasFeature, known } = useUnlocks();
  const r = useRewards();
  const flag = params.get('tester');

  useEffect(() => {
    if (!localBuild()) return;
    if (flag === '1' && !tester) setTester(true);
    if (flag === '0' && tester) setTester(false);
  }, [flag, tester, setTester]);

  const feature = featureOf(path);
  // Wait for the profile: the founder's and testers' accounts skip the gates.
  const settled = useKnown();
  const state = r.ready && settled && known && feature && !(flag === '1' && localBuild()) ? gate(feature, r.level.index, tester || hasFeature(feature)) : 'open';
  useEffect(() => {
    const own = storeApp(path.split('/')[1]);
    if (state === 'release') router.replace(own ? `/store/${own.id}` : feature === 'games' || feature === 'scrabble' || feature === 'rush' ? '/store/games' : feature === 'challenges' ? '/store/challenges' : '/apps?moment=later');
    if (state === 'level' && feature !== 'chest') router.replace(`/apps?locked=${feature}`);
  }, [state, feature, router, path]);

  // Only once the account has said which level was already celebrated, or
  // every sign in would open the level screen again.
  const heard = useSettled();
  const levelUp = heard && r.ready && r.level.number > r.state.lastLevel && CALM.includes(path);
  useEffect(() => {
    if (!levelUp) return;
    const t = setTimeout(() => router.push('/level'), 1800); // let the tick moment finish first
    return () => clearTimeout(t);
  }, [levelUp, router]);

  return null;
}
