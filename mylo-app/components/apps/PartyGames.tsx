'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import Icon from '@/components/Icon';
import { Head, useToast } from './ui';
import { Avatar } from '../rooms/ui';
import { nameIn } from '@/lib/games-net';
import { errText, type ChancePick, type GamePlay, type Room } from '@/lib/rooms';
import { beginChance, chanceLock, chanceSettle, dealRush, fits, join, me, rushCall, rushDraw, rushPlay, sendParty, type Card, type Party } from '@/lib/games-party';

/* Group Chance and Colour Rush for up to five people in a room. First a
   lobby where everyone takes a seat (faces fill the circles), then the
   host starts and everyone plays; anyone else in the room watches. */
type P = { g: GamePlay; s: Party; room: Room; roomId: string; pending: boolean; back: string };
const first = (room: Room, id: string) => (id === me() ? 'You' : nameIn(room, id));

export default function PartyScreen(p: P) {
  if (!p.s.started) return <Lobby {...p} />;
  return p.g.game === 'chance' ? <ChanceParty {...p} /> : <RushParty {...p} />;
}

function Seats({ s, room, highlight }: { s: Party; room: Room; highlight?: string | null }) {
  return (
    <div className="pg-seats">
      {Array.from({ length: s.max }, (_, i) => {
        const id = s.seats[i];
        const outNow = s.alive && id && !s.alive.includes(id);
        return (
          <span key={i} className={`pg-seat${id ? ' is-taken' : ''}${highlight && id === highlight ? ' is-hl' : ''}${outNow ? ' is-out' : ''}`} style={{ '--i': i } as React.CSSProperties}>
            {id ? <Avatar name={first(room, id)} size={52} id={id} /> : <span className="pg-free">+</span>}
            <span className="pg-seat-name">{id ? first(room, id) : 'Free'}</span>
          </span>
        );
      })}
    </div>
  );
}

function Lobby({ g, s, room, roomId, back }: P) {
  const [toast, say] = useToast();
  const host = s.seats[0] === me();
  const seated = s.seats.includes(me());
  const go = (next: Party | null, text: string) => { if (next) sendParty(roomId, g, next, text).catch(e => say(errText(e))); };
  return (
    <main className="screen on-desk ax-no-tabs no-tabs pg">
      <Head title={g.game === 'chance' ? 'Chance · group' : 'Colour Rush · group'} fallback={back} />
      <h1 className="pg-title">{g.game === 'chance' ? 'Rock, paper, scissors' : 'Colour Rush'}</h1>
      <p className="t-body-s c-2 pg-sub">{g.game === 'chance' ? 'Everyone picks at once. Lose and you are out, until one is left.' : 'Match colour or number. Press Rush! at two cards. First to win two rounds takes it.'}</p>
      <Seats s={s} room={room} />
      <p className="t-caption c-3 pg-count">{s.seats.length} of {s.max} in · {s.max - s.seats.length} {s.max - s.seats.length === 1 ? 'seat' : 'seats'} free</p>
      <span className="spacer" />
      {!seated && s.seats.length < s.max && <button type="button" className="ax-btn" onClick={() => go(join(s), `${g.game === 'chance' ? 'Chance' : 'Colour Rush'} · ${first(room, me())} joined`)}>Take a seat</button>}
      {host && <button type="button" className="ax-btn" disabled={s.seats.length < 2} onClick={() => go(g.game === 'chance' ? beginChance(s) : dealRush(s), `${g.game === 'chance' ? 'Chance' : 'Colour Rush'} · game on`)}>{s.seats.length < 2 ? 'Waiting for one more' : `Start with ${s.seats.length}`}</button>}
      {seated && !host && <p className="ax-net-status">You are in. Waiting for {first(room, s.seats[0])} to start.</p>}
      <Link href={back} className="ax-btn ax-btn-soft">Back to chat</Link>
      {toast}
    </main>
  );
}

