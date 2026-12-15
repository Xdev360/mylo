'use client';

import SharedGoals from './SharedGoals';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import ScreenHeader from '../ScreenHeader';
import Sheet from '../Sheet';
import { Avatar, Gate, PhotoPreview, RIcon, RoomBadge, Row, Toggle, useToast } from './ui';
import Confirm from '@/components/system/Confirm';
import { supabase } from '@/lib/supabase';
import { CHAT_COLOURS, WALLPAPERS, caps, errText, people, rooms, useRoom, type Disappear, type Notify, type Room } from '@/lib/rooms';

/* CT18 · Chat settings: colour, wallpaper and the chat's switches. */

export function Choices<T extends string>({ open, title, sub, options, value, onPick, onClose }: {
  open: boolean; title: string; sub?: string; options: readonly T[]; value: T; onPick: (v: T) => void; onClose: () => void;
}) {
  return (
    <Sheet open={open} onClose={onClose} title={title} sub={sub} labelId={`r-choice-${title.replace(/\W+/g, '-')}`}>
      <div className="card list r-choices" role="radiogroup" aria-label={title}>
        {options.map(o => (
          <button key={o} type="button" role="radio" aria-checked={o === value} className="r-choice" onClick={() => { onPick(o); onClose(); }}>
            <span>{o}</span>{o === value && <img src="/figma/rooms/selected.svg" alt="" width={24} height={24} />}
          </button>
        ))}
      </div>
    </Sheet>
  );
}

