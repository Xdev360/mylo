import { Suspense } from 'react';
import { NeedApp } from '@/components/apps/AppPage';
import { JournalSaved } from '@/components/goals/Journal';

export const metadata = { title: 'Saved · Mylo' };

export default function Page() {
  return <Suspense><NeedApp app="journal"><JournalSaved /></NeedApp></Suspense>;
}
