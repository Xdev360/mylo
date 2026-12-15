'use client';

import SharedGoals from './SharedGoals';
import FriendsCard from './FriendsCard';
import SwipeRow from './SwipeRow';
import { Seal, roleColour } from '../profile/bits';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import Chat from './Chat';
import { Avatar, Gate, RIcon, RoomTile, morphOpen, useDesk } from './ui';
import { NewRoomSheet, RoomCard } from './YourRooms';
import { useStore } from '@/lib/store';
import { todayIso } from '@/lib/dates';
import { ME, lastMessage, listTime, preview, unreadOf, useRooms, type Message, type Room } from '@/lib/rooms';
import { useWarm } from '@/components/NavMotion';
import { useLocal } from '@/lib/local';

/* CT0 · Chats on a phone; DT5 · Rooms from 1024 up, where the list, the
   chat and the room's side panel sit side by side. Mylo's own chat is always
   first. Everything else is a room you made or joined, from your account. */

function useList() {
  const { ready, signedOut, error, retry, rooms, privates, messages, snap } = useRooms();
  const list = useMemo(() => {
    const out = rooms.filter(r => r.members.some(m => m.id === ME)).map(r => ({ room: r, last: lastMessage(messages[r.id] ?? []) as Message | undefined }));
    out.sort((a, b) => Date.parse(b.last?.at ?? b.room.createdAt) - Date.parse(a.last?.at ?? a.room.createdAt));
    return out;
  }, [rooms, messages]);
  const people = useMemo(() => privates.map(r => ({ room: r, last: lastMessage(messages[r.id] ?? []) as Message | undefined })), [privates, messages]);
  return { ready, signedOut, error, retry, list, people, spaceOf: snap.spaceOf };
}

export default function Chats({ id }: { id?: string }) {
  const desk = useDesk();
  const { ready, signedOut, error, retry, list, people, spaceOf } = useList();
  if (!ready) return <Gate signedOut={signedOut} error={error} retry={retry} className="screen" />;
  const open = id ? spaceOf[id] ?? id : undefined;
  if (desk) return <Desk id={open ?? list[0]?.room.id} list={[...list, ...people]} />;
  if (open) return <Chat id={open} />;
  return <Phone list={list} people={people} />;
}

/* A1 to A3 of the redesign: one Chats tab with three parts.
   Chats: Mylo first, then every room's chat and every private chat, newest on top.
   Rooms: the rooms you're in, as cards, with New room, join with a key, find one.
   People: friends, requests and finding anyone by username. */
const CURRENT = 'mylo.rooms.current.v1';
export function useCurrentRoom(list: { room: Room }[]) {
  const [id, setId] = useLocal<string | null>(CURRENT, null);
  const room = list.find(l => l.room.id === id)?.room ?? list[0]?.room;
  return [room, setId] as const;
}

