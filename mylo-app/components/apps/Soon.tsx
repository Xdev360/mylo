'use client';

import Link from 'next/link';
import '@/styles/soon.css';
import '@/styles/soon3.css';
import { Head } from './ui';
import { useHydrated } from '@/lib/core/local';
import Resub from '@/components/apps/mini/Resub';
import Lift from '@/components/apps/mini/Lift';
import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useUnlocks } from '@/lib/apps/unlocks';
import { NeedApp } from './AppPage';
import CodeSheet from './CodeSheet';
import Stride from '@/components/apps/mini/Stride';
import Wake from '@/components/apps/mini/Wake';

/* Lift can be looked round before you have it, or opened from a friend's
   invite; starting a workout is what needs the code. */
function LiftDoor() {
  const { has, known } = useUnlocks();
  const q = useSearchParams();
  const [asking, setAsking] = useState(false);
  if (!q.get('look') && !q.get('plan')) return <NeedApp app="lift"><Lift /></NeedApp>;
  if (has('lift') && !asking) return <Lift />;
  if (!known) return <main className="screen on-desk sv" aria-busy="true" />;
  return <><Lift preview onLocked={() => setAsking(true)} /><CodeSheet open={asking} want="lift" onClose={() => setAsking(false)} /></>;
}

export function SoonApp({ id }: { id: string }) {
  // Times and your rooms only exist on the phone: draw once it is ready.
  const hydrated = useHydrated();
  if (!hydrated) return <main className="screen on-desk sv" aria-busy="true" />;
  if (id === 'resub') return <Resub />;
  if (id === 'lift') return <LiftDoor />;
  if (id === 'stride') return <NeedApp app="stride"><Stride /></NeedApp>;
  if (id === 'wake') return <Wake />;
  return <main className="screen on-desk"><Head title="Coming soon" fallback="/apps" /><p className="sn-muted">This one isn&apos;t here.</p><Link href="/apps">Back to apps</Link></main>;
}
