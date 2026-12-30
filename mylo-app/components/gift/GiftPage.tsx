'use client';

import { useRouter } from 'next/navigation';
import { useProfile } from '@/lib/account/profile';
import { GIFT, useLetter } from '@/lib/account/letters';
import GiftBox from './GiftBox';

/* The gift again, from its line in Notifications. */
export default function GiftPage() {
  const router = useRouter(), { profile } = useProfile(), gift = useLetter(GIFT);
  const back = () => (window.history.length > 1 ? router.back() : router.push('/today'));
  if (gift === undefined) return <main className="screen" aria-busy="true" />;
  if (gift === null) return <main className="screen gb-none"><h1 className="t-title">No gift here yet</h1><button type="button" className="btn-primary" onClick={() => router.push('/today')}>Back to Mylo</button></main>;
  return <main className="screen" aria-label="A gift for you"><GiftBox gift={gift} name={(profile.name || profile.username || '').trim()} onLater={back} onDone={back} /></main>;
}
