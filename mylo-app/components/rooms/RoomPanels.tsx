'use client';

import Link from 'next/link';
import Face from '../today/Face';
import { RIcon } from './ui';
import { dayXp, ranked, useDayCircle, type DayPerson } from '@/lib/goals/day-circle';
import { useLook } from '@/lib/mylo';
import { useSession } from '@/lib/account/session';
import { type Room } from '@/lib/rooms';

/* B1 and B2 of the Chats redesign: a room's day and its board, as tabs above
   the chat. Only counts come from the server, never anyone's task titles. */

const first = (p: DayPerson) => (p.me ? 'You' : p.name.split(' ')[0]);

function useRoomDay(room: Room) {
  const list = useDayCircle(room.id);
  const { profile } = useSession();
  const [look] = useLook();
  const people = list === null ? null : ranked(list).map(p => (p.me ? { ...p, photo: profile?.avatar_url ?? p.photo, look: look as unknown as Record<string, unknown> } : p));
  const done = (people ?? []).reduce((n, p) => n + p.done, 0);
  const total = (people ?? []).reduce((n, p) => n + p.total, 0);
  const lead = people?.find(p => p.done > 0);
  const line = !people ? '' : !total ? 'Nobody has planned today yet.'
    : done === 0 ? 'Nobody has ticked anything yet. Go first.'
    : lead?.me ? 'You’re ahead. Keep it going.' : `${first(lead!)} is ahead with ${lead!.done}.`;
  return { people, done, total, line };
}

/* The thin live strip on top of the chat: the room's count, who leads. */
export function RoomStrip({ room, onOpen }: { room: Room; onOpen: () => void }) {
  const { people, done, total, line } = useRoomDay(room);
  if (!people || !total) return null;
  return (
    <button type="button" className="r-strip" onClick={onOpen} aria-label={`Room today, ${done} of ${total} done. Open Today`}>
      <span className="r-strip-faces">{people.slice(0, 3).map(p => <Face key={p.id} name={p.name} photo={p.photo} look={p.look} size={22} />)}</span>
      <span className="r-strip-text"><b>{done} of {total}</b> done · {line}</span>
      <RIcon name="chev" size={18} className="c-3" />
    </button>
  );
}

export function RoomToday({ room, onNudge, onCheer }: { room: Room; onNudge: (p: DayPerson) => void; onCheer: () => void }) {
  const { people, done, total, line } = useRoomDay(room);
  return (
    <section className="r-panel" aria-label={`${room.name} today`}>
      <div className="r-dayhero">
        <div>
          <p className="r-dayhero-k">Room today</p>
          <p className="r-dayhero-n">{people === null ? '…' : `${done} of ${total} done`}</p>
          <p className="r-dayhero-sub">{line}</p>
        </div>
        <span className="r-dayhero-faces">{(people ?? []).slice(0, 4).map(p => <Face key={p.id} name={p.name} photo={p.photo} look={p.look} size={32} />)}</span>
      </div>
      <h2 className="r-panel-h">People</h2>
      {people === null && <div className="r-daycard is-loading" aria-busy="true" />}
      {people?.map((p, i) => (
        <article key={p.id} className="r-daycard" style={{ '--i': i } as React.CSSProperties}>
          <header className="r-daycard-top">
            <Face name={p.name} photo={p.photo} look={p.look} size={40} />
            <span className="r-daycard-who">
              <span className="r-daycard-name">{p.me ? 'You' : p.name}</span>
              <span className="t-caption c-2">{!p.total ? 'Nothing planned yet' : p.done === p.total ? 'All done today' : `${p.total - p.done} left today`}</span>
            </span>
            <span className="r-daycard-n">{p.done} of {p.total}</span>
          </header>
          <div className="r-daycard-bar" role="progressbar" aria-valuemin={0} aria-valuemax={p.total} aria-valuenow={p.done}><span style={{ width: `${p.total ? Math.round(p.done / p.total * 100) : 0}%` }} /></div>
          <footer className="r-daycard-acts">
            {p.me
              ? <Link href="/today" className="r-pill-soft">Open my day</Link>
              : <>
                  <button type="button" className="r-pill-soft" onClick={() => onNudge(p)}>Nudge</button>
                  <button type="button" className="r-pill-soft" onClick={onCheer}>Cheer</button>
                </>}
          </footer>
        </article>
      ))}
      <p className="t-caption c-3 r-panel-note">Counts only. Task names stay private unless someone shares a goal with the room.</p>
    </section>
  );
}

export function RoomBoard({ room }: { room: Room }) {
  const { people } = useRoomDay(room);
  const list = (people ?? []).filter(p => p.total > 0 || p.me);
  const top = list[0]?.done ?? 0;
  return (
    <section className="r-panel" aria-label={`${room.name} board`}>
      <p className="t-body-s c-2">{new Date().getHours() >= 20 ? 'Today’s result. Final at midnight.' : 'Today so far. Ranked by tasks done.'}</p>
      <ol className="card list r-board">
        {people === null && <li className="r-board-row is-loading" aria-busy="true" />}
        {list.map((p, i) => (
          <li key={p.id} className={`r-board-row${p.me ? ' is-me' : ''}`} style={{ '--i': i } as React.CSSProperties}>
            <span className={`r-board-place${i < 3 && p.done > 0 ? ` is-${i + 1}` : ''}`}>{i + 1}</span>
            <Face name={p.name} photo={p.photo} look={p.look} size={36} />
            <span className="r-board-who">
              <span className="r-daycard-name">{first(p)}</span>
              <span className="r-board-bar"><span style={{ width: `${top ? Math.round(p.done / top * 100) : 0}%` }} /></span>
            </span>
            <span className="r-board-n">{p.done}<span className="t-caption c-3"> +{dayXp(p)} XP</span></span>
          </li>
        ))}
      </ol>
      <Link href={`/leaderboard?room=${encodeURIComponent(room.id)}`} className="r-btn-text">Open the full leaderboard</Link>
    </section>
  );
}