const PICKS: { id: ChancePick; label: string }[] = [{ id: 'rock', label: 'Rock' }, { id: 'paper', label: 'Paper' }, { id: 'scissors', label: 'Scissors' }];

function ChanceParty({ g, s, room, roomId, pending, back }: P) {
  const [toast, say] = useToast();
  const [pick, setPick] = useState<ChancePick | null>(null);
  const [busy, setBusy] = useState(false);
  const rounds = s.rounds ?? [];
  const cur = rounds[rounds.length - 1];
  const last = [...rounds].reverse().find(r => r.picks);
  const alive = s.alive ?? [];
  const playing = alive.includes(me());
  const locked = !!cur?.locked.includes(me());
  // Whoever is waiting checks every few seconds whether all picks are in.
  const settling = useRef(false);
  useEffect(() => {
    if (s.winner || !locked || pending) return;
    const t = setInterval(async () => {
      if (settling.current) return; settling.current = true;
      try { const next = await chanceSettle(s, g.gameId); if (next) await sendParty(roomId, g, next, next.winner ? `Chance · ${first(room, next.winner)} wins` : 'Chance · round done', next.winner ? { winner: next.winner === me() ? 'me' : next.winner, how: `last of ${s.seats.length}` } : undefined); }
      catch { /* try again next tick */ } finally { settling.current = false; }
    }, 2500);
    return () => clearInterval(t);
  }, [s, g, locked, pending, roomId, room]);
  const lock = async () => {
    if (!pick || busy) return;
    setBusy(true);
    try {
      const next = await chanceLock(s, g.gameId, pick);
      setPick(null);
      await sendParty(roomId, g, next, next.winner ? `Chance · ${first(room, next.winner)} wins` : 'Chance · pick made', next.winner ? { winner: next.winner === me() ? 'me' : next.winner, how: `last of ${s.seats.length}` } : undefined);
    } catch (e) { say(errText(e)); } finally { setBusy(false); }
  };
  const status = s.winner ? `${first(room, s.winner)} ${s.winner === me() ? 'win' : 'wins'}!`
    : !playing ? (s.seats.includes(me()) ? 'You are out. Watch the rest.' : 'You are watching')
    : locked ? `Locked in. ${cur.locked.length} of ${alive.length} picked` : 'Make your pick';
  return (
    <main className="screen on-desk ax-no-tabs no-tabs pg">
      <Head title={`Chance · round ${rounds.length}`} fallback={back} />
      <Seats s={s} room={room} highlight={s.winner} />
      {last?.picks && (
        <div className="pg-reveal" aria-live="polite">
          {Object.entries(last.picks).map(([id, p], i) => (
            <span key={id} className={`pg-reveal-one${last.out?.includes(id) ? ' is-out' : ''}`} style={{ '--i': i } as React.CSSProperties}>
              <Icon name={`apps/i-${p}`} size={40} /><span className="t-caption ax-600">{first(room, id)}</span>
            </span>
          ))}
          <p className="t-caption c-2 pg-reveal-note">{last.out?.length ? `${last.out.map(id => first(room, id)).join(', ')} out` : 'No one out, go again'}</p>
        </div>
      )}
      <h1 className="ax-moment-title is-24">{status}</h1>
      {!s.winner && playing && !locked && (
        <>
          <div className="ax-picks" role="radiogroup" aria-label="Your pick">
            {PICKS.map(p => (
              <button key={p.id} type="button" role="radio" aria-checked={pick === p.id} className={`ax-pick${pick === p.id ? ' is-on' : ''}`} onClick={() => setPick(p.id)}>
                <Icon name={`apps/i-${p.id}`} size={52} /><span className="t-body ax-600">{p.label}</span>
              </button>
            ))}
          </div>
          <button type="button" className="ax-btn" disabled={!pick || busy || pending} onClick={lock}>Lock it in</button>
        </>
      )}
      <span className="spacer" />
      <Link href={back} className="ax-btn ax-btn-soft">Back to chat</Link>
      {toast}
    </main>
  );
}

