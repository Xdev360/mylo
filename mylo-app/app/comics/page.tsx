import { NeedApp } from '@/components/apps/AppPage';
import Comics from '@/components/comics/Comics';
import { Suspense } from 'react';

export const metadata = { title: 'Comics · Mylo' };
export default function Page() { return <Suspense><NeedApp app="comics"><Comics /></NeedApp></Suspense>; }
