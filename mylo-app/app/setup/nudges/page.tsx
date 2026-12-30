import { Suspense } from 'react';
import { SetupNudges } from '@/components/signin/Setup';

export const metadata = { title: 'Make your Mylo · Mylo' };

export default function Page() {
  return <Suspense fallback={<main className="si-root si" aria-busy="true" />}><SetupNudges /></Suspense>;
}
