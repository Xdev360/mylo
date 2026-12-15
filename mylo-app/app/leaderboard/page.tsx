import { Suspense } from 'react';
import Leaderboard from '@/components/today/Leaderboard';

export const metadata = { title: 'Leaderboard · Mylo' };

export default function Page() {
  return <Suspense><Leaderboard /></Suspense>;
}
