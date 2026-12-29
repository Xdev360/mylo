'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Avatar, RIcon } from './ui';
import { usePeopleSearch } from '@/lib/account/people-search';
import { errText, rooms, type Room } from '@/lib/rooms';

/* For a room's owner and admins: find anyone by username as you type and add
   them straight into the room and its group chat. They get a notification. */
export default function AddToRoom({ room }: { room: Room }) {
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [added, setAdded] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const matches = usePeopleSearch(q);
  const inRoom = (id: string) => added.includes(id) || room.members.some(m => m.id === id);

  async function add(id: string, name: string) {
    setBusy(id); setNote('');
    try { await rooms.add(room.id, id); setAdded(a => [...a, id]); setNote(`${name} is in ${room.name} now`); }
    catch (e) { setNote(errText(e)); }
    finally { setBusy(null); }
  }

  return (
    <div className="card r-friends r-addroom">
      <div className="r-friends-head">
        <h2 className="r-friends-title">Add people</h2>
        <span className="t-caption c-3">{room.members.length} in {room.name}</span>
      </div>
      <label className="r-friend-search">
        <RIcon name="search" size={18} className="c-3" />
        <span className="sr-only">Add someone to {room.name} by username</span>
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search a username to add" autoCapitalize="none" autoCorrect="off" spellCheck={false} enterKeyHint="search" />
      </label>
      {matches && matches.length === 0 && <p className="t-caption c-3 r-friend-note">No one matches @{q.trim().replace(/^@/, '')}</p>}
      {matches?.map(f => (
        <div key={f.id} className="r-friend-row">
          <Avatar name={f.name} size={40} id={f.id} />
          <Link href={`/u/${f.username}`} className="r-friend-text"><span className="r-chatrow-name">{f.name}</span><span className="r-chatrow-last">@{f.username}</span></Link>
          {inRoom(f.id)
            ? <span className="r-pill is-quiet"><RIcon name="check" size={16} />In room</span>
            : <button type="button" className="r-pill is-ink" onClick={() => add(f.id, f.name)} disabled={busy === f.id} aria-busy={busy === f.id || undefined}><RIcon name="user-plus" size={16} />Add</button>}
        </div>
      ))}
      {note && <p className="t-caption c-2 r-friend-note" role="status">{note}</p>}
    </div>
  );
}
