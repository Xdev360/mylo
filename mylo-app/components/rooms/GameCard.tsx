'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef } from 'react';
import { useRouter } from 'next/navigation';
import ChessBoard from '@/components/apps/ChessBoard';
import { replay } from '@/components/apps/ChessGame';
import { Avatar } from './ui';
import { partyOf } from '@/lib/games-party';
import { myId } from '@/lib/rooms-remote';
import { chanceScore, gameHref, isNetGame, nameIn, seatOf } from '@/lib/games-net';
import { ME, gameTitle, type Message, type Room } from '@/lib/rooms';

/* A game in the chat: the newest state of it, who is playing, whose turn it
   is, and a button into the game. */
export default function GameCard({ m, room, still }: { m: Message; room: Room; still?: boolean }) {
  // A long press opens the message menu (Delete game, for the host); the
  // tap that ends it must not open the game too.
  const pressed = useRef(0);
  const g = m.game!;
  const router = useRouter();
  // Have the game screen ready before the tap, so it opens at once.
  const href = gameHref(m.roomId, g);
  useEffect(() => { if (!still && !g.over) router.prefetch(href); }, [router, href, still, g.over]);
  const chess = g.game === 'chess' && !g.legacy;
  const pos = useMemo(() => (chess ? replay((g.line ?? []) as Parameters<typeof replay>[0]) : null), [chess, g.line]);
  const host = nameIn(room, g.hostId), guest = g.guestId ? nameIn(room, g.guestId) : null;
  const seat = seatOf(g);
  const icon = `/figma/apps/app-${g.game === 'rush' ? 'rush' : g.game === 'eights' ? 'games' : g.game}.svg`;

  let status = '', cta = '';
  const party = partyOf(g);
  const pme = myId() ?? '';
  const pname = (id: string) => (id === pme ? 'You' : nameIn(room, id));
  if (party && !g.over) {
    if (!party.started) { status = `Who's in? ${party.seats.length} of ${party.max}`; cta = party.seats.includes(pme) ? 'Open' : party.seats.length < party.max ? 'Join' : 'Watch'; }
    else if (g.game === 'rush') { const live = party.alive ?? party.seats; status = party.roundWinner ? `${pname(party.roundOut ?? '')} ${party.roundOut === pme ? 'are' : 'is'} out · next round` : party.turn === pme ? 'Your turn' : `${pname(party.turn ?? '')}'s turn · ${live.length} left`; cta = live.includes(pme) ? 'Play' : 'Watch'; }
    else { status = `Round ${party.rounds?.length ?? 1} · ${party.alive?.length ?? 0} left`; cta = party.alive?.includes(pme) ? 'Pick' : 'Watch'; }
  } else if (g.legacy || !isNetGame(g.game)) status = 'Played in the old app';
  else if (g.over) {
    status = g.over.winner === null ? `Draw · ${g.over.how}` : `${nameIn(room, g.over.winner)} won · ${g.over.how}`;
    cta = 'See game';
  } else if (chess) {
    const whiteToMove = (g.line?.length ?? 0) % 2 === 0;
    const mover = whiteToMove ? g.hostId : g.guestId;
    if (!g.guestId && !whiteToMove) { status = seat === 'host' ? 'Waiting for someone to join' : 'Black is free, join in'; cta = seat === 'host' ? 'Open' : 'Join'; }
    else if (mover === ME || (!mover && seat === 'open')) { status = 'Your move'; cta = 'Play'; }
    else { status = `${nameIn(room, mover)}'s move`; cta = seat ? 'Open' : 'Watch'; }
  } else if (g.game === 'scrabble' || g.game === 'rush') {
    // Seats h and g: whose turn it is and the score, from the table itself.
    const st = (g.state ?? {}) as { turn?: string; scores?: Record<string, number>; wins?: Record<string, number>; round?: number; winner?: string };
    const moverId = st.turn === 'g' ? g.guestId : g.hostId;
    const tally = g.game === 'scrabble' ? st.scores : st.wins;
    const score = `${host} ${tally?.h ?? 0}, ${guest ?? 'free seat'} ${tally?.g ?? 0}`;
    if (st.turn === 'g' && !g.guestId) { status = seat === 'host' ? `Waiting for someone to join · ${score}` : 'A seat is free, join in'; cta = seat === 'host' ? 'Open' : 'Join'; }
    else if (moverId === ME && !st.winner) { status = `Your turn · ${score}`; cta = 'Play'; }
    else if (st.winner) { status = `Round ${st.round ?? 1} done · ${score}`; cta = seat ? 'Open' : 'Watch'; }
    else { status = `${nameIn(room, moverId)}'s turn · ${score}`; cta = seat ? 'Open' : 'Watch'; }
  } else {
    const s = chanceScore(g);
    const cur = g.rounds?.[g.rounds.length - 1] ?? {};
    const mine = seat === 'host' ? cur.h : seat === 'guest' ? cur.g : undefined;
    status = `Round ${g.rounds?.length ?? 1} · ${host} ${s.h}, ${guest ?? '?'} ${s.g}`;
    cta = seat === null ? 'Watch' : mine ? 'Open' : seat === 'open' ? 'Join' : 'Pick';
  }
  const players = party ? `${party.seats.length} ${party.seats.length === 1 ? 'player' : 'players'}${!party.started ? ' · tap to join' : ''}` : guest ? `${host} vs ${guest}` : `${host} · seat free, tap to join`;
  /* A finished game says how it went for whoever is looking: a gold crown and
     "You won" for the winner, a cross and "You lost" for the other player. */
  const played = seat === 'host' || seat === 'guest';
  const result = g.over && !g.legacy
    ? g.over.winner === null ? 'draw' : !played ? 'watch' : g.over.winner === ME ? 'won' : 'lost'
    : null;

  const footer = result === 'won' ? 'You won!' : result === 'lost' ? 'You lost!' : result === 'draw' ? 'Draw' : result === 'watch' ? `${nameIn(room, g.over!.winner)} won` : status;
  const you = !result && (status === 'Your move' || status.startsWith('Your turn') || cta === 'Pick' || cta === 'Join');
  const card = (
    <>
      <div className="r-game-art">
        <GameArt game={g.game} pos={pos} state={g.state} />
        <img className="r-game-badge" src={icon} alt="" width={30} height={30} />
        {result && (
          <span className={`r-game-mark is-${result}`} aria-hidden>
            {result === 'lost' ? <BigCross /> : result === 'draw' ? <BigEqual /> : <BigCrown />}
          </span>
        )}
      </div>
      <div className={`r-game-foot${you ? ' is-you' : ''}${result ? ` is-${result}` : ''}`}>
        {/* Who's playing: both faces, or a free seat anyone in the room can take. */}
        <span className="r-game-faces">
          {party ? <>
            {party.seats.map(id => <Avatar key={id} name={pname(id)} size={26} id={id} />)}
            {!party.started && party.seats.length < party.max && <span className="r-game-free" aria-label="Free seat">+</span>}
          </> : <>
            <Avatar name={nameIn(room, g.hostId)} size={26} id={g.hostId} />
            {g.guestId ? <Avatar name={nameIn(room, g.guestId)} size={26} id={g.guestId} /> : <span className="r-game-free" aria-label="Free seat">+</span>}
          </>}
        </span>
        <span className="r-game-foot-h">{footer.split(' · ')[0]}</span>
        <span className="r-game-foot-s">{g.legacy ? 'Played in the old app' : result ? `${players} · ${g.over!.how}` : players}</span>
      </div>
    </>
  );

  return (
    <div className={`r-game-wrap${g.over ? ' is-over' : ''}`}>
      <span className="r-game-label"><img src={icon} alt="" width={18} height={18} />{gameTitle(g.game)}</span>
      {cta && !still
        ? <Link href={href} className="r-game" aria-label={`${gameTitle(g.game)}: ${footer}. ${cta}`} onPointerDown={e => { pressed.current = e.timeStamp; }}
                onClick={e => { e.stopPropagation(); if (e.timeStamp - pressed.current > 420) e.preventDefault(); }}
                onContextMenu={e => e.preventDefault()}>{card}</Link>
        : <div className="r-game">{card}</div>}
    </div>
  );
}

