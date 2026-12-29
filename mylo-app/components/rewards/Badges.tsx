'use client';

import { useRouter } from 'next/navigation';
import ScreenHeader from '@/components/ui/ScreenHeader';
import BadgeStage from '@/components/motion/BadgeStage';
import BadgeWatcher from './BadgeWatcher';
import { shortDay, useRewards, type BadgeState } from '@/lib/rewards';

/* L3 · Badges (877:120945): every badge on a drum to spin, or all at once in a
   honeycomb. Wear an earned one (it is the badge pinned to your profile) or
   show a friend. */

const left = (b: BadgeState) => b.days ? (b.left === 1 ? '1 day to go' : `${b.left} days to go`) : b.goals ? `${b.left} to go` : 'Not yet';

export default function BadgesView() {
  const r = useRewards();
  const router = useRouter();
  if (!r.ready) return <main className="screen" aria-busy="true" />;
  const list = [...r.badges.filter(b => b.earned), ...r.badges.filter(b => !b.earned)];
  return (
    <main className="screen rw on-desk">
      <BadgeWatcher badges={r.badges} seen={r.state.seenBadges} onSeen={r.seeBadges} onPin={r.pin} />
      <ScreenHeader title="" fallback="/rewards" />
      <BadgeStage badges={list.map(b => ({ id: b.id, title: b.title, line: b.line ?? (b.days ? `${b.days} days in a row` : b.goals ? `${b.goals} ${b.goals === 1 ? 'goal' : 'goals'} finished` : 'Finish something with a friend'), earned: b.earned, when: b.at ? shortDay(b.at) : undefined, left: left(b) }))}
                  worn={r.state.pinned && r.badges.some(b => b.id === r.state.pinned && b.earned) ? r.state.pinned : null} onWear={id => r.pin(id as BadgeState['id'] | null)}
                  onShare={id => router.push(`/rewards/download?kind=badge&id=${id}`)} />
    </main>
  );
}
