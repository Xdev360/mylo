'use client';

import { useSearchParams } from 'next/navigation';
import { NewChallenge } from '@/components/games/Challenges';

/* The address's ?query, read on the device, so the page itself is a fixed
   file that is ready before it is asked for. */
export default function FromQuery() {
  const q = useSearchParams();
  return <NewChallenge dareTo={q.get('dare') ?? undefined} dare={q.get('kind') === 'dare'} />;
}