export function LeaveSheet({ room, open, onClose }: { room: Room; open: boolean; onClose: () => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [toast, say] = useToast();
  async function leave() {
    if (busy) return;
    setBusy(true);
    try { await rooms.leave(room.id); onClose(); router.replace('/rooms'); }
    catch (e) { say(errText(e)); setBusy(false); }
  }
  return (
    <Sheet open={open} onClose={onClose} title={`Leave ${room.name}?`} sub="You will lose access to the chat and shared goals. Friends can invite you back." labelId="r-leave-title">
      <div className="r-two">
        <button type="button" className="r-btn-soft" onClick={onClose}>Stay</button>
        <button type="button" className="btn-primary r-btn-danger" onClick={leave} aria-busy={busy} aria-disabled={busy}>Leave room</button>
      </div>
      {toast}
    </Sheet>
  );
}

export function useGone(ready: boolean, room: unknown, to = '/chats') {
  const router = useRouter();
  useEffect(() => { if (ready && !room) router.replace(to); }, [ready, room, router, to]);
}

export default function ChatSettings({ id }: { id: string }) {
  const { ready, signedOut, error, retry, room, all } = useRoom(id);
  const [sheet, setSheet] = useState<null | 'notify' | 'disappear' | 'leave' | 'block'>(null);
  const [peeking, setPeeking] = useState(false);
  const [toast, say] = useToast();
  useGone(ready, room && !room.peek ? room : null);
  if (!ready || !room || room.peek) return <Gate signedOut={signedOut} error={error} retry={retry} />;
  const since = new Date(room.createdAt).toLocaleDateString('en-GB', { month: 'long' });
  const media = all.filter(m => !m.deleted && (m.kind === 'photo' || m.kind === 'voice')).length;
  const pinned = room.pinned.filter(p => all.some(m => m.id === p && !m.deleted));
  const set = (patch: Partial<Room>) => { rooms.update(room.id, patch).catch(e => say(errText(e))); };
  // CT18 shows City night, Forest and Sky; the one in use always comes first.
  const row = ['city', 'forest', 'sky', 'sunrise', 'beach', 'space'].map(id => WALLPAPERS.find(w => w.id === id)!);
  const current = row.find(w => w.id === room.wallpaper);
  const firstThree = (current ? [current, ...row.filter(w => w !== current)] : row).slice(0, 3);

  const peer = room.privateWith ? room.members.find(m => m.id === room.privateWith) : undefined;
  const toggleMute = () => { set({ muted: !room.muted }); say(room.muted ? 'Notifications on' : 'Chat muted'); };
  const actions: { label: string; icon: string; href?: string; onClick?: () => void; on?: boolean }[] = peer ? [
    ...(peer.username ? [{ label: 'Profile', icon: 'eye', href: `/u/${peer.username}` }] : []),
    { label: 'Theme', icon: 'palette', href: `/chats/${room.id}/wallpaper` },
    { label: room.muted ? 'Unmute' : 'Mute', icon: 'bell', onClick: toggleMute, on: room.muted },
    { label: 'Media', icon: 'photo', href: `/chats/${room.id}/media` }
  ] : [
    { label: 'Members', icon: 'room', href: `/rooms/${room.id}/members` },
    { label: 'Invite', icon: 'user-plus', href: `/rooms/${room.id}/members?invite=1` },
    { label: room.muted ? 'Unmute' : 'Mute', icon: 'bell', onClick: toggleMute, on: room.muted },
    { label: 'Media', icon: 'photo', href: `/chats/${room.id}/media` }
  ];

  return (
    <main className="screen on-desk r-settings cs-page">
      <ScreenHeader title={peer ? 'Chat info' : 'Room info'} fallback={`/chats/${room.id}`} />
      <section className="r-settings-hero cs-hero">
        {peer
          ? <button type="button" className="r-avatar-tap" aria-label={`See ${peer.name}'s picture`} onClick={() => setPeeking(true)}><Avatar name={peer.name} size={88} id={peer.id} /></button>
          : <RoomBadge room={room} size={88} />}
        {peer && <PhotoPreview id={peer.id} name={peer.name} open={peeking} onClose={() => setPeeking(false)} />}
        <h2 className="r-settings-name">{room.name}</h2>
        <p className="t-body-s c-2">{peer?.username ? `@${peer.username}` : people(room)}  ·  since {since}</p>
      </section>

      <nav className="cs-actions" aria-label="Quick actions">
        {actions.map(a => {
          const inner = <><span className="cs-action-icon"><RIcon name={a.icon} size={22} /></span><span className="cs-action-label">{a.label}</span></>;
          return a.href
            ? <Link key={a.label} href={a.href} className="cs-action">{inner}</Link>
            : <button key={a.label} type="button" className={`cs-action${a.on ? ' is-on' : ''}`} aria-pressed={a.on} onClick={a.onClick}>{inner}</button>;
        })}
      </nav>

      <section className="cs-sec">
        <h3 className="cs-title">{peer ? 'Goals you share' : 'Goals in this room'}</h3>
        <SharedGoals room={room} phone />
      </section>

      <section className="cs-sec">
        <h3 className="cs-title">Look</h3>
        <div className="cs-card">
          <div className="cs-line">
            <span className="cs-line-label">Chat colour</span>
            <div className="r-colours cs-colours" role="radiogroup" aria-label="Chat colour">
              {CHAT_COLOURS.map(c => (
                <button key={c} type="button" role="radio" aria-checked={room.colour === c} aria-label={c === 'var(--primary)' ? 'Ink' : c}
                        className={`r-colour${room.colour === c ? ' is-on' : ''}`} style={{ '--c': c } as React.CSSProperties} onClick={() => set({ colour: c })} />
              ))}
            </div>
          </div>
          <div className="cs-line is-col">
            <span className="cs-line-label">Wallpaper</span>
            <div className="r-wallrow">
              <button type="button" aria-label="Default background" aria-pressed={!room.wallpaper}
                      className={`r-wall is-default${!room.wallpaper ? ' is-on' : ''}`} onClick={() => set({ wallpaper: null })}>Default</button>
              {firstThree.slice(0, 2).map(w => (
                <button key={w.id} type="button" aria-label={w.label} aria-pressed={room.wallpaper === w.id}
                        className={`r-wall${room.wallpaper === w.id ? ' is-on' : ''}`} onClick={() => set({ wallpaper: room.wallpaper === w.id ? null : w.id })}>
                  <img src={`/figma/rooms/wall-${w.id}.svg`} alt="" />
                </button>
              ))}
              <Link href={`/chats/${room.id}/wallpaper`} className="r-wall is-more" aria-label="All wallpapers"><RIcon name="chev" size={24} /></Link>
            </div>
          </div>
        </div>
      </section>

      <section className="cs-sec">
        <h3 className="cs-title">Chat</h3>
        <div className="cs-card r-rows">
          <Row icon="bell" label="Notifications" value={room.notify} onClick={() => setSheet('notify')} />
          <Row icon="pin" label="Pinned messages" value={String(pinned.length)} href={pinned.length ? `/chats/${room.id}#m-${pinned[pinned.length - 1]}` : `/chats/${room.id}`} />
          <Row icon="photo" label="Media and voice notes" value={String(media)} href={`/chats/${room.id}/media`} />
          {caps.disappear && <Row icon="lock-24" label="Disappearing messages" value={room.disappear} onClick={() => setSheet('disappear')} />}
          <Row icon="eye" label="Read receipts" right={<Toggle label="Read receipts" on={room.readReceipts} onChange={v => set({ readReceipts: v })} />} />
        </div>
      </section>

      {!peer && (
        <section className="cs-sec">
          <h3 className="cs-title">Room</h3>
          <div className="cs-card r-rows">
            <Row icon="room" label="Members" value={String(room.members.length)} href={`/rooms/${room.id}/members`} />
            <Row icon="settings" label="Room settings" href={`/rooms/${room.id}`} />
          </div>
        </section>
      )}

      <div className="cs-card r-rows">
        {peer ? <>
          <Row icon="ban" label="Block" danger onClick={() => setSheet('block')} />
          <Row icon="flag" label="Report" danger href="/report-a-bug" />
        </> : <>
          <Row icon="logout" label="Leave room" danger onClick={() => setSheet('leave')} />
          <Row icon="flag" label="Report room" danger href="/report-a-bug" />
        </>}
      </div>

      <Choices open={sheet === 'notify'} title="Notifications" options={['All messages', 'Check-ins and cheers', 'Off'] as const}
               value={room.notify} onPick={(v: Notify) => set({ notify: v })} onClose={() => setSheet(null)} />
      <Choices open={sheet === 'disappear'} title="Disappearing messages" options={['Off', '24 hours', '7 days'] as const}
               value={room.disappear} onPick={(v: Disappear) => set({ disappear: v })} onClose={() => setSheet(null)} />
      <LeaveSheet room={room} open={sheet === 'leave'} onClose={() => setSheet(null)} />
      {peer && <Confirm open={sheet === 'block'} title={`Block ${peer.name}?`} body="They cannot see your profile or message you. They are not told."
               confirmLabel="Block" cancelLabel="Cancel" onCancel={() => setSheet(null)}
               onConfirm={() => { setSheet(null); void supabase().rpc('set_block', { p_other: peer.id, p_on: true }).then(({ error: e }) => { if (e) say('Could not block right now'); else { say(`${peer.name} blocked`); window.dispatchEvent(new Event('mylo:social-refresh')); } }); }} />}
      {toast}
    </main>
  );
}
