'use client';

import { useSearchParams } from 'next/navigation';
import Download from '@/components/rewards/Download';

/* The address's ?query, read on the device, so the page itself is a fixed
   file that is ready before it is asked for. */
export default function FromQuery() {
  const q = useSearchParams();
  return <Download kind={q.get('kind') ?? 'card'} id={q.get('id') ?? undefined} vs={q.get('vs') ?? undefined} moves={q.get('moves') ?? undefined} />;
}
