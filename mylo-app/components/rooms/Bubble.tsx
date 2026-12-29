'use client';

import { Seal, roleColour } from '../profile/bits';
import LinkCard, { hasMyloLink } from './LinkCard';
import { Skinned } from './bubbles';
import Link from 'next/link';
import { memo, useRef, useState } from 'react';
import GameCard from './GameCard';
import { ArtIcon, Avatar, RIcon, StickerArt } from './ui';
import { useRouter } from 'next/navigation';
import { insideNow, useHouseVisit, useNow } from '@/lib/house-visits';
import { myId as realId } from '@/lib/rooms-remote';
import { useVisits } from '@/lib/world';
import { money, shareOf, useSubs } from '@/lib/subs';
import { SERVICES } from '@/lib/resub-plans';
import { ME, NAME_TONES, REACTIONS, cheer, gameTitle, msgs, stamp, sticker, tone, voiceClips, type Message, type ReactionKey, type Room } from '@/lib/rooms';

/* One message, every kind CT1 to CT15 draws: a text bubble (theirs on the
   left in grey, mine on the right in the chat colour), a sticker on its own,
   a cheer card, a poll card, a voice note, a photo or a view once photo, and
   the soft dashed pill a deleted message leaves. Reactions sit under it. */

export type Player = { id: string | null; t: number; speed: number; playing: boolean };
type Props = {
  m: Message; room: Room; quoted?: Message; desk?: boolean; still?: boolean; flash?: boolean;
  /* Just arrived: mine rises out of the composer, theirs slides in from the side. */
  enter?: 'mine' | 'theirs'; seen?: boolean; faces?: number;
  player?: Player; onPlay?: (m: Message) => void; onSpeed?: () => void;
  onHold?: (m: Message, el: HTMLElement, at?: { x: number; y: number }) => void; onPhoto?: (m: Message, img?: HTMLImageElement | null) => void;
  onVote?: (m: Message, i: number) => void; onReact?: (m: Message, k: ReactionKey) => void; onQuote?: (id: string) => void;
};

export const nameTone = (name: string) => tone(name, NAME_TONES);
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export function Waveform({ bars, done = 0, count = 24, className = '' }: { bars: number[]; done?: number; count?: number; className?: string }) {
  const pick = Array.from({ length: count }, (_, i) => bars.length ? bars[Math.floor(i * bars.length / count)] ?? 0 : 0);
  return (
    <span className={`r-wave ${className}`} aria-hidden>
      {pick.map((v, i) => <span key={i} className={i / count < done ? 'is-done' : ''} style={{ height: `${Math.max(7, Math.round(6 + v * 22))}px` }} />)}
    </span>
  );
}

/* Deleted for everyone while you watch: the message turns to dust and blows
   away, then the small 'deleted' line fades in (it leaves after a few minutes). */
const DUST = Array.from({ length: 42 }, (_, i) => ({
  x: ((i * 37) % 100) / 100, y: ((i * 61) % 100) / 100,
  dx: 30 + ((i * 53) % 70), dy: -20 - ((i * 29) % 60), d: ((i * 17) % 10) / 22, s: 2 + ((i * 7) % 4)
}));
/* A bubble draws again only when something it shows has changed. The handlers
   are left out of that check on purpose: Chat hands every bubble the same
   steady set (see `on` there), so an old one is never called. */
const plain = (a?: Message, b?: Message) => a === b || (!!a && !!b && a.id === b.id && a.text === b.text && a.deleted === b.deleted && a.authorName === b.authorName && a.kind === b.kind);
export default memo(Bubble, (a, b) => a.m === b.m && a.room === b.room && a.faces === b.faces && a.flash === b.flash && a.seen === b.seen && a.enter === b.enter
  && a.desk === b.desk && a.still === b.still && plain(a.quoted, b.quoted) && a.onHold === b.onHold && (a.m.kind !== 'voice' || a.player === b.player));
