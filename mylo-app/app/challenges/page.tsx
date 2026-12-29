import { Suspense } from 'react';
import { ChallengesList } from '@/components/games/Challenges';

export const metadata = { title: 'Challenges · Mylo' };

export default function Page() {
  return <Suspense><ChallengesList /></Suspense>;
}
