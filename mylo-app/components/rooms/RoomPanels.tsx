'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import Face from '../today/Face';
import { RIcon } from './ui';
import { dayXp, ranked, useDayCircle, type DayPerson } from '@/lib/day-circle';
import { useLook } from '@/lib/world';
import { useSession } from '@/lib/session';
import { listTime, type Room } from '@/lib/rooms';

/* B1 and B2 of the Chats redesign: a room's day and its board, as tabs above
   the chat. Only counts come from the server, never anyone's task titles. */

const first = (p: DayPerson) => (p.me ? 'You' : p.name.split(' ')[0]);

export function useRoomDay(room: Room) {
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

/* The Testers room's Bugs and Ideas tabs: everything Mylo logged from #bug
   and #feature, newest first, with who sent it and where it stands. */
type Logged = { id: string; created_at: string; kind: 'bug' | 'feature'; title: string; status: string; reporter_name: string | null; reporter_username: string | null };
const STATUS: Record<string, string> = { new: 'Logged', fixing: 'Being fixed', fixed: 'Fixed', wontfix: 'Not planned' };

export function LoggedBoard({ room, kind }: { room: Room; kind: 'bug' | 'feature' }) {
  const [list, setList] = useState<Logged[] | null>(null);
  useEffect(() => {
    let live = true;
    const load = () => supabase().from('mylo_bugs_board').select('id,created_at,kind,title,status,reporter_name,reporter_username')
      .eq('space_id', room.id).eq('kind', kind).order('created_at', { ascending: false }).limit(100)
      .then(({ data }) => { if (live) setList((data ?? []) as Logged[]); });
    void load();
    const t = window.setInterval(load, 30000);
    return () => { live = false; window.clearInterval(t); };
  }, [room.id, kind]);
  const fixed = (list ?? []).filter(x => x.status === 'fixed').length;
  return (
    <section className="r-panel" aria-label={kind === 'bug' ? 'Bugs' : 'Ideas'}>
      <div className="r-dayhero">
        <div>
          <p className="r-dayhero-k">{kind === 'bug' ? 'Bugs found' : 'Ideas shared'}</p>
          <p className="r-dayhero-n">{list === null ? '…' : kind === 'bug' ? `${list.length} logged · ${fixed} fixed` : `${list.length} ideas`}</p>
          <p className="r-dayhero-sub">{kind === 'bug' ? 'Start a message with #bug to add one.' : 'Start a message with #feature to add one.'}</p>
        </div>
      </div>
      {list === null && <div className="r-daycard is-loading" aria-busy="true" />}
      {list?.length === 0 && <p className="t-body-s c-2 r-panel-note">{kind === 'bug' ? 'No bugs yet. Either Mylo is perfect or nobody has looked hard enough.' : 'No ideas yet. What would make Mylo better?'}</p>}
      {list?.map((b, i) => (
        <article key={b.id} className="r-logged" style={{ '--i': i } as React.CSSProperties}>
          <span className={`r-logged-dot is-${b.status}`} aria-hidden />
          <span className="r-logged-text">
            <span className="r-daycard-name">{b.title}</span>
            <span className="t-caption c-2">{b.reporter_name ?? 'Someone'} · {listTime(b.created_at)}</span>
          </span>
          <span className={`r-logged-status is-${b.status}`}>{kind === 'feature' && b.status === 'new' ? 'Noted' : STATUS[b.status] ?? b.status}</span>
        </article>
      ))}
    </section>
  );
}
