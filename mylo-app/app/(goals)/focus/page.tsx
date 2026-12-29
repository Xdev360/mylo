import { Suspense } from 'react';
import { NeedApp } from '@/components/apps/AppPage';
import Focus from '@/components/goals/Focus';

export const metadata = { title: 'Focus · Mylo' };

export default function Page() {
  return <Suspense><NeedApp app="focus"><Focus /></NeedApp></Suspense>;
}
