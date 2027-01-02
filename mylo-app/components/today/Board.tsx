'use client';

import '@/styles/board.css';
import '@/styles/rooms.css';
import { Caveat } from 'next/font/google';
import Link from 'next/link';
import { useMemo, useState, type ReactNode } from 'react';
import { Avatar, RoomTile } from '@/components/rooms/ui';
import { Face } from '@/components/home3d/PlayFace';
import { L } from '@/components/home3d/kit';
import { useSharedLook } from '@/components/home3d/useLook3d';
import Icon from '@/components/ui/Icon';
import { addDays, dayLetter, fromIso, iso, todayIso } from '@/lib/core/dates';
import { dayOfYear, softly } from '@/lib/core/softly';
import { goalsOf, nextUp, progress, useMeta } from '@/lib/goals';
import { useStore } from '@/lib/goals/store';
import { useRewards } from '@/lib/rewards';
import { ME, lastMessage, preview, unreadOf, useRooms } from '@/lib/rooms';
import { FILTERS, useBlocked, useHidden, useMe, usePosts } from '@/lib/social';

/* Today on a computer: a board that fills the screen, every tile yours.
   The first two are handed in by TodayView, which owns the ticking. */
const hand = Caveat({ subsets: ['latin'], weight: '700', display: 'swap', variable: '--font-note', preload: false });

export default function Board({ list, hero }: { list: ReactNode; hero: ReactNode }) {
  const look = L(useSharedLook());
  return (
    <div className={`bd ${hand.variable}`}>
      <section className="bd-t bd-list" aria-label="Today">{list}</section>
      <div className="bd-t bd-hero">{hero}</div>
      <Chats />
      <Week />
      <Chest look={look} />
      <Link href="/breathe" className="bd-t bd-breathe"><b>Take a minute</b><span>6 slow breaths</span><svg viewBox="0 0 260 130" preserveAspectRatio="none" aria-hidden><path d="M0 24C40 0 70 4 100 18s60 20 92 6 50-14 68-6v112H0Z" /></svg><i><Face look={look} face="calm" size={96} /></i></Link>
      <Link href="/streak" className="bd-t bd-note"><p>Day {dayOfYear()}.</p><p>{softly()}</p></Link>
      <TopGoal />
      <Vibe />
      <Link href="/house" className="bd-t bd-house"><b>Your house</b><span>Walk around</span><em aria-hidden /><u aria-hidden /><i><Face look={look} face="smile" size={84} /></i><s aria-hidden /></Link>
    </div>
  );
}

function Chats() {
  const { rooms, privates, messages } = useRooms();
  const rows = useMemo(() => [...rooms.filter(r => r.members.some(m => m.id === ME)), ...privates.filter(p => p.privateWith)]
    .map(room => ({ room, last: lastMessage(messages[room.id] ?? []) })).sort((a, b) => Date.parse(b.last?.at ?? b.room.createdAt) - Date.parse(a.last?.at ?? a.room.createdAt)).slice(0, 3), [rooms, privates, messages]);
  return (
    <section className="bd-t bd-chats" aria-label="Chats">
      {rows.map(({ room, last }) => { const n = unreadOf(room.id); return (
        <Link key={room.id} href={`/chats/${room.id}`} className="bd-chat">
          {room.privateWith ? <Avatar name={room.name} size={46} id={room.privateWith} /> : <RoomTile room={room} className="bd-room" />}
          <span><b>{room.name}</b><em>{last ? preview(last) : 'Say hi'}</em></span>
          {n > 0 && <strong aria-label={`${n} new`}>{n > 9 ? '9+' : n}</strong>}
          <i><Icon name="chevron-right" size={16} /></i>
        </Link>); })}
      {rows.length < 3 && <Link href={rows.length ? '/friends/add' : '/chats'} className="bd-chat is-add"><span className="bd-plus"><Icon name="plus-20" size={20} /></span><span><b>{rows.length ? 'Add a friend' : 'Start a chat'}</b><em>Goals go better with people</em></span><i><Icon name="chevron-right" size={16} /></i></Link>}
    </section>
  );
}

