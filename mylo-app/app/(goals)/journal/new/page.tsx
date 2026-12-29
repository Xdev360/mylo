import { Suspense } from 'react';
import { NeedApp } from '@/components/apps/AppPage';
import { JournalForm } from '@/components/goals/Journal';

export const metadata = { title: 'How was today? · Mylo' };

export default function Page() {
  return <Suspense><NeedApp app="journal"><JournalForm /></NeedApp></Suspense>;
}
