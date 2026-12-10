'use client';

import { useSearchParams } from 'next/navigation';
import JoinRoom from '@/components/rooms/JoinRoom';

/* The address's ?query, read on the device, so the page itself is a fixed
   file that is ready before it is asked for. */
export default function FromQuery() {
  const q = useSearchParams();
  return <JoinRoom code={q.get('code') ?? ''} />;
}
