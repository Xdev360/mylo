import { Suspense } from 'react';
import { NeedApp } from '@/components/apps/AppPage';
import { JournalView } from '@/components/goals/Journal';

export const metadata = { title: 'Journal · Mylo' };

export default function Page() {
  return <Suspense><NeedApp app="journal"><JournalView /></NeedApp></Suspense>;
}
