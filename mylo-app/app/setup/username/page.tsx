import { Suspense } from 'react';
import { SetupUsername } from '@/components/signin/Setup';

export const metadata = { title: 'Pick your username · Mylo' };

export default function Page() {
  return <Suspense fallback={<main className="si-root si" aria-busy="true" />}><SetupUsername /></Suspense>;
}
