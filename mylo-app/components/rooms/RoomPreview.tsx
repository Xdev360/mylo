'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import Icon from '@/components/ui/Icon';
import { RoomCard } from './YourRooms';
import { Avatars, CoverArt, Gate, useToast, RoomSeal } from './ui';
import { useGone } from '@/components/chat/ChatSettings';
import { adminName, caps, errText, inToday, isMember, roomStreak, rooms, useRoom } from '@/lib/rooms';
import { canGoBack, goBack } from '@/components/shell/NavMotion';

/* LB7 · Room preview, and LB8 · Request sent once you ask. A room you are
   not in shows only its public face: name, picture, category, head count. */
export default function RoomPreview({ id }: { id: string }) {
  const router = useRouter();
  const { ready, signedOut, error, retry, room, all } = useRoom(id);
  const [busy, setBusy] = useState(false);
  const [toast, say] = useToast();
  useGone(ready, room, '/rooms/find');
  if (!ready || !room) return <Gate signedOut={signedOut} error={error} retry={retry} />;
  const mine = isMember(room);
  const admin = adminName(room);
  const back = () => (canGoBack() ? goBack(router) : router.replace('/rooms/find'));
  // Found by its code: ask with the code. Found in Find a room: ask by id.
  async function ask() {
    if (!room || busy) return;
    setBusy(true);
    try {
      if (room.code) { const r = await rooms.joinByCode(room.code); if (r.status === 'joined') router.push(`/chats/${r.id || room.id}`); }
      else if ((await rooms.ask(room.id)) === 'joined') router.push(`/chats/${room.id}`);
    } catch (e) { say(errText(e)); } finally { setBusy(false); }
  }

  if (room.asked && !mine) {
    return (
      <main className="screen on-desk r-sent">
        <header className="screen-header"><button type="button" className="back-btn" aria-label="Back" onClick={back}><Icon name="chevron-right" size={20} className="flip" /></button></header>
        <span className="r-sent-disc"><img src="/figma/rooms/mylo-sent.svg" alt="" /></span>
        <h1 className="r-sent-title">Request sent</h1>
        <p className="t-body c-2 r-center">{room.peek ? 'An admin' : admin} will see it. We will tell you when you are in.</p>
        <RoomCard room={room} list={all} href={`/rooms/${room.id}/preview`} action={null} />
        <span className="spacer" />
        <Link href="/rooms" className="btn-primary r-bottom-btn">Back to rooms</Link>
        {caps.cancelRequest && <button type="button" className="r-btn-text">Cancel request</button>}
      </main>
    );
  }

  const open = room.findable && !room.code;
  const full = open && room.members.length >= room.capacity;
  const others = room.members.filter(m => m.id !== 'me').map(m => m.name);
  const names = room.peek ? `${room.members.length} ${room.members.length === 1 ? 'person' : 'people'}` : room.members.length === 1 && mine ? 'Only you' : others.length > 3 ? `${others.slice(0, 3).join(', ')} and ${others.length - 3} others` : others.join(', ');
  return (
    <main className="r-preview">
      <div className="r-preview-hero">
        <CoverArt cover={room.cover} name={room.name} className="r-preview-cover" />
        <button type="button" className="back-btn r-preview-back" aria-label="Back" onClick={back}><Icon name="chevron-right" size={20} className="flip" /></button>
      </div>
      <section className="r-preview-panel">
        <div className="r-preview-tags">
          {room.category && <span className="r-tag-grey">{room.category}</span>}
          <span className="r-tag-blue">{room.findable ? 'Public' : 'Private'}</span>
        </div>
        <h1 className="r-preview-name">{room.name}<RoomSeal room={room} size={22} /></h1>
        {room.about && <p className="t-body c-2">{room.about}</p>}
        <div className="r-stats">
          <span className="r-stat"><b>{room.members.length} of {room.capacity}</b><span>Members</span></span>
          <span className="r-stat"><b>{roomStreak(all)}</b><span>Day streak</span></span>
          <span className="r-stat"><b>{inToday(all)}</b><span>In today</span></span>
        </div>
        <div className="r-preview-people"><Avatars members={room.members} size={28} /><span className="t-body-s c-2">{names}</span></div>
        {mine
          ? <Link href={`/chats/${room.id}`} className="btn-primary">Open</Link>
          : full
            ? <button type="button" className="btn-primary" disabled aria-disabled>Room is full</button>
            : <button type="button" className="btn-primary" onClick={ask} aria-busy={busy} aria-disabled={busy}>{open ? 'Join' : 'Ask to join'}</button>}
        <p className="t-caption c-3 r-center">{open ? (full ? 'Every seat is taken. Check back later.' : `Public room. ${room.capacity - room.members.length} ${room.capacity - room.members.length === 1 ? 'seat' : 'seats'} left.`) : room.peek ? 'An admin approves new members.' : admin === 'You' ? 'You are the admin and approve new members.' : `${admin} is the admin and approves new members.`}</p>
      </section>
      {toast}
    </main>
  );
}
