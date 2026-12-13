'use client';

import { useEffect } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { featureOf, gate, useTester } from '@/lib/apps';
import { useSession } from '@/lib/session';
import { useRewards } from '@/lib/rewards';

/* The roadmap, enforced everywhere and not only on the Apps tiles:
   - a screen whose release is not out sends the person to Apps with LX6
     ("Coming in a later update"); one behind a level they have not reached
     sends them to Apps with LX2 (the locked sheet);
   - reaching a new level opens the level screen, where L2 shows once;
   - ?tester=1 on any page walks past the gates on this device, ?tester=0
     puts them back. */
/* The level-up moment waits for a calm screen: never over a chat, a game,
   the feed, a story or a form. It shows the next time one of these is open. */
const CALM = ['/', '/today', '/goals', '/calendar', '/journal', '/apps', '/profile', '/rewards'];

export default function Gates() {
  const path = usePathname();
  const params = useSearchParams();
  const router = useRouter();
  const [tester, setTester] = useTester();
  const r = useRewards();
  const flag = params.get('tester');

  useEffect(() => {
    if (flag === '1' && !tester) setTester(true);
    if (flag === '0' && tester) setTester(false);
  }, [flag, tester, setTester]);

  const feature = featureOf(path);
  // Wait for the profile: the founder's and testers' accounts skip the gates.
  const { loading, user, profile } = useSession();
  const settled = !loading && (!user || !!profile);
  const state = r.ready && settled && feature && flag !== '1' ? gate(feature, r.level.index, tester) : 'open';
  useEffect(() => {
    if (state === 'release') router.replace('/apps?moment=later');
    if (state === 'level' && feature !== 'chest') router.replace(`/apps?locked=${feature}`);
  }, [state, feature, router]);

  const levelUp = r.ready && r.level.number > r.state.lastLevel && CALM.includes(path);
  useEffect(() => {
    if (!levelUp) return;
    const t = setTimeout(() => router.push('/level'), 1800); // let the tick moment finish first
    return () => clearTimeout(t);
  }, [levelUp, router]);

  return null;
}