function Week() {
  const { week, current } = useRewards(), today = todayIso(), from = fromIso(week.monday), did = week.days[(new Date().getDay() + 6) % 7];
  return (
    <section className="bd-t bd-week" aria-label="This week">
      <Link href="/streak" className="bd-weektop"><span><b>{current} day streak</b><em>{did ? 'Today is in' : current ? 'Tick one to keep it' : 'Tick one to start it'}</em></span><img src="/figma/flame.svg" alt="" width={30} height={34} /></Link>
      <div>{week.days.map((on, i) => { const d = addDays(from, i), id = iso(d); return <Link key={id} href={id > today ? `/plan?day=${id}` : `/calendar?day=${id}`} className={`${on ? 'is-on' : ''}${id === today ? ' is-today' : ''}`} aria-label={`${d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric' })}${on ? ', done' : ''}`}><em>{dayLetter(d)}</em><b>{d.getDate()}</b></Link>; })}</div>
    </section>
  );
}

function Chest({ look }: { look: ReturnType<typeof L> }) {
  const { canOpen, chestOpen, openedThisWeek, week, keys } = useRewards();
  const line = canOpen ? 'Open it now' : openedThisWeek ? 'Opened this week' : !chestOpen ? 'Opens at Kindle' : week.isSunday ? 'You need a key' : keys > 0 ? (new Date().getDay() === 6 ? 'Opens tomorrow' : 'Opens Sunday') : `${week.toKey} more ${week.toKey === 1 ? 'day' : 'days'} for a key`;
  return <Link href="/chest" className="bd-t bd-chest"><i><Face look={look} face={canOpen ? 'laugh' : 'happy'} size={92} /></i><b>Chest day</b><span>{line}</span></Link>;
}

function TopGoal() {
  const { items } = useStore(), { all } = useMeta();
  const g = useMemo(() => goalsOf(items, all).filter(x => !x.done).map(x => ({ x, p: progress(x).pct })).sort((a, b) => b.p - a.p)[0], [items, all]);
  if (!g) return <Link href="/goals/new" className="bd-t bd-goal"><Ring pct={0} /><b>Pick a goal</b><span>It fills as you go</span></Link>;
  return <Link href={`/goals/${g.x.id}`} className="bd-t bd-goal"><Ring pct={g.p} /><b>{g.x.title}</b><span>{nextUp(g.x) || 'Open it'}</span></Link>;
}
const Ring = ({ pct }: { pct: number }) => <span className="bd-ring"><svg viewBox="0 0 112 112" aria-hidden><circle cx="56" cy="56" r="48" /><circle cx="56" cy="56" r="48" pathLength={100} strokeDasharray={`${pct} 100`} className={pct ? '' : 'is-none'} /></svg><b>{pct}%</b></span>;

function Vibe() {
  const [posts] = usePosts(), [hidden] = useHidden(), [blocked] = useBlocked(), me = useMe(), [bad, setBad] = useState('');
  const p = useMemo(() => posts.filter(x => x.kind === 'photo' && x.photos?.length && x.by.handle !== me.handle && !hidden.includes(x.id) && !blocked.includes(x.by.handle) && x.id !== bad).sort((a, b) => b.at - a.at)[0], [posts, hidden, blocked, me.handle, bad]);
  if (!p) return <Link href="/feed" className="bd-t bd-vibe is-none"><span className="bd-pic"><Icon name="plus-20" size={26} /></span><b>Vibe</b><em>Post the first photo</em></Link>;
  const n = Object.keys(p.reactions).length;
  return <Link href={`/feed/${p.id}`} className="bd-t bd-vibe"><span className="bd-pic"><img src={p.photos![0]} alt="" style={{ filter: FILTERS[p.filter ?? 'Normal'] }} onError={() => setBad(p.id)} /></span><b>{p.by.name.split(' ')[0]} on Vibe</b><em>{n ? `${n} ${n === 1 ? 'like' : 'likes'}` : 'See the photo'}</em></Link>;
}
