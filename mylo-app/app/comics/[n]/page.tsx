import { NeedApp } from '@/components/apps/AppPage';
import { Reader } from '@/components/comics/Comics';
import { Suspense } from 'react';

export const metadata = { title: 'Comics · Mylo' };
export default async function Page({ params }: { params: Promise<{ n: string }> }) { const { n } = await params; return <Suspense><NeedApp app="comics"><Reader n={Number(n)} /></NeedApp></Suspense>; }
