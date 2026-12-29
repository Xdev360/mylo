import { Suspense } from 'react';
import AppPage from '@/components/apps/AppPage';
import { STORE } from '@/lib/apps/catalogue';

export const metadata = { title: 'Store · Mylo' };
export function generateStaticParams() { return STORE.map(a => ({ id: a.id })); }

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Suspense fallback={<main className="screen on-desk" aria-busy="true" />}><AppPage id={id} /></Suspense>;
}
