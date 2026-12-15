'use client';

import SharedGoals from './SharedGoals';
import FriendsCard from './FriendsCard';
import AddToRoom from './AddToRoom';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import Chat from './Chat';
import { Avatar, Gate, RIcon, RoomTile, morphOpen, useDesk } from './ui';
import { NewRoomSheet } from './YourRooms';
import { useStore } from '@/lib/store';
import { todayIso } from '@/lib/dates';
import { ME, lastMessage, listTime, preview, rooms, useRooms, type Message, type Room } from '@/lib/rooms';
import Confirm, { CONFIRMS } from '@/components/system/Confirm';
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

/* R1 · The Rooms tab: you are inside one room at a time, like the old app.
   The room's name sits at the top (tap it to switch rooms). Three tabs:
   Chat (Mylo and the room's chat), Goals (what members shared with the room)
   and People (the room key, everyone in it, and Leave room). */
const CURRENT = 'mylo.rooms.current.v1';
export function useCurrentRoom(list: { room: Room }[]) {
  const [id, setId] = useLocal<string | null>(CURRENT, null);
  const room = list.find(l => l.room.id === id)?.room ?? list[0]?.room;
  return [room, setId] as const;
}

function Phone({ list, people }: { list: { room: Room; last?: Message }[]; people: { room: Room; last?: Message }[] }) {
  const router = useRouter();
  const [tab, setTab] = useState<'Chat' | 'Goals' | 'People'>('Chat');
  const [creating, setCreating] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [room, setCurrent] = useCurrentRoom(list);
  const [copied, setCopied] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [opening, setOpening] = useState<string | null>(null);
  const [leaveBusy, setLeaveBusy] = useState(false);
  const last = list.find(l => l.room.id === room?.id)?.last;
  const others = room ? room.members.filter(m => m.id !== ME) : [];
  const admin = room?.members.find(m => m.id === ME)?.role !== 'member';

  if (!room) return (
    <main className="screen r-chats">
      <header className="r-chats-top"><h1 className="r-h1">Chats</h1></header>
      {/* No room needed to chat: Mylo and private chats with friends come first. */}
      <div className="card list r-chatlist">
        <Link href="/ai" className="r-chatrow">
          <span className="r-mylo-face is-icon"><img src="/icon-192.png?v=20261214" alt="" /></span>
          <span className="r-chatrow-text">
            <span className="r-chatrow-name">Mylo <span className="r-ai-tag">AI</span></span>
            <span className="r-chatrow-last">Want me to plan your evening?</span>
          </span>
          <span className="r-chatrow-side"><span className="t-caption c-3">AI</span></span>
        </Link>
        {people.filter(p => p.room.privateWith).sort((x, y) => (Date.parse(y.last?.at ?? '') || 0) - (Date.parse(x.last?.at ?? '') || 0)).map(({ room: pr, last: pl }) => (
          <Link key={pr.id} href={`/chats/${pr.id}`} className="r-chatrow">
            <Avatar name={pr.name} size={48} id={pr.privateWith} />
            <span className="r-chatrow-text">
              <span className="r-chatrow-name">{pr.name}</span>
              <span className="r-chatrow-last">{pl ? preview(pl) : 'Private chat · say hi'}</span>
            </span>
            <span className="r-chatrow-side"><span className="t-caption c-3">{pl ? listTime(pl.at) : ''}</span></span>
          </Link>
        ))}
      </div>
      <section className="r-firstroom" aria-label="You are not in a room">
        <span className="r-firstroom-mylo"><img src="/figma/rooms/mylo-chat.svg" alt="" /></span>
        <h2 className="r-h3">You&rsquo;re not in a room</h2>
        <p className="t-body-s c-2">You can chat with friends without one. Make a room to bring a few people together, or join a friend&rsquo;s room with their key.</p>
        <button type="button" className="btn-primary" onClick={() => setCreating(true)}>Create a room</button>
        <div className="card list r-homelinks">
          <Link href="/rooms/join" className="r-homelink"><RIcon name="key" size={20} /><span>Join with a key</span></Link>
          <Link href="/rooms/find" className="r-homelink"><RIcon name="search" size={20} /><span>Find a room to join</span></Link>
        </div>
        <FriendsCard />
      </section>
      <NewRoomSheet open={creating} onClose={() => setCreating(false)} />
    </main>
  );

  return (
    <main className="screen r-chats">
      <header className="r-chats-top">
        <button type="button" className="r-switch" onClick={() => setSwitching(true)} aria-haspopup="dialog" aria-label={`${room.name}. Switch room`}>
          <RoomTile room={room} className="r-switch-cover" />
          <span className="r-switch-text">
            <span className="r-switch-name">{room.name}</span>
            <span className="r-switch-meta">{room.members.length} {room.members.length === 1 ? 'member' : 'members'}{admin ? ' · Admin' : ''}</span>
          </span>
          <RIcon name="chev-down" size={20} className="r-switch-chev" />
        </button>
        <div className="r-chats-actions">
          <Link href={`/rooms/${room.id}`} className="round-btn" aria-label="Room settings"><RIcon name="settings" size={22} /></Link>
        </div>
      </header>
      <div className="r-seg" role="tablist" aria-label="Room" style={{ '--i': ['Chat', 'Goals', 'People'].indexOf(tab), '--n': 3 } as React.CSSProperties}>
        {(['Chat', 'Goals', 'People'] as const).map(t => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} className={tab === t ? 'is-on' : ''} onClick={() => setTab(t)}>{t}</button>
        ))}
      </div>

      {tab === 'Chat' && (
        <div className="card list r-chatlist">
          <Link href="/ai" className="r-chatrow">
            <span className="r-mylo-face is-icon"><img src="/icon-192.png?v=20261214" alt="" /></span>
            <span className="r-chatrow-text">
              <span className="r-chatrow-name">Mylo <span className="r-ai-tag">AI</span></span>
              <span className="r-chatrow-last">Want me to plan your evening?</span>
            </span>
            <span className="r-chatrow-side"><span className="t-caption c-3">AI</span></span>
          </Link>
          {/* Everything after Mylo goes newest first: the room's chat and every
              private chat, so whoever just wrote rises to the top. */}
          {(() => {
            const at = (m?: Message, fallback?: string) => Date.parse(m?.at ?? fallback ?? '') || 0;
            const rows: { key: string; at: number; node: React.ReactNode }[] = [];
            rows.push({ key: room.id, at: at(last, room.createdAt), node: (
              <Link key={room.id} href={`/chats/${room.id}`} className="r-chatrow" onClick={e => morphOpen(e.currentTarget)}>
                <RoomTile room={room} className="r-chatrow-cover" />
                <span className="r-chatrow-text">
                  <span className="r-chatrow-name">{room.members.length === 2 ? others[0]?.name || room.name : room.name}{room.muted && <RIcon name="bell" size={14} className="c-3 r-muted" />}</span>
                  <span className="r-chatrow-last">{last ? preview(last) : 'No messages yet'}</span>
                </span>
                <span className="r-chatrow-side"><span className="t-caption c-3">{listTime(last?.at ?? room.createdAt)}</span></span>
              </Link>) });
            if (room.members.length > 2) for (const m of others) {
              const pv = people.find(p => p.room.privateWith === m.id);
              const body = <>
                <Avatar name={m.name} size={48} id={m.id} />
                <span className="r-chatrow-text">
                  <span className="r-chatrow-name">{m.name}</span>
                  <span className="r-chatrow-last">{pv?.last ? preview(pv.last) : 'Private chat · say hi'}</span>
                </span>
                <span className="r-chatrow-side"><span className="t-caption c-3">{pv?.last ? listTime(pv.last.at) : ''}</span></span>
              </>;
              rows.push({ key: m.id, at: at(pv?.last), node: pv
                ? <Link key={m.id} href={`/chats/${pv.room.id}`} className="r-chatrow">{body}</Link>
                : <button key={m.id} type="button" className="r-chatrow" disabled={opening === m.id} aria-busy={opening === m.id || undefined}
                          onClick={async () => { setOpening(m.id); try { const id = await rooms.openPrivate(room.id, m.id); router.push(`/chats/${id}`); } catch { setOpening(null); } }}>{body}</button> });
            }
            for (const { room: pr, last: pl } of people.filter(p => p.room.privateWith && !room.members.some(m => m.id === p.room.privateWith))) {
              rows.push({ key: pr.id, at: at(pl), node: (
                <Link key={pr.id} href={`/chats/${pr.id}`} className="r-chatrow">
                  <Avatar name={pr.name} size={48} id={pr.privateWith} />
                  <span className="r-chatrow-text">
                    <span className="r-chatrow-name">{pr.name}</span>
                    <span className="r-chatrow-last">{pl ? preview(pl) : 'Private chat · say hi'}</span>
                  </span>
                  <span className="r-chatrow-side"><span className="t-caption c-3">{pl ? listTime(pl.at) : ''}</span></span>
                </Link>) });
            }
            return rows.sort((x, y) => y.at - x.at).map(r => r.node);
          })()}
        </div>
      )}

      {tab === 'Goals' && (
        <section className="r-roomgoals" aria-label="Goals in this room">
          <Link href="/goals" className="r-sharegoal">
            <span className="r-sharegoal-tile"><RIcon name="plus" size={18} /></span>
            <span className="r-chatrow-text">
              <span className="r-chatrow-name">Share one of your goals</span>
              <span className="r-chatrow-last">Open a goal, then Share with a room</span>
            </span>
          </Link>
          <SharedGoals room={room} />
        </section>
      )}

      {tab === 'People' && (
        <section className="r-people" aria-label="People in this room">
          <div className="card r-keycard">
            <span className="t-caption c-2">Room key</span>
            <span className="r-key">{room.code}</span>
            <span className="t-caption c-3">Share it to let people into {room.name}</span>
            <div className="r-keyacts">
              <button type="button" className="r-pill is-quiet is-big" onClick={async () => { try { await navigator.clipboard.writeText(room.code); setCopied(true); setTimeout(() => setCopied(false), 1600); } catch {} }}><RIcon name={copied ? 'check' : 'copy'} size={18} />{copied ? 'Copied' : 'Copy key'}</button>
              <button type="button" className="r-pill is-ink is-big" onClick={() => { const text = `Join my room ${room.name} on Mylo with the key ${room.code}: https://app.staymylo.com/rooms/join?code=${room.code}`; if (navigator.share) navigator.share({ text }).catch(() => {}); else navigator.clipboard?.writeText(text); }}><RIcon name="share" size={18} />Share</button>
            </div>
          </div>
          {admin && <AddToRoom room={room} />}
          <FriendsCard />
          <h2 className="t-caption c-2 r-people-h">In this room · {room.members.length}</h2>
          <div className="card list">
            {room.members.map(m => {
              const inner = <><Avatar name={m.name || 'You'} size={40} me={m.id === ME} id={m.id} /><span className="r-chatrow-text"><span className="r-chatrow-name">{m.id === ME ? 'You' : m.name}</span><span className="r-chatrow-last">{m.role === 'owner' ? 'Admin · made this room' : m.role === 'admin' ? 'Admin' : 'Member'}</span></span></>;
              return m.username && m.id !== ME
                ? <Link key={m.id} href={`/u/${m.username}`} className="r-chatrow">{inner}</Link>
                : <div key={m.id} className="r-chatrow">{inner}</div>;
            })}
          </div>
          <Link href={`/rooms/${room.id}/members`} className="r-btn-text">Manage members</Link>
          <button type="button" className="card r-leave-link" onClick={() => setLeaving(true)}>Leave {room.name}</button>
          <Confirm open={leaving} {...CONFIRMS.leaveRoom(room.name)} busy={leaveBusy}
                   onCancel={() => setLeaving(false)}
                   onConfirm={async () => { setLeaveBusy(true); try { await rooms.leave(room.id); setCurrent(null); router.replace('/rooms'); } finally { setLeaveBusy(false); setLeaving(false); } }} />
        </section>
      )}

      {switching && (
        <div className="r-sheet-scrim" onClick={() => setSwitching(false)}>
          <div className="r-switch-sheet" role="dialog" aria-label="Your rooms" onClick={e => e.stopPropagation()}>
            <span className="r-sheet-handle" />
            <h2 className="r-h3">Your rooms</h2>
            <p className="t-body-s c-2">You&rsquo;re in one room at a time. Pick where to go.</p>
            <div className="r-switch-list">
              {list.map(({ room: r }) => (
                <button key={r.id} type="button" className={`r-switch-row${r.id === room.id ? ' is-on' : ''}`} onClick={() => { setCurrent(r.id); setSwitching(false); setTab('Chat'); }}>
                  <RoomTile room={r} className="r-switch-cover" />
                  <span className="r-chatrow-text">
                    <span className="r-chatrow-name">{r.name}</span>
                    <span className="r-chatrow-last">{r.members.length} {r.members.length === 1 ? 'member' : 'members'} · {r.members.find(m => m.id === ME)?.role === 'member' ? 'Member' : 'Admin'}</span>
                  </span>
                  {r.id === room.id && <RIcon name="check" size={20} className="r-switch-tick" />}
                </button>
              ))}
            </div>
            <div className="r-switch-acts">
              <button type="button" className="r-switch-act" onClick={() => { setSwitching(false); setCreating(true); }}><span className="r-switch-acticon"><RIcon name="plus" size={20} /></span>Create a room</button>
              <button type="button" className="r-switch-act" onClick={() => router.push('/rooms/join')}><span className="r-switch-acticon"><RIcon name="key" size={20} /></span>Join with a key</button>
              <button type="button" className="r-switch-act" onClick={() => router.push('/rooms')}><span className="r-switch-acticon"><RIcon name="grid" size={20} /></span>Rooms home</button>
            </div>
          </div>
        </div>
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
          <h1 className="r-desk-h">Rooms</h1>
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
