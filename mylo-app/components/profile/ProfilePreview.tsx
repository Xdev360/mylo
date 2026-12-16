'use client';

import '@/styles/preview.css';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import Icon from '@/components/Icon';
import Mylo from '@/components/world/Mylo';
import Room from './Room';
import { Avatar, RoleTag, Seal } from './bits';
import { DEFAULT_ROOM, type RoomState } from './room-data';
import { DEFAULT_LOOK, type Look } from '@/lib/world';
import { usePreview, type Preview } from '@/lib/preview';
import { useSession } from '@/lib/session';
import { requestFriend, respondFriend } from '@/lib/social-sync';
import { rooms } from '@/lib/rooms';

/* The mini profile (Figma "01 · Profile preview"): a small copy of someone's
   profile page. `full` is the share screen's card; `chat` is what a profile
   link opens into inside a chat. */
const num = (n: number) => n.toLocaleString('en-GB');
const levelSrc = (id: string) => (id === 'spark' ? '/figma/profile/level-spark.svg' : `/figma/rewards/level-${id}.svg`);

function Cover({ p, h }: { p: Preview; h: number }) {
  const look: Look = { ...DEFAULT_LOOK, ...(p.look ?? {}), shine: false };
  if (p.cover?.photo) return <div className="pv-cover" style={{ height: h }} aria-hidden><img src={p.cover.photo} alt="" /></div>;
  const room: RoomState = p.cover?.room && typeof p.cover.room === 'object' ? { ...DEFAULT_ROOM, ...(p.cover.room as Partial<RoomState>) } : DEFAULT_ROOM;
  return (
    <div className="pv-cover" style={{ height: h }} aria-hidden>
      <Room room={room} H={210} F={150} className="pv-room" />
      <Mylo look={look} shadow={false} className="pv-mylo" />
    </div>
  );
}

function Name({ p, size }: { p: Preview; size: 'l' | 's' }) {
  const role = p.badge === 'founder' || p.badge === 'tester' ? p.badge : null;
  return (
    <p className={`pv-name is-${size}`}>
      <span className="pv-name-text">{p.name}</span>
      {p.verified && <Seal size={size === 'l' ? 20 : 16} />}
      <RoleTag role={role} />
    </p>
  );
}

function Stats({ p }: { p: Preview }) {
  const c = p.card;
  if (!c) return null;
  return (
    <div className="pv-stats">
      {c.streak != null && (
        <span className="pv-stat"><span className={`pv-stat-ic${c.streak ? ' is-on' : ''}`}><Icon name="profile/streak" size={22} /></span>
          <span className="pv-stat-t"><b>{c.streak}</b><small>day streak</small></span></span>
      )}
      {c.level && (
        <span className="pv-stat"><img src={levelSrc(c.level.id)} alt="" width={24} height={24} />
          <span className="pv-stat-t"><b>{c.level.name}</b><small>Level {c.level.number}</small></span></span>
      )}
      {c.xp != null && (
        <span className="pv-stat"><span className="pv-stat-ic is-xp"><Icon name="profile/bolt" size={22} /></span>
          <span className="pv-stat-t"><b>{num(c.xp)}</b><small>XP</small></span></span>
      )}
    </div>
  );
}

function Wins({ p, big }: { p: Preview; big: boolean }) {
  if (!p.proofs.length) return null;
  return (
    <div className={`pv-wins${big ? ' is-big' : ''}`}>
      {p.proofs.slice(0, 3).map((w, i) => (
        <span key={i} className="pv-win">
          <img src={w.photo} alt={`Proof: ${w.title}`} loading="lazy" />
          {big && <span className="pv-win-chip"><span className="pv-win-ck"><Icon name="check" size={9} /></span>{w.title}</span>}
        </span>
      ))}
    </div>
  );
}

