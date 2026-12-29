import { Suspense } from 'react';
import { NeedApp } from '@/components/apps/AppPage';
import Breathe from '@/components/apps/breathe/Breathe';

export const metadata = { title: 'Breathe · Mylo' };
export default function Page() { return <Suspense><NeedApp app="breathe"><Breathe /></NeedApp></Suspense>; }
