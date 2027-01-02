'use client';

import { useEffect } from 'react';
import { useLook } from '@/lib/mylo';
import { useTester } from '@/lib/apps';
import { useRewards } from '@/lib/rewards';
import { L, state, wearLook } from './kit';

/* One look everywhere: what you wear in the house is what you wear in the app. */
export function useSharedLook() {
  const [look, setLook] = useLook(), [tester] = useTester(), r = useRewards(), level = r.ready ? r.level.index : 0;
  useEffect(() => { state.save = l => setLook(l); state.level = level; state.all = tester; wearLook(L(look)); }, [look, setLook, level, tester]);
  return look;
}