const RUSH: Record<string, string> = { red: '#FF5A5F', blue: '#5AA9D6', yellow: '#FFB547', white: '#E5E5E8' };

/* The picture on the card: the real board where there is one. */
function GameArt({ game, pos, state }: { game: string; pos: ReturnType<typeof replay> | null; state?: unknown }) {
  if (pos) return <ChessBoard board={pos.pos.board} className="r-game-board" last={pos.last} />;
  if (game === 'scrabble') {
    const board = ((state as { board?: ({ letter: string } | null)[] } | undefined)?.board) ?? [];
    const idx = board.map((c, i) => (c ? i : -1)).filter(i => i >= 0);
    const rows = idx.map(i => Math.floor(i / 15)), cols = idx.map(i => i % 15);
    // A 7 by 5 window around the words played, or the middle of the board.
    const cr = idx.length ? Math.round((Math.min(...rows) + Math.max(...rows)) / 2) : 7;
    const cc = idx.length ? Math.round((Math.min(...cols) + Math.max(...cols)) / 2) : 7;
    const r0 = Math.max(0, Math.min(10, cr - 2)), c0 = Math.max(0, Math.min(8, cc - 3));
    const cells = [];
    for (let r = r0; r < r0 + 5; r++) for (let c = c0; c < c0 + 7; c++) {
      const t = board[r * 15 + c];
      cells.push(<span key={`${r}-${c}`} className={`r-sc-cell${t ? ' has-tile' : ''}${r === 7 && c === 7 ? ' is-mid' : ''}`}>{t ? t.letter : ''}</span>);
    }
    return <div className="r-sc-board">{cells}</div>;
  }
  if (game === 'rush') {
    const pile = ((state as { pile?: { colour: string; n: number }[] } | undefined)?.pile) ?? [];
    const top = pile[pile.length - 1] ?? { colour: 'red', n: 7 };
    const under = pile.slice(-3, -1);
    return (
      <div className="r-rush-art">
        {under.map((c, i) => <span key={i} className="r-rush-card is-under" style={{ '--c': RUSH[c.colour] ?? '#ccc', '--r': `${-14 + i * 9}deg` } as React.CSSProperties}>{c.n}</span>)}
        <span className="r-rush-card" style={{ '--c': RUSH[top.colour] ?? '#ccc', '--r': '6deg' } as React.CSSProperties}>{top.n}</span>
      </div>
    );
  }
  return <div className="r-plain-art"><img src={`/figma/apps/app-${game === 'chance' ? 'chance' : 'games'}.svg`} alt="" width={88} height={88} /></div>;
}

/* The big marks over a finished game, as in iMessage games. */
function BigCrown() {
  return <svg viewBox="0 0 24 24" width="96" height="96" fill="#FFD43B" stroke="#fff" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round"><path d="M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z" /><path d="M5 20.5h14" stroke="#FFD43B" strokeWidth="2.2" /></svg>;
}
function BigCross() {
  return <svg viewBox="0 0 24 24" width="88" height="88" fill="none" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" stroke="#fff" strokeWidth="6.4" /><path d="M6 6l12 12M18 6L6 18" stroke="#F03E3E" strokeWidth="4" /></svg>;
}
function BigEqual() {
  return <svg viewBox="0 0 24 24" width="80" height="80" fill="none" strokeLinecap="round"><path d="M5 9h14M5 15h14" stroke="#fff" strokeWidth="6" /><path d="M5 9h14M5 15h14" stroke="#868E96" strokeWidth="3.6" /></svg>;
}
