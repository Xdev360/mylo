import { Suspense } from 'react';
import Store from '@/components/apps/Store';

export const metadata = { title: 'Store · Mylo' };

export default function Page() {
  return <Suspense fallback={<main className="screen on-desk" aria-busy="true" />}><Store /></Suspense>;
}
