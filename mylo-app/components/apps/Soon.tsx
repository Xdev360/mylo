'use client';

import Link from 'next/link';
import '@/styles/soon.css';
import '@/styles/soon3.css';
import '@/styles/lift.css';
import { Head } from './ui';
import { useHydrated } from '@/lib/core/local';
import Resub from '@/components/apps/mini/Resub';
import Lift from '@/components/apps/mini/Lift';
import { NeedApp } from './AppPage';
import Stride from '@/components/apps/mini/Stride';
import Wake from '@/components/apps/mini/Wake';

export function SoonApp({ id }: { id: string }) {
  // Times and your rooms only exist on the phone: draw once it is ready.
  const hydrated = useHydrated();
  if (!hydrated) return <main className="screen on-desk sv" aria-busy="true" />;
  if (id === 'resub') return <NeedApp app="resub"><Resub /></NeedApp>;
  if (id === 'lift') return <NeedApp app="lift"><Lift /></NeedApp>;
  if (id === 'stride') return <NeedApp app="stride"><Stride /></NeedApp>;
  if (id === 'wake') return <NeedApp app="wake"><Wake /></NeedApp>;
  return <main className="screen on-desk"><Head title="Coming soon" fallback="/apps" /><p className="sn-muted">This one isn&apos;t here.</p><Link href="/apps">Back to apps</Link></main>;
}
