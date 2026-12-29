'use client';

import '@/styles/store.css';
import Link from 'next/link';
import ScreenHeader from '@/components/ui/ScreenHeader';
import { useStore } from '@/lib/goals/store';
import { useStreak } from '@/lib/goals';
import { useRooms } from '@/lib/rooms';
import { useUnlocks } from '@/lib/apps/unlocks';
import { LevelBadge } from '@/components/rewards/bits';
import { useRewards } from '@/lib/rewards';

/* Get to Ember: how far, and what gets you there. Only things Mylo can see
   for itself, and only what already gives XP. */
export default function Ember() {
  const { ember } = useUnlocks(), rw = useRewards(), { ready } = useStore(), streak = useStreak(), { rooms, privates } = useRooms();
  const xp = rw.ready ? rw.xp : 0, room = [...rooms, ...privates][0];
  const does: [string, string, string, string, boolean][] = [
    ['Tick things off', 'Every task and habit you finish counts', '/today', 'Go to Today', false],
    ['Finish the whole day', 'A day with everything ticked gives extra', '/today', 'See today', false],
    ['Come back tomorrow', ready && streak > 0 ? `${streak} ${streak === 1 ? 'day' : 'days'} in a row so far` : 'Coming back after a miss counts too', '/streak', 'My streak', streak > 0],
    [room ? 'Do it with your room' : 'Bring someone in', room ? 'People who are watched show up more' : 'Make a room for two, or for the whole crew', room ? `/chats/${room.id}` : '/rooms/new', room ? 'Open the room' : 'Make a room', !!room]
  ];
  return (
    <main className="screen on-desk st2 st3">
      <ScreenHeader title={ember ? 'You are on Ember' : 'Get to Ember'} fallback="/store" />
      <div className="st3-goal"><LevelBadge id="ember" size={104} /><div><b>{ember ? 'You made it' : `${(500 - xp).toLocaleString()} XP to go`}</b><p>{ember ? 'You can use the codes we post to open apps.' : 'Then you can use app codes'}</p><i><em style={{ width: `${Math.max(4, Math.min(100, xp / 5))}%` }} /></i><small>{Math.min(xp, 500).toLocaleString()} of 500 XP</small></div></div>
      <section><h2>What gets you there</h2><p>Mylo counts these by itself</p>
        <div className="st3-does">{does.map(([t, s, href, go]) => <div key={t}><span><b>{t}</b><small>{s}</small></span><Link href={href}>{go}</Link></div>)}</div></section>
      <Link href="/store" className="st2-btn is-soft">Back to the Store</Link>
    </main>
  );
}