function Bubble(props: Props) {
  const { m } = props;
  // The last time this bubble was drawn alive, so it can turn to dust when deleted.
  const [alive, setAlive] = useState<Message | null>(m.deleted ? null : m);
  if (!m.deleted && alive !== m) setAlive(m);
  if (!m.deleted || !alive) return <BubbleBody {...props} />;
  return (
    <div className="r-dust">
      <div className="r-dust-old" aria-hidden><BubbleBody {...props} m={alive} still /></div>
      <span className="r-dust-motes" aria-hidden>
        {DUST.map((p, i) => <i key={i} style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%`, width: p.s, height: p.s, '--dx': `${p.dx}px`, '--dy': `${p.dy}px`, animationDelay: `${p.x * .55 + p.d}s` } as React.CSSProperties} />)}
      </span>
      <div className="r-dust-new" onAnimationEnd={e => { if (e.target === e.currentTarget) setAlive(null); }}><BubbleBody {...props} /></div>
    </div>
  );
}

function BubbleBody({ m, room, quoted, desk, still, flash, enter, seen, player, onPlay, onSpeed, onHold, onPhoto, onVote, onReact, onQuote }: Props) {
  const mine = m.authorId === ME;
  const el = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const at = useRef<{ x: number; y: number } | null>(null);
  const pinned = room.pinned.includes(m.id);
  // Tap a name or face in a chat to open that person's profile.
  const author = room.members.find(x => x.id === m.authorId);
  const handle = author?.username;
  const seal = author?.badge ? <Seal size={12} colour={roleColour(author.badge)} label={author.badge === 'founder' ? 'Founder of Mylo' : 'Mylo tester'} /> : null;
  const who = (node: React.ReactNode, cls: string, style?: React.CSSProperties) => handle && !mine
    ? <Link href={`/u/${handle}`} className={cls} style={style} onClick={e => e.stopPropagation()} onPointerDown={e => e.stopPropagation()}>{node}</Link>
    : <span className={cls} style={style}>{node}</span>;
  const [now] = useState(() => Date.now());
  // Decided once, when the bubble first draws: later renders never replay it.
  const [born] = useState(enter);

  const hold = still || m.deleted ? {} : {
    onPointerDown: (e: React.PointerEvent) => {
      if (e.button !== 0) return;
      at.current = { x: e.clientX, y: e.clientY };
      timer.current = setTimeout(() => { if (el.current) { navigator.vibrate?.(10); onHold?.(m, el.current, at.current ?? undefined); } }, 450);
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (at.current && Math.hypot(e.clientX - at.current.x, e.clientY - at.current.y) > 8 && timer.current) clearTimeout(timer.current);
    },
    onPointerUp: () => { if (timer.current) clearTimeout(timer.current); at.current = null; },
    onPointerCancel: () => { if (timer.current) clearTimeout(timer.current); },
    onContextMenu: (e: React.MouseEvent) => { e.preventDefault(); if (timer.current) clearTimeout(timer.current); if (el.current) onHold?.(m, el.current, { x: e.clientX, y: e.clientY }); }
  };

  const meta = (
    <span className="r-meta">
      {pinned && <RIcon name="pin" size={12} />}
      {m.editedAt ? `Edited  ·  ${stamp(m.at)}` : stamp(m.at)}
      {m.pending ? <span className="r-clock" role="img" aria-label="Sending" /> : seen ? '  ·  Seen' : null}
    </span>
  );
  const quote = quoted && (
    <button type="button" className="r-quote" style={{ '--q': 'currentColor' } as React.CSSProperties}
            onClick={e => { e.stopPropagation(); onQuote?.(quoted.id); }}>
      <span className="r-quote-name">{quoted.authorId === ME ? 'You' : quoted.authorName}</span>
      <span className="r-quote-text">{quoted.deleted ? 'Deleted message' : quoted.text ?? (quoted.kind === 'sticker' ? `${sticker(quoted.sticker!).label} sticker` : quoted.kind === 'cheer' ? cheer(quoted.cheer!).label : quoted.kind === 'poll' ? quoted.poll!.question : quoted.kind === 'voice' ? 'Voice note' : quoted.kind === 'game' ? gameTitle(quoted.game!.game) : 'Photo')}</span>
    </button>
  );

  let body: React.ReactNode;
  if (m.deleted) {
    body = (
      <div className="r-deleted">
        <RIcon name="ban" size={22} />
        <span>{mine ? 'You deleted this' : `${m.authorName} deleted this message`}</span>
      </div>
    );
  } else if (m.kind === 'text' && m.sub) {
    body = <SubCard m={m} />;
  } else if (m.kind === 'text' && m.event) {
    body = <EventCard m={m} room={room} mine={mine} />;
  } else if (m.kind === 'text' && m.house) {
    body = <HouseCard m={m} mine={mine} />;
  } else if (m.kind === 'text') {
    const linked = hasMyloLink(m.text);
    body = (
      <Skinned id={m.bubble}>
      <div className={`r-bubble${linked ? ' has-link' : ''}`}>
        {/* A private chat has just the two of you: no names over the messages. */}
        {!mine && !desk && !room.privateWith && who(<>{m.authorName}{seal}</>, 'r-name')}
        {!mine && desk && !room.privateWith && who(<>{m.authorName}{seal}</>, 'r-name is-desk')}
        {quote}
        {linked && <LinkCard text={m.text} />}
        <span className="r-text"><Rich text={m.text ?? ''} room={room} /></span>
        {meta}
      </div>
      </Skinned>
    );
  } else if (m.kind === 'sticker') {
    body = <div className="r-sticker-msg">{quote}<StickerArt id={m.sticker!} cell={108} who={m.authorId} /></div>;
  } else if (m.kind === 'cheer') {
    const c = cheer(m.cheer!);
    body = (
      <div className="r-cheer" style={{ '--from': c.from, '--to': c.to } as React.CSSProperties}>
        <StickerArt id={c.sticker} cell={112} who={m.authorId} />
        <span className="r-cheer-label">{c.label}</span>
        <span className="r-cheer-from">from {mine ? 'you' : m.authorName}</span>
      </div>
    );
  } else if (m.kind === 'poll') {
    const p = m.poll!;
    const total = p.options.reduce((n, o) => n + o.votes.length, 0);
    // Polls from the current app have no closing time: they stay open.
    const timed = Number.isFinite(Date.parse(p.closesAt));
    const closed = timed && Date.parse(p.closesAt) < now;
    const close = new Date(p.closesAt);
    const tonight = close.toDateString() === new Date().toDateString();
    body = (
      <div className="r-poll">
        <span className="r-poll-kind"><img src="/figma/rooms/icon-vote.svg" alt="" width={16} height={16} />Poll</span>
        <span className="r-poll-q">{p.question}</span>
        {p.options.map((o, i) => {
          const pct = total ? Math.round(o.votes.length * 100 / total) : 0;
          const me = o.votes.includes(ME);
          return (
            <button key={i} type="button" className={`r-poll-opt${me ? ' is-mine' : ''}`} disabled={closed || still || m.pending}
                    aria-pressed={me} onClick={() => onVote?.(m, i)}>
              <span className="r-poll-fill" style={{ width: `${pct}%` }} />
              <span className="r-poll-label">{o.label}</span>
              <span className="r-poll-pct">{pct}%</span>
            </button>
          );
        })}
        <span className="r-poll-foot">{total} {total === 1 ? 'vote' : 'votes'}{timed && `  ·  ${closed ? 'closed' : tonight ? 'closes tonight' : `closes ${close.toLocaleDateString('en-GB', { weekday: 'long' })}`}`}</span>
      </div>
    );
  } else if (m.kind === 'voice') {
    const v = m.voice!;
    const on = player?.id === m.id;
    const has = !!voiceClips.get(v.clip);
    const t = on ? player!.t : 0;
    body = (
      <div className={`r-voice${on ? ' is-on' : ''}`}>
        <button type="button" className="r-voice-play" aria-label={on && player!.playing ? 'Pause' : 'Play'} disabled={!has || still}
                onClick={() => onPlay?.(m)}>
          <RIcon name={on && player!.playing ? 'pause' : 'play'} size={20} />
        </button>
        <Waveform bars={v.bars} done={on ? t / v.seconds : 0} />
        <span className="r-voice-time">{fmt(on ? t : v.seconds)}</span>
        {on && <button type="button" className="r-voice-speed" onClick={onSpeed}>{player!.speed}x</button>}
      </div>
    );
  } else if (m.kind === 'game') {
    body = <GameCard m={m} room={room} still={still} />;
  } else {
    const ph = m.photo!;
    if (ph.once) {
      // Mine: opened once anyone has. Theirs: once I have.
      const opened = mine ? ph.openedBy.length > 0 : ph.openedBy.includes(ME);
      body = mine ? (
        <div className={`r-once is-mine${opened ? ' is-opened' : ''}`}>
          <span className="r-once-ring">1</span>
          <span className="r-once-text"><span>{opened ? 'Opened' : 'Delivered'}</span><span className="r-once-sub">View once</span></span>
        </div>
      ) : (
        <button type="button" className={`r-once${opened ? ' is-opened' : ' is-new'}`} disabled={opened || still} onClick={() => onPhoto?.(m, null)}>
          <span className="r-once-ring">1</span>
          <span className="r-once-text"><span>{opened ? 'Opened' : 'Photo'}</span><span className="r-once-sub">{opened ? 'View once' : 'Tap to view once'}</span></span>
        </button>
      );
    } else {
      body = (
        <button type="button" className="r-photo" onClick={e => onPhoto?.(m, e.currentTarget.querySelector('img'))} disabled={still || m.pending}>
          {quote}
          <img src={ph.src} alt={ph.caption || 'Photo'} />
          {ph.caption && <span className="r-photo-cap">{ph.caption}</span>}
          {meta}
        </button>
      );
    }
  }

  const reactions = Object.entries(m.reactions ?? {}).filter(([, who]) => who && who.length) as [ReactionKey, string[]][];
  const bare = m.kind !== 'text' && !m.deleted;
  return (
    <div id={still ? undefined : `m-${m.id}`} className={`r-msg${mine ? ' is-mine' : ''}${desk ? ' is-desk' : ''}${flash ? ' is-flash' : ''}${born ? ` is-in-${born}` : ''}${m.pending ? ' is-pending' : ''}`}
         style={{ '--mine': room.colour, '--mine-ink': room.colour === 'var(--primary)' ? 'var(--on-primary)' : '#fff' } as React.CSSProperties}>
      {!mine && who(<Avatar name={m.authorName} size={28} id={m.authorId} />, 'r-face-link')}
      {/* In a group your own face sits by your messages too, dropping in with them. */}
      {mine && !room.privateWith && !desk && <span className="r-face-link is-me"><Avatar name="You" size={28} me id={ME} /></span>}
      <div className="r-msg-col">
        <div ref={el} className="r-hold" {...hold}>{body}</div>
        {reactions.length > 0 && (
          <div className="r-reacts">
            {reactions.map(([k, who]) => {
              const r = REACTIONS.find(x => x.key === k);
              return (
                <button key={k} type="button" className={`r-react${who.includes(ME) ? ' is-mine' : ''}`} onClick={() => onReact?.(m, k)} disabled={still}
                        aria-label={`${who.length} ${k.startsWith('sticker:') ? sticker(k.slice(8)).label : k}`}>
                  {r ? (r.tint ? <RIcon name={r.icon} size={18} /> : <ArtIcon name={r.icon} size={18} />)
                     : <img src={`/figma/rooms/sticker-${k.slice(8)}.svg`} alt="" width={18} height={18} />}
                  <span>{who.length}</span>
                </button>
              );
            })}
          </div>
        )}
        {bare && !mine && !desk && !room.privateWith && who(m.authorName, 'r-author')}
        {bare && m.kind !== 'poll' && m.kind !== 'photo' && mine && pinned && <span className="r-author"><RIcon name="pin" size={12} /></span>}
      </div>
    </div>
  );
}

/* A message's words with @tags in bold (yours highlighted, others open their
   profile) and **this** in bold. Everything else stays plain. */
function Rich({ text, room }: { text: string; room: Room }) {
  const mine = room.members.find(x => x.id === ME)?.username?.toLowerCase();
  // Links (with or without https), @tags and **bold** each get their own piece.
  const parts = text.split(/(https?:\/\/[^\s<]+|www\.[^\s<]+|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|ng|app|io|co|org|net|dev|xyz|me|ai|so|gg|tv|ly|link|site|store|shop)(?:\/[^\s<]*)?|@[a-z0-9_.]+|\*\*[^*\n]+\*\*)/gi);
  return <>{parts.map((p, i) => {
    if (i % 2 === 0) return p;
    if (p.startsWith('**')) return <b key={i}>{p.slice(2, -2)}</b>;
    if (!p.startsWith('@')) {
      const tail = p.match(/[.,!?;:)\]]+$/)?.[0] ?? '';
      const url = tail ? p.slice(0, -tail.length) : p;
      const href = /^https?:\/\//i.test(url) ? url : `https://${url}`;
      return <span key={i}><a href={href} target="_blank" rel="noopener noreferrer" className="r-link" onClick={e => e.stopPropagation()} onPointerDown={e => e.stopPropagation()}>{url}</a>{tail}</span>;
    }
    const handle = p.slice(1).toLowerCase().replace(/\.$/, '');
    const who = room.members.find(x => x.username?.toLowerCase() === handle);
    if (handle === 'mylo') return <b key={i} className="r-mention">{p}</b>;
    if (!who) return p;
    return handle === mine
      ? <b key={i} className="r-mention is-me">{p}</b>
      : <Link key={i} href={`/u/${who.username}`} className="r-mention" onClick={e => e.stopPropagation()} onPointerDown={e => e.stopPropagation()}>{p}</Link>;
  })}</>;
}

