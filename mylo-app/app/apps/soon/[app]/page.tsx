import { Suspense } from 'react';
import { SoonApp } from '@/components/apps/Soon';

export const metadata = { title: 'Apps · Mylo' };
export function generateStaticParams() { return ['resub', 'lift', 'stride', 'wake'].map(app => ({ app })); }

export default async function Page({ params }: { params: Promise<{ app: string }> }) {
  const { app } = await params;
  return <Suspense fallback={<main className="screen on-desk" aria-busy="true" />}><SoonApp id={app} /></Suspense>;
}
