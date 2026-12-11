'use client';

import { useSession } from '@/lib/session';
import { useRoomShared } from '@/lib/sync';
import { ME, type Room } from '@/lib/rooms';

/* What the people in this room have chosen to share with it: each person's
   shared goals and tasks, with whether today's is done. Read from the
   account (room_shared_items), so it is the same on every device. Private
   goals never show here. */
export default function SharedGoals({ room, phone = false }: { room: Room; phone?: boolean }) {
  const { user } = useSession();
  const things = useRoomShared(room.id);
  if (!things) return null;
  const people = room.members
    .map(m => ({ m, list: things.filter(t => (m.id === ME ? t.userId === user?.id : t.userId === m.id)) }))
    .filter(p => p.list.length > 0);
  return (
    <div className={`r-shared${phone ? ' is-phone' : ''}`}>
      {people.length === 0
        ? <p className="t-caption c-3">Nothing shared yet. Turn on Share with a room on a goal and it shows here for everyone in {room.name}.</p>
        : people.map(({ m, list }) => (
          <div key={m.id} className="r-shared-person">
            <span className="t-caption c-2">{m.id === ME ? 'You' : m.name}</span>
            {list.map(t => (
              <div key={t.id} className="r-rail-card">
                <span className="r-rail-card-title">{t.title}</span>
                <span className="t-caption c-2">{t.done ? (t.daily ? 'Done today' : 'Done') : t.daily ? 'Not yet today' : 'In progress'}</span>
                <span className="r-rail-bar"><span style={{ width: t.done ? '100%' : '0%' }} /></span>
              </div>
            ))}
          </div>
        ))}
    </div>
  );
}