/* Add friend / Say hi, for someone else's card. */
function Actions({ p, compact }: { p: Preview; compact?: boolean }) {
  const router = useRouter();
  const { user } = useSession();
  const [tie, setTie] = useState(p.tie);
  const [busy, setBusy] = useState(false);
  if (user?.id === p.id) return null;
  async function add(e: React.MouseEvent) {
    e.preventDefault(); e.stopPropagation();
    if (!user) { router.push(`/signin?next=/u/${p.username}`); return; }
    if (busy || tie === 'friends' || tie === 'sent') return;
    setBusy(true);
    try {
      if (tie === 'incoming') { await respondFriend(p.id, true); setTie('friends'); }
      else { const r = await requestFriend(p.username); if (r === 'friends') setTie('friends'); else if (r === 'pending') setTie('sent'); }
    } finally { setBusy(false); }
  }
  async function hi(e: React.MouseEvent) {
    e.preventDefault(); e.stopPropagation();
    if (!user) { router.push(`/signin?next=/u/${p.username}`); return; }
    try { const chat = await rooms.openPrivate(null, p.id); router.push(`/chats/${chat}`); } catch { router.push(`/u/${p.username}`); }
  }
  const label = tie === 'friends' ? 'Friends' : tie === 'sent' ? 'Request sent' : tie === 'incoming' ? 'Accept' : 'Add friend';
  return (
    <div className="pv-acts">
      <button type="button" className={`pv-btn is-ink${tie === 'friends' || tie === 'sent' ? ' is-done' : ''}`} onClick={add} disabled={busy}>
        <Icon name={tie === 'friends' ? 'check' : 'profile/user-plus'} size={18} />{label}
      </button>
      {!compact && <button type="button" className="pv-btn" onClick={hi}>Say hi</button>}
    </div>
  );
}

export function PreviewCard({ p, self = false }: { p: Preview; self?: boolean }) {
  const link = `staymylo.com/u/${p.username}`;
  return (
    <article className="pv-card" aria-label={`${p.name}'s profile`}>
      <Cover p={p} h={150} />
      <div className="pv-body">
        <Avatar photo={p.photo} look={p.look} name={p.name} size={76} mode="initial" className="pv-avatar" />
        <div className="pv-who">
          <Name p={p} size="l" />
          <p className="pv-user">@{p.username}</p>
          {p.bio && <p className="pv-bio">{p.bio}</p>}
        </div>
        <Stats p={p} />
        {p.proofs.length > 0 && <p className="pv-head"><b>Recent wins</b></p>}
        <Wins p={p} big />
        {self ? <span className="pv-btn is-ink is-static"><Icon name="profile/user-plus" size={18} />Add me on Mylo</span> : <Actions p={p} />}
        <p className="pv-foot">
          <span className="pv-brand"><img src="/brand/mylo-logo-96.webp" alt="" width={22} height={22} />Mylo</span>
          <span className="pv-link">{link}</span>
        </p>
      </div>
    </article>
  );
}

/* Under a profile link sent in a chat. */
export function ProfileLinkCard({ username }: { username: string }) {
  const router = useRouter();
  const { data, done } = usePreview(username);
  if (!done) return <span className="pv-chat is-loading" aria-busy="true" />;
  if (!data) return null;
  const c = data.card;
  const meta = [`@${data.username}`, c?.streak != null ? `${c.streak} day streak` : null, c?.level ? `Level ${c.level.number}` : null].filter(Boolean).join(' · ');
  return (
    <div role="link" tabIndex={0} className="pv-chat" aria-label={`Open ${data.name}'s profile`}
         onClick={e => { e.stopPropagation(); router.push(`/u/${data.username}`); }}
         onKeyDown={e => { if (e.key === 'Enter') router.push(`/u/${data.username}`); }}
         onPointerDown={e => e.stopPropagation()}>
      <Cover p={data} h={84} />
      <span className="pv-chat-body">
        <Avatar photo={data.photo} look={data.look} name={data.name} size={52} mode="initial" className="pv-avatar is-s" />
        <Name p={data} size="s" />
        <span className="pv-user">{meta}</span>
        <Wins p={data} big={false} />
        <Actions p={data} compact />
      </span>
    </div>
  );
}
