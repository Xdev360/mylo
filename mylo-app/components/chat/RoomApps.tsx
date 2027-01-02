'use client';

import '@/styles/home.css';
import '@/styles/store.css';
import { useRouter } from 'next/navigation';
import Sheet from '@/components/ui/Sheet';
import { GlassIcon, type Glass } from '@/components/apps/GlassIcon';
import { firstName, type Room } from '@/lib/rooms';
import { GROUP_APPS } from '@/lib/apps/catalogue';
import { useUnlocks } from '@/lib/apps/unlocks';

/* Apps from the chat's +: the ones made for two people or a room, opened for
   the people you are talking to. One you don't have yet opens its Store page. */
export default function RoomApps({ open, room, onClose, onGame, onSchedule }: { open: boolean; room: Room; onClose: () => void; onGame: () => void; onSchedule: () => void }) {
  const router = useRouter();
  const { has, outOf } = useUnlocks();
  const rid = encodeURIComponent(room.id);
  const to = (id: string): (() => void) | string => id === 'games' ? onGame
    : id === 'resub' ? `/apps/soon/resub${room.privateWith ? '' : `?room=${rid}`}`
    : id === 'challenges' ? `/challenges/new?room=${rid}` : GROUP_APPS.find(a => a.id === id)!.href;
  const items: { id: Glass; title: string; shut: boolean; go: () => void }[] = [
    ...GROUP_APPS.filter(a => has(a.id) || outOf(a.id) === 'code').map(a => { const shut = !has(a.id), t = to(a.id); return { id: a.id, title: a.title, shut, go: () => { onClose(); if (shut) router.push(`/store/${a.id}`); else if (typeof t === 'string') router.push(t); else t(); } }; }),
    { id: 'house', title: 'House', shut: false, go: () => { onClose(); router.push(`/house?room=${rid}`); } },
    { id: 'reads', title: 'Reads', shut: false, go: () => { onClose(); router.push(`/reads?room=${rid}`); } },
    ...(has('games') ? [{ id: 'games' as Glass, title: 'Hide and seek', shut: false, go: () => { onClose(); router.push(`/games/hide?room=${rid}`); } }] : []),
    ...(has('focus') ? [{ id: 'focus' as Glass, title: 'Focus', shut: false, go: () => { onClose(); router.push('/focus'); } }] : []),
    { id: 'wake', title: 'Plan a time', shut: false, go: () => { onClose(); onSchedule(); } },
    { id: 'store', title: 'More', shut: false, go: () => { onClose(); router.push('/store'); } }
  ];
  return (
    <Sheet open={open} onClose={onClose} title="Apps" sub={room.privateWith ? `Do something with ${firstName(room.name)}` : `Do something with ${room.name}`} labelId="room-apps">
      <div className="r-apps">{items.map(x => (
        <button key={x.title} type="button" className={x.shut ? 'is-shut' : ''} onClick={x.go} aria-label={x.shut ? `${x.title}, needs a code` : x.title}>
          <GlassIcon id={x.id} size={62} /><span>{x.title}</span>
          {x.shut && <em aria-hidden><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg></em>}
        </button>))}</div>
    </Sheet>
  );
}