type Part = 'Chats' | 'Rooms' | 'People';
function Phone({ list, people }: { list: { room: Room; last?: Message }[]; people: { room: Room; last?: Message }[] }) {
  const [tab, setTab] = useLocal<Part>('mylo.chats.tab.v1', 'Chats');
  const [creating, setCreating] = useState(false);
  const { messages } = useRooms();
  // Pinned chats sit under Mylo; archived ones wait under "Archived". Both are this device's own.
  const [pins, setPins] = useLocal<string[]>('mylo.chats.pins.v1', []);
  const [hidden, setHidden] = useLocal<string[]>('mylo.chats.archived.v1', []);
  const [showArchived, setShowArchived] = useState(false);
  const all = [...list, ...people.filter(p => p.room.privateWith)]
    .map(x => ({ ...x, at: Date.parse(x.last?.at ?? x.room.createdAt) || 0, pinned: pins.includes(x.room.id) }))
    .sort((x, y) => Number(y.pinned) - Number(x.pinned) || y.at - x.at);
  const rows = all.filter(x => !hidden.includes(x.room.id));
  const archivedRows = all.filter(x => hidden.includes(x.room.id));
  const togglePin = (id: string) => setPins(p => (p.includes(id) ? p.filter(x => x !== id) : [id, ...p]));
  const toggleArchive = (id: string) => setHidden(h => (h.includes(id) ? h.filter(x => x !== id) : [id, ...h]));
  return (
    <main className="screen r-chats">
      <header className="r-chats-top">
        <h1 className="r-h1">Chats</h1>
        <div className="r-chats-actions">
          <Link href="/search" className="round-btn" aria-label="Search"><RIcon name="search" size={20} /></Link>
          <button type="button" className="round-btn" aria-label="New room" onClick={() => setCreating(true)}><RIcon name="compose" size={20} /></button>
        </div>
      </header>
      <div className="r-seg" role="tablist" aria-label="Chats" style={{ '--i': ['Chats', 'Rooms', 'People'].indexOf(tab), '--n': 3 } as React.CSSProperties}>
        {(['Chats', 'Rooms', 'People'] as const).map(t => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} className={tab === t ? 'is-on' : ''} onClick={() => setTab(t)}>{t}</button>
        ))}
      </div>

      {tab === 'Chats' && (
        <div className="card list r-chatlist">
          <Link href="/ai" className="r-chatrow" style={{ '--i': 0 } as React.CSSProperties}>
            <span className="r-mylo-face is-icon"><img src="/icon-192.png?v=20261214" alt="" /></span>
            <span className="r-chatrow-text">
              <span className="r-chatrow-name">Mylo <span className="r-ai-tag">AI</span></span>
              <span className="r-chatrow-last">Want me to plan your evening?</span>
            </span>
            <span className="r-chatrow-side"><span className="t-caption c-3">AI</span></span>
          </Link>
          {(showArchived ? archivedRows : rows).map(({ room, last, pinned }, i) => {
            const isPrivate = !!room.privateWith;
            const others = room.members.filter(m => m.id !== ME);
            const unread = unreadOf(room.id);
            return (
              <SwipeRow key={room.id} pinned={pinned} archived={showArchived} onPin={() => togglePin(room.id)} onArchive={() => toggleArchive(room.id)}>
              <Link href={`/chats/${room.id}`} className={`r-chatrow${unread ? ' is-unread' : ''}`} style={{ '--i': i + 1 } as React.CSSProperties} onClick={e => morphOpen(e.currentTarget)}>
                {isPrivate ? <Avatar name={room.name} size={48} id={room.privateWith} /> : <RoomTile room={room} className="r-chatrow-cover" />}
                <span className="r-chatrow-text">
                  <span className="r-chatrow-name">{!isPrivate && room.members.length === 2 ? others[0]?.name || room.name : room.name}{isPrivate && others[0]?.badge && <Seal size={14} colour={roleColour(others[0].badge)} label={others[0].badge === 'founder' ? 'Founder of Mylo' : 'Mylo tester'} />}{room.muted && <RIcon name="bell" size={14} className="c-3 r-muted" />}</span>
                  <span className="r-chatrow-last">{last ? preview(last) : isPrivate ? 'Private chat · say hi' : `${room.members.length} people · say hi`}</span>
                </span>
                <span className="r-chatrow-side"><span className={`t-caption ${unread ? 'r-new-time' : 'c-3'}`}>{listTime(last?.at ?? room.createdAt)}</span>
                  {unread > 0 ? <span className="r-unread" aria-label={`${unread} new`}>{unread > 9 ? '9+' : unread}</span> : pinned && <RIcon name="pin" size={14} className="c-3" />}</span>
              </Link>
              </SwipeRow>
            );
          })}
          {(archivedRows.length > 0 || showArchived) && (
            <button type="button" className="r-chatrow r-archived-row" onClick={() => setShowArchived(v => !v)}>
              <span className="r-chatrow-text"><span className="r-chatrow-name">{showArchived ? 'Back to chats' : `Archived · ${archivedRows.length}`}</span>
              <span className="r-chatrow-last">{showArchived ? 'Slide a chat left to bring it back' : 'Chats you slid away'}</span></span>
            </button>
          )}
          {rows.length === 0 && (
            <div className="r-chatrow is-note">
              <span className="r-chatrow-text">
                <span className="r-chatrow-name">No chats yet</span>
                <span className="r-chatrow-last">Add a friend in People, or make a room in Rooms.</span>
              </span>
            </div>
          )}
        </div>
      )}

      {tab === 'Rooms' && (
        <section className="r-yours is-inline" aria-label="Your rooms">
          <div className="r-yours-head">
            <h2 className="r-h3">Your rooms</h2>
            <button type="button" className="r-pill-dark" onClick={() => setCreating(true)}>New room</button>
          </div>
          {list.map(({ room }) => (
            <RoomCard key={room.id} room={room} list={messages[room.id] ?? []} href={`/chats/${room.id}`}
                      action={<Link href={`/chats/${room.id}`} className="r-pill-soft" onClick={e => { const card = e.currentTarget.closest<HTMLElement>('.r-roomcard'); if (card) morphOpen(card); }}>Open</Link>} />
          ))}
          {list.length === 0 && <p className="t-body-s c-2 r-empty-note">You&rsquo;re not in a room yet. Make one for your crew, or join a friend&rsquo;s with their key.</p>}
          <Link href="/rooms/join" className="r-findcard">
            <span className="r-find-icon"><RIcon name="key" size={22} /></span>
            <span className="r-chatrow-text"><span className="r-chatrow-name">Join with a key</span><span className="t-caption c-2">Paste the key a friend sent you</span></span>
            <RIcon name="chev" size={22} className="c-3" />
          </Link>
          <Link href="/rooms/find" className="r-findcard">
            <span className="r-find-icon"><RIcon name="compass" size={22} /></span>
            <span className="r-chatrow-text"><span className="r-chatrow-name">Find a room to join</span><span className="t-caption c-2">Lifters, exam crews, writers and more</span></span>
            <RIcon name="chev" size={22} className="c-3" />
          </Link>
        </section>
      )}

      {tab === 'People' && (
        <section className="r-people" aria-label="People">
          <FriendsCard />
        </section>
      )}
      <NewRoomSheet open={creating} onClose={() => setCreating(false)} />
    </main>
  );
}