/* An invite to someone's house: what you'd do, when, and a way in. */
/* An invite to a shared subscription, always showing the plan as it is now. */
function SubCard({ m }: { m: Message }) {
  const router = useRouter();
  const { subs } = useSubs();
  const s = subs.find(x => x.id === m.sub!.id);
  const v = SERVICES.find(x => x.id === s?.svc);
  const stop = (ev: React.PointerEvent | React.MouseEvent) => ev.stopPropagation();
  if (!s) return <div className="r-event"><p className="r-event-note">This plan has ended.</p></div>;
  const amIn = s.in.includes(ME), left = s.people - s.in.length, boss = s.by === ME, wait = s.asked.includes(ME);
  return (
    <div className="r-event">
      <div className="r-event-top">
        <span className="r-event-art r-sub-art" style={{ background: v?.bg ?? '#6D4AE0' }} aria-hidden>{v ? <img src={`/brands/${v.id}.svg`} alt="" style={{ width: `${v.mark * 100}%` }} /> : s.name[0]}</span>
        <span className="r-event-text"><span className="r-event-kicker">Share a plan</span><span className="r-event-title">{s.name}</span><span className="r-event-when">{`${money(shareOf(s), s.cur)} a month each`}</span></span>
      </div>
      <div className="r-event-foot"><span className="r-event-going"><span>{boss && s.asked.length ? `${s.asked.length} asking` : `${s.in.length} in${left > 0 ? `, ${left} left` : ''}`}</span></span>
        <button type="button" className={`r-event-btn${amIn ? ' is-in' : ''}`} onPointerDown={stop} onClick={ev => { stop(ev); router.push(`/apps/soon/resub?plan=${s.id}`); }}>{boss && s.asked.length ? 'Answer' : amIn ? 'Open' : wait ? 'Asked' : left > 0 ? 'Ask to join' : 'See it'}</button></div>
    </div>
  );
}

