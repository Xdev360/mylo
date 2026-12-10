'use client';

import { useSearchParams } from 'next/navigation';
import { Back } from '@/components/goals/Moments';

/* The address's ?query, read on the device, so the page itself is a fixed
   file that is ready before it is asked for. */
export default function FromQuery() {
  const q = useSearchParams();
  const days = q.get('days');
  return <Back days={Number(days) || undefined} />;
}