const HEX: Record<Card['colour'], string> = { red: '#FF5A5F', blue: '#5AA9D6', yellow: '#FFB547', white: '#E5E5E8' };
const CardFace = ({ c, small = false }: { c: Card; small?: boolean }) =>
  <span className={`pg-card${small ? ' is-small' : ''}${c.colour === 'white' ? ' is-light' : ''}`} style={{ background: HEX[c.colour] }}>{c.n}</span>;

function RushParty({ g, s, room, roomId, pending, back }: P) {
  const [toast, say] = useToast();
  const mine = s.hands?.[me()] ?? [];
  const top = s.pile?.[s.pile.length - 1];
  const myTurn = s.turn === me() && !s.roundWinner && !s.winner && !pending;
  const go = (next: Party | null, text: string, over?: GamePlay['over']) => { if (next) sendParty(roomId, g, next, text, over).catch(e => say(errText(e))); };
  const overOf = (n: Party) => (n.winner ? { winner: n.winner === me() ? 'me' : n.winner, how: `first to 2 of ${s.seats.length}` } : undefined);
  const play = (c: Card) => {
    const r = rushPlay(s, c); if (!r) return;
    if (r.penalty) say('Forgot Rush! One card back');
    go(r.next, r.next.winner ? `Colour Rush · ${first(room, r.next.winner)} wins` : r.next.roundWinner ? `Colour Rush · round ${s.round} to ${first(room, r.next.roundWinner)}` : 'Colour Rush · played', overOf(r.next));
  };
  return (
    <main className="screen on-desk ax-no-tabs no-tabs pg">
      <Head title={`Colour Rush · round ${s.round ?? 1}`} fallback={back} />
      <div className="pg-table">
        {s.seats.map((id, i) => (
          <span key={id} className={`pg-player${s.turn === id && !s.roundWinner ? ' is-turn' : ''}`} style={{ '--i': i } as React.CSSProperties}>
            <Avatar name={first(room, id)} size={40} id={id} />
            <span className="t-caption ax-600">{first(room, id)}</span>
            <span className="t-caption c-3">{(s.hands?.[id] ?? []).length} cards · {s.wins?.[id] ?? 0} won</span>
          </span>
        ))}
      </div>
      <div className="pg-pile">{top && <CardFace c={top} />}<span className="t-caption c-2">{s.deck?.length ?? 0} in the deck</span></div>
      <h1 className="ax-moment-title is-24">
        {s.winner ? `${first(room, s.winner)} ${s.winner === me() ? 'win' : 'wins'}!` : s.roundWinner ? `Round to ${first(room, s.roundWinner)}` : myTurn ? 'Your turn' : `${first(room, s.turn ?? '')}'s turn`}
      </h1>
      {s.seats.includes(me()) && !s.winner && (
        <>
          <div className="pg-hand">{mine.map(c => (
            <button key={c.id} type="button" className={`pg-hand-card${myTurn && top && fits(c, top) ? ' is-ok' : ''}`} disabled={!myTurn || !top || !fits(c, top)} onClick={() => play(c)}><CardFace c={c} /></button>
          ))}</div>
          {myTurn && (
            <div className="pg-acts">
              <button type="button" className="ax-btn ax-btn-soft" onClick={() => go(rushDraw(s), s.drew ? 'Colour Rush · passed' : 'Colour Rush · drew')}>{s.drew ? 'Pass' : 'Draw one'}</button>
              {mine.length === 2 && !s.rushed && <button type="button" className="ax-btn" onClick={() => go(rushCall(s), 'Colour Rush · Rush!')}>Rush!</button>}
            </div>
          )}
        </>
      )}
      {s.roundWinner && !s.winner && s.seats[0] === me() && <button type="button" className="ax-btn" onClick={() => go(dealRush(s, (s.round ?? 1) + 1), `Colour Rush · round ${(s.round ?? 1) + 1}`)}>Deal the next round</button>}
      <span className="spacer" />
      <Link href={back} className="ax-btn ax-btn-soft">Back to chat</Link>
      {toast}
    </main>
  );
}
