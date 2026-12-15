'use client';
import '@/styles/rooms.css';

import Link from 'next/link';
import Icon from '@/components/Icon';
import ScreenHeader from '@/components/ScreenHeader';
import { useHydrated, useLocal } from '@/lib/local';
import { useEffect, useState } from 'react';
import { useActivity } from '@/lib/activity';
import { useShared } from '@/lib/social';
import { REQ_KEY, respondFriend, type Request } from '@/lib/social-sync';
import Face from '@/components/today/Face';
import { ranked, useDayCircle } from '@/lib/day-circle';
import { useDares, respondDare } from '@/lib/dares';
import PermissionPrimer from '@/components/system/PermissionPrimer';
import { enablePush, pushSupported } from '@/lib/push';
import { lastMessage, listTime, preview, unreadOf, useRooms } from '@/lib/rooms';
import { Avatar as RoomAvatar, RoomTile } from '@/components/rooms/ui';

/* New messages, one row per chat: the chat, its newest message and how many
   are new. Tapping opens the chat. */
function ChatNotes() {
  const { rooms, privates, messages } = useRooms();
  const list = [...rooms, ...privates]
    .map(room => ({ room, last: lastMessage(messages[room.id] ?? []), n: unreadOf(room.id) }))
    .filter(x => x.n > 0)
    .sort((a, b) => (b.last?.at ?? '').localeCompare(a.last?.at ?? ''));
  if (!list.length) return null;
  return (
    <section>
      <h2 className="pf-notes-h">Chats</h2>
      <div className="pf-note-group">
        {list.map(({ room, last, n }) => (
          <Link key={room.id} href={`/chats/${room.id}`} className="pf-note is-new pf-note-chat">
            {room.privateWith ? <RoomAvatar name={room.name} size={40} id={room.privateWith} /> : <RoomTile room={room} className="pf-note-tile" />}
            <span className="pf-note-text"><span className="pf-note-title">{room.name}</span>
              {last && <span className="pf-note-sub">{preview(last)}</span>}</span>
            <span className="pf-note-side">
              <span className="pf-note-time">{last ? listTime(last.at) : ''}</span>
              <span className="r-unread" aria-label={`${n} new`}>{n > 9 ? '9+' : n}</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

/* "Allow notifications": shown until the phone says yes, so replies,
   friend requests and your turn in a game reach you when Mylo is closed. */
function AllowCard() {
  const [state, setState] = useState<'hide' | 'ask' | 'denied'>('hide');
  const [primer, setPrimer] = useState(false);
  useEffect(() => {
    if (!pushSupported()) return;
    const p = Notification.permission;
    const t = setTimeout(() => setState(p === 'granted' ? 'hide' : p === 'denied' ? 'denied' : 'ask'), 0);
    if (p === 'granted') void enablePush().catch(() => {});
    return () => clearTimeout(t);
  }, []);
  if (state === 'hide') return null;
  return (
    <section className="pf-allow" aria-label="Allow notifications">
      <span className="pf-allow-icon"><Icon name="profile/bell" size={22} /></span>
      <span className="pf-allow-text">
        <span className="pf-allow-title">{state === 'denied' ? 'Notifications are off' : 'Allow notifications'}</span>
        <span className="pf-allow-sub">{state === 'denied' ? 'Turn them on for Mylo in your phone settings.' : 'Know when friends reply, cheer or it is your move.'}</span>
      </span>
      <button type="button" className="pf-allow-btn" onClick={() => setPrimer(true)}>{state === 'denied' ? 'How' : 'Allow'}</button>
      <PermissionPrimer kind="notifications" open={primer} onClose={() => setPrimer(false)}
                        onResult={r => { setPrimer(false); if (r.state === 'granted') { setState('hide'); void enablePush(); } else if (r.state === 'denied') setState('denied'); }} />
    </section>
  );
}

/* What needs an answer from you: friend requests and dares sent your way.
   They sit above everything else until you answer them. */
const NO_REQS: Request[] = [];

/* The day's board, pinned: who is leading now, or who won once it is late. */
function DayBoard() {
  const list = useDayCircle();
  const people = ranked((list ?? []).filter(p => p.total > 0));
  const top = people[0];
  if (!top || top.done === 0 || people.length < 2) return null;
  const late = new Date().getHours() >= 20;
  return (
    <Link href="/leaderboard" className="pf-board">
      <span className="pf-board-faces">{people.slice(0, 3).map((p, i) => <Face key={p.id} name={p.name} photo={p.photo} look={p.look} size={i === 0 ? 40 : 30} className={i === 0 ? 'is-top' : ''} />)}</span>
      <span className="pf-note-text">
        <span className="pf-note-title">{late ? 'Today\u2019s winner' : 'Leading today'}: {top.me ? 'you' : top.name.split(' ')[0]}</span>
        <span className="pf-note-sub">{top.done} of {top.total} done{people[1] ? ` · ${people[1].me ? 'you' : people[1].name.split(' ')[0]} next with ${people[1].done}` : ''}</span>
      </span>
      <span className="pf-board-go">Board</span>
    </Link>
  );
}
function Asks() {
  const [reqs] = useShared<Request[]>(REQ_KEY, NO_REQS);
  const { dares } = useDares();
  const [busy, setBusy] = useState<string | null>(null);
  const incoming = reqs.filter(r => r.incoming);
  const offered = dares.filter(d => d.status === 'offered' && d.from);
  if (!incoming.length && !offered.length) return null;
  const act = async (id: string, fn: () => Promise<unknown>) => { setBusy(id); try { await fn(); } catch { /* the list refreshes either way */ } finally { setBusy(null); } };
  return (
    <section className="pf-asks" aria-label="Waiting on you">
      <h2 className="pf-notes-h">Needs you</h2><div className="pf-note-group">
      {incoming.map(r => (
        <div key={r.id} className="pf-ask">
          <Face name={r.name} photo={null} size={44} />
          <span className="pf-note-text">
            <Link href={`/u/${r.handle}`} className="pf-note-title">{r.name} wants to be friends</Link>
            <span className="pf-note-sub">@{r.handle} · {ago(new Date(r.at).toISOString())}</span>
          </span>
          <span className="pf-ask-btns">
            <button type="button" className="pf-ask-btn" disabled={busy === r.id} onClick={() => act(r.id, () => respondFriend(r.id, false))}>Decline</button>
            <button type="button" className="pf-ask-btn is-ink" disabled={busy === r.id} onClick={() => act(r.id, () => respondFriend(r.id, true))}>Accept</button>
          </span>
        </div>
      ))}
      {offered.map(d => {
        const id = d.id.replace(/^dare:/, '');
        return (
          <div key={d.id} className="pf-ask">
            <span className="pf-note-icon is-amber"><Icon name="profile/swords" size={22} /></span>
            <span className="pf-note-text">
              <Link href={`/challenges/${encodeURIComponent(d.id)}`} className="pf-note-title">{d.from} dared you</Link>
              <span className="pf-note-sub">{d.title}</span>
            </span>
            <span className="pf-ask-btns">
              <button type="button" className="pf-ask-btn" disabled={busy === d.id} onClick={() => act(d.id, () => respondDare(id, 'decline'))}>Pass</button>
              <button type="button" className="pf-ask-btn is-ink" disabled={busy === d.id} onClick={() => act(d.id, () => respondDare(id, 'accept'))}>Accept</button>
            </span>
          </div>
        );
      })}
      </div>
    </section>
  );
}

/* N1 · Notifications (877:125598), N2 · empty (877:125651) and DT9
   (948:27991). An account starts with none: rewards, dares and friends put
   them here (under mylo.profile.notifications.v1) as those arrive. */
export type Note = {
  id: string; title: string; sub?: string; at: string; read?: boolean; href?: string;
  icon: 'gift' | 'streak' | 'layers' | 'bolt' | 'swords' | 'chat'; tone?: 'green' | 'blue' | 'amber' | 'red';
};


function ago(iso: string) {
  const d = new Date(iso), now = new Date();
  const mins = Math.round((now.getTime() - d.getTime()) / 60000);
  if (mins < 60) return `${Math.max(1, mins)}m`;
  if (mins < 60 * 24 && d.getDate() === now.getDate()) return `${Math.round(mins / 60)}h`;
  if (mins < 60 * 24 * 7) return d.toLocaleDateString('en-GB', { weekday: 'short' });
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}
const time = (iso: string) => new Date(iso).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit' });

function Empty() {
  return (
    <section className="pf-notes-empty" aria-label="All caught up">
      <img src="/figma/profile/mylo-sleepy.svg" alt="" width={125} height={150} className="pf-empty-mylo" />
      <h2 className="pf-empty-title">All caught up</h2>
      <p className="t-body c-2">Rewards, dares and friends show up here.</p>
    </section>
  );
}

export default function Notifications() {
  const hydrated = useHydrated();
  const [kept, setNotes] = useLocal<Note[]>('mylo.profile.notifications.v1', []);
  const activity = useActivity();
  /* Account activity counts as new until you have looked at this page. */
  const [seenAt, setSeenAt] = useLocal<string>('mylo.notes.seen.v1', '');
  const [shownSeen] = useState(seenAt);
  useEffect(() => {
    if (!hydrated) return;
    const t = setTimeout(() => setSeenAt(new Date().toISOString()), 1500);
    return () => clearTimeout(t);
  }, [hydrated, setSeenAt]);
  const notes: Note[] = [...kept.filter(n => !n.id.startsWith('msg-')), ...activity.map(a => ({ ...a, read: !!shownSeen && a.at <= shownSeen }))];

  const sorted = [...notes].sort((a, b) => b.at.localeCompare(a.at));
  const fresh = sorted.filter(n => !n.read);
  const earlier = sorted.filter(n => n.read);
  const weekAgo = new Date().getTime() - 7 * 864e5;
  const today = new Date().toDateString();
  const open = (id: string) => setNotes(all => all.map(n => n.id === id ? { ...n, read: true } : n));

  const row = (n: Note, desk = false) => {
    const body = <>
      <span className={`pf-note-icon is-${n.tone ?? 'blue'}`}><Icon name={`profile/${n.icon}`} size={22} /></span>
      <span className="pf-note-text"><span className="pf-note-title">{n.title}</span>
        {n.sub && <span className="pf-note-sub">{n.sub}</span>}</span>
      <span className="pf-note-side">
        <span className="pf-note-time">{new Date(n.at).toDateString() === today ? time(n.at) : ago(n.at)}</span>
        {!n.read && <span className={desk ? 'pf-note-dot is-ink' : 'pf-note-dot'} aria-label="New" />}
      </span>
    </>;
    return n.href
      ? <Link key={n.id} href={n.href} className={`pf-note${!n.read ? ' is-new' : ''}`} onClick={() => open(n.id)}>{body}</Link>
      : <button key={n.id} type="button" className={`pf-note${!n.read ? ' is-new' : ''}`} onClick={() => open(n.id)}>{body}</button>;
  };

  return (
    <>
      {/* ── Phone: N1, N2 ─────────────────────────────────────────────── */}
      <main className="screen pf-notes only-phone">
        <ScreenHeader title="Notifications" fallback="/today"
                      actions={notes.length ? <Link href="/settings" className="icon-btn pf-icon-40" aria-label="Settings"><Icon name="profile/settings" size={22} /></Link> : undefined} />
        <AllowCard />
        <DayBoard />
        <Asks />
        <ChatNotes />
        {notes.length === 0 ? <Empty /> : <>
          {fresh.length > 0 && <section><h2 className="pf-notes-h">New</h2><div className="pf-note-group">{fresh.map(n => row(n))}</div></section>}
          {earlier.length > 0 && <section><h2 className="pf-notes-h">Earlier</h2><div className="pf-note-group">{earlier.map(n => row(n))}</div></section>}
        </>}
      </main>

      {/* ── Desktop: DT9 ──────────────────────────────────────────────── */}
      <main className="desk pf-notes-desk only-desk">
        <header className="pf-notes-desk-head">
          <div>
            {/* Held even at none, so the title sits where DT9 draws it. */}
            <p className="t-body-s c-2" style={fresh.length ? undefined : { visibility: 'hidden' }} aria-hidden={!fresh.length}>{fresh.length} new</p>
            <h1 className="desk-greeting">Notifications</h1>
          </div>
          {fresh.length > 0 && (
            <button type="button" className="pf-head-btn" onClick={() => setNotes(all => all.map(n => ({ ...n, read: true })))}>
              <Icon name="check" size={18} />Mark all read
            </button>
          )}
        </header>
        <div className="pf-notes-cols">
          <div className="pf-notes-list">
            <AllowCard />
            <Asks />
            <ChatNotes />
            {notes.length === 0 ? <div className="empty-day is-big"><Empty /></div> : <>
              {sorted.filter(n => new Date(n.at).toDateString() === today).length > 0 && <h2 className="t-label c-2">Today</h2>}
              {sorted.some(n => new Date(n.at).toDateString() === today) && <div className="pf-note-group">{sorted.filter(n => new Date(n.at).toDateString() === today).map(n => row(n, true))}</div>}
              {sorted.filter(n => new Date(n.at).toDateString() !== today && new Date(n.at).getTime() > weekAgo).length > 0 && <h2 className="t-label c-2">This week</h2>}
              {sorted.some(n => new Date(n.at).toDateString() !== today && new Date(n.at).getTime() > weekAgo) && <div className="pf-note-group">{sorted.filter(n => new Date(n.at).toDateString() !== today && new Date(n.at).getTime() > weekAgo).map(n => row(n, true))}</div>}
              {sorted.filter(n => new Date(n.at).getTime() <= weekAgo).length > 0 && <h2 className="t-label c-2">Earlier</h2>}
              {sorted.some(n => new Date(n.at).getTime() <= weekAgo) && <div className="pf-note-group">{sorted.filter(n => new Date(n.at).getTime() <= weekAgo).map(n => row(n, true))}</div>}
            </>}
          </div>
          <aside className="pf-ping">
            <h2 className="t-body pf-ping-title">How often we ping you</h2>
            <p className="t-body-s c-2">Max 3 non-chat notifications a day. Quiet hours 22:00 to 07:00.</p>
            <Link href="/settings" className="pf-ping-link">Change in Settings</Link>
          </aside>
        </div>
      </main>
    </>
  );
}
