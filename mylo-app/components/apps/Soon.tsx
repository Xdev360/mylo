'use client';

import Link from 'next/link';
import '@/styles/soon.css';
import '@/styles/soon3.css';
import { Head } from './ui';
import { useHydrated } from '@/lib/local';
import Resub from './soon/Resub';
import Lift from './soon/Lift';
import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useUnlocks } from '@/lib/unlocks';
import { NeedApp } from './AppPage';
import CodeSheet from './CodeSheet';
import Stride from './soon/Stride';
import Wake from './soon/Wake';

/* Coming soon: Resub, Lift, Stride and Wake, built from the v3 designs
   (Figma "Mylo · Coming soon apps v3"). Each app runs every screen as a real
   preview with your own rooms and what you type, so you can feel how it
   will run. Nothing is saved, sent or charged until it opens. */

export type SoonId = 'resub' | 'lift' | 'stride' | 'wake';
export const SOON: { id: SoonId; title: string; sub: string; tone: string; icon: string }[] = [
  { id: 'resub', title: 'Resub', sub: 'Split a subscription with your room', tone: 'violet', icon: 'M3 7h18M3 12h18M7 17h10M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z' },
  { id: 'lift', title: 'Lift', sub: 'Follow-along workouts with a timer', tone: 'orange', icon: 'M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11' },
  { id: 'stride', title: 'Stride', sub: 'Your runs, with Strava', tone: 'green', icon: 'M13 4a1.5 1.5 0 1 0 3 0 1.5 1.5 0 0 0-3 0M7 21l3-6 3 2v4M10 15l2-6 4 3 3-1M8 10l4-1' },
  { id: 'wake', title: 'Wake', sub: 'An alarm you can\u2019t snooze', tone: 'blue', icon: 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4l2 2M5 3L2 6M22 6l-3-3' }
];

export function SoonIcon({ id, size = 44 }: { id: SoonId; size?: number }) {
  const s = SOON.find(x => x.id === id)!;
  return (
    <span className={`sn-ico is-${s.tone}`} style={{ width: size, height: size }} aria-hidden>
      <svg width={size * 0.5} height={size * 0.5} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={s.icon} /></svg>
    </span>
  );
}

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
