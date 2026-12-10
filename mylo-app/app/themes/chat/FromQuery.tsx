'use client';

import { useSearchParams } from 'next/navigation';
import { ChatTheme } from '@/components/world/Themes';

/* The address's ?query, read on the device, so the page itself is a fixed
   file that is ready before it is asked for. */
export default function FromQuery() {
  const q = useSearchParams();
  return <ChatTheme room={q.get('name') ?? undefined} />;
}