/* A game night planned in the group: the game, when, who's in, and Play
   once it's time. */
const GAME_ART: Record<string, string> = { chess: 'app-chess', chance: 'app-chance', rush: 'app-rush', scrabble: 'app-scrabble', any: 'app-games' };
function EventCard({ m, room, mine }: { m: Message; room: Room; mine: boolean }) {
  const router = useRouter();
  const e = m.event!;
  const [clock] = useState(() => Date.now());
  const at = Date.parse(e.at);
  const going = e.going;
  const amIn = going.includes(ME);
  const live = clock >= at - 15 * 60_000;
  const over = clock > at + 4 * 3600_000;
  const when = new Date(at).toLocaleString('en-GB', { weekday: 'long', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
  const faces = going.map(id => room.members.find(x => x.id === id)).filter(Boolean).slice(0, 5);
  const stop = (ev: React.PointerEvent | React.MouseEvent) => ev.stopPropagation();
  const rem = e.game === 'reminder';
  const what = rem ? 'reminder' : 'game night';
  const who = mine ? 'You' : m.authorName.split(' ')[0];
  return (
    <div className="r-event">
      <div className="r-event-top">
        {rem ? <span className="r-event-art is-rem" aria-hidden><RIcon name="poll-clock" size={26} /></span>
          : <img className="r-event-art" src={`/figma/apps/${GAME_ART[e.game] ?? 'app-games'}.svg`} alt="" />}
        <span className="r-event-text">
          <span className="r-event-kicker">{over ? (rem ? 'This was' : 'Game night was') : live ? (rem ? 'Happening now' : 'Game night is on') : `${who} scheduled a ${what}`}</span>
          <span className="r-event-title">{rem ? e.title || 'Reminder' : e.game === 'any' ? 'Game night' : gameTitle(e.game)}</span>
          <span className="r-event-when">{when}</span>
        </span>
      </div>
      {e.note && <p className="r-event-note">{e.note}</p>}
      <div className="r-event-foot">
        <span className="r-event-going">
          {faces.map(f => <Avatar key={f!.id} name={f!.name} id={f!.id} me={f!.id === ME} size={22} />)}
          <span>{going.length ? `${going.length} in` : 'Nobody in yet'}</span>
        </span>
        {!over && (live && !rem
          ? <button type="button" className="r-event-btn is-go" onPointerDown={stop} onClick={ev => { stop(ev); router.push(`/chats/${room.id}?play=${e.game === 'any' ? 'chance' : e.game}`); }}>Play now</button>
          : <button type="button" className={`r-event-btn${amIn ? ' is-in' : ''}`} onPointerDown={stop} onClick={ev => { stop(ev); void msgs.rsvp(room.id, m.id, !amIn); }}>{amIn ? 'You\u2019re in' : 'I\u2019m in'}</button>)}
      </div>
    </div>
  );
}

function HouseCard({ m, mine }: { m: Message; mine: boolean }) {
  const router = useRouter();
  const [, setVisits] = useVisits();
  const h = m.house!;
  const [visit] = useHouseVisit(h.visit ?? '');
  const now = useNow();
  const over = !!h.visit && (visit === null || visit?.status === 'ended');
  const inside = insideNow(visit, now).filter(id => id !== ME && id !== realId());
  const rm = h.room ?? (h.act === 'study' || h.act === 'decorate' ? 'bedroom' : h.act === 'workout' ? 'gym' : h.act === 'chill' ? 'garden' : 'living');
  const art = rm === 'bedroom' ? 'tile-bedroom' : rm === 'gym' ? 'tile-gym' : rm === 'garden' ? 'tile-garden' : 'tile-living-night';
  const go = () => {
    if (h.visit) { router.push(`/visits/live/${h.visit}`); return; }
    setVisits(vs => [...vs.filter(v => !(v.friendId === m.authorId && v.status === 'invited')),
      { id: crypto.randomUUID(), friend: m.authorName.split(' ')[0], friendId: m.authorId, status: 'invited' as const, activity: h.activity, when: h.when, messages: 0 }]);
    router.push('/visits/invited');
  };
  return (
    <div className="r-house">
      <img className="r-house-art" src={`/figma/world/room/${art}.svg`} alt="" />
      <div className="r-house-body">
        <span className="r-house-kicker">{mine ? 'You sent a house invite' : `${m.authorName.split(' ')[0]} invited you over`}</span>
        <span className="r-house-title">{h.activity}</span>
        <span className="r-house-when">{over ? 'This one is over' : inside.length ? <><i className="r-house-dot" />{mine || inside.length > 1 ? `${inside.length === 1 ? 'They are' : `${inside.length} people are`} inside now` : `${m.authorName.split(' ')[0]} is inside now`}</> : h.when}</span>
        {(!mine || h.visit) && !over && <button type="button" className="r-house-btn" onClick={go} onPointerDown={e => e.stopPropagation()}>{h.visit ? (inside.length ? 'Go in' : mine ? 'Open' : 'Join') : 'See invite'}</button>}
      </div>
    </div>
  );
}