function Desk({ id, list }: { id?: string; list: { room: Room; last?: Message }[] }) {
  const router = useRouter();
  useWarm(list.map(l => `/chats/${l.room.id}`));
  const current = list.find(l => l.room.id === id)?.room;
  return (
    <main className="r-desk">
      <section className="r-desk-list" aria-label="Rooms">
        <header className="r-desk-list-head">
          <h1 className="r-desk-h">Chats</h1>
          <Link href="/rooms/new" className="r-head-icon" aria-label="New room"><RIcon name="plus-24" size={20} /></Link>
        </header>
        {list.map(({ room, last }) => (
          <button key={room.id} type="button" className={`r-desk-row${room.id === id ? ' is-on' : ''}`} aria-current={room.id === id ? 'page' : undefined}
                  onClick={() => router.push(`/chats/${room.id}`)}>
            <RoomTile room={room} className="r-desk-cover" />
            <span className="r-desk-row-text"><span className="r-desk-row-name">{room.name}</span><span className="r-desk-row-last">{last ? preview(last) : room.about || 'No messages yet'}</span></span>
            <span className="r-desk-row-time">{listTime(last?.at ?? room.createdAt)}</span>
          </button>
        ))}
        {list.length === 0 && (
          <div className="r-desk-empty">
            <Link href="/rooms/new" className="btn-primary">New room</Link>
            <Link href="/rooms/join" className="chip chip-plain">Got a code? Join a room</Link>
          </div>
        )}
      </section>
      {current ? <>
        <Chat id={current.id} desk />
        <Rail room={current} />
      </> : (
        <section className="r-desk-blank">
          <Link href="/rooms/find" className="r-findcard">
            <span className="r-find-icon"><RIcon name="compass" size={22} /></span>
            <span className="r-chatrow-text"><span className="r-chatrow-name">Find a room to join</span><span className="t-caption c-2">Lifters, exam crews, writers and more</span></span>
            <RIcon name="chev" size={22} className="c-3" />
          </Link>
        </section>
      )}
    </main>
  );
}

/* DT5's right panel: what the room shares today, and who is in it. Only your
   own day is known on this device, so only your row has a count. */
function Rail({ room }: { room: Room }) {
  const { items } = useStore();
  const mine = items.filter(i => i.date === todayIso() && i.kind !== 'goal');
  const done = mine.filter(i => i.done).length;
  return (
    <aside className="r-rail" aria-label="Room">
      <h2 className="r-rail-h">Goals in this room</h2>
      <SharedGoals room={room} />
      <h2 className="r-rail-h">Members</h2>
      <ul className="r-rail-members">
        {room.members.map(m => (
          <li key={m.id}>
            {m.username && m.id !== ME
              ? <Link href={`/u/${m.username}`} className="r-rail-person"><Avatar name={m.name} size={28} id={m.id} /><span className="r-rail-name">{m.name}</span></Link>
              : <><Avatar name={m.id === ME ? 'You' : m.name} size={28} me={m.id === ME} id={m.id} /><span className="r-rail-name">{m.id === ME ? 'You' : m.name}</span></>}
            {m.id === ME && mine.length > 0 && <span className="r-rail-count">{done} of {mine.length}</span>}
          </li>
        ))}
      </ul>
      <Link href={`/rooms/${room.id}/members`} className="r-rail-link t-body-s c-2">Members and roles</Link>
    </aside>
  );
}
