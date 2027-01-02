'use client';

import '@/styles/home3d.css';
import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { canGoBack, goBack } from '@/components/shell/NavMotion';
import { useBreaths } from '@/lib/apps/breathe';
import { todayIso } from '@/lib/core/dates';
import { breathe } from './breathe-water';
import { L, dressed, state } from './kit';
import { useSharedLook } from './useLook3d';

/* Breathe: you and the water, alone. Hold anywhere and it lifts you, let go
   and it sets you down. Nothing to choose. */
export default function Breathe() {
  const router = useRouter(), look = useSharedLook(), box = useRef<HTMLElement>(null), [, keep] = useBreaths();
  useEffect(() => {
    let off = false, b: ReturnType<typeof breathe> | null = null;
    void dressed(state.look, L(look)).then(() => { if (off) return; b = breathe(box.current!, n => { if (n >= 2) keep(k => ({ rounds: k.rounds + n, days: [...new Set([...k.days, todayIso()])].slice(-400) })); if (canGoBack()) goBack(router); else router.push('/apps'); }); });
    return () => { off = true; b?.stop(); };
  }, [router, keep]); // eslint-disable-line react-hooks/exhaustive-deps
  return <main ref={box} className="mx is-breathe no-tabs" aria-label="Breathe" />;
}
