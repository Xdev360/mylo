'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import ChessBoard from '@/components/apps/ChessBoard';
import { replay } from '@/components/apps/ChessGame';
import { chanceScore, gameHref, isNetGame, nameIn, seatOf } from '@/lib/games-net';
import { ME, gameTitle, type Message, type Room } from '@/lib/rooms';

/* A game in the chat: the newest state of it, who is playing, whose turn it
   is, and a button into the game. */
export default function GameCard({ m, room, still }: { m: Message; room: Room; still?: boolean }) {
  const g = m.game!;
  const chess = g.game === 'chess' && !g.legacy;
  const pos = useMemo(() => (chess ? replay((g.line ?? []) as Parameters<typeof replay>[0]) : null), [chess, g.line]);
  const host = nameIn(room, g.hostId), guest = g.guestId ? nameIn(room, g.guestId) : null;
  const seat = seatOf(g);
  const icon = `/figma/apps/app-${g.game === 'rush' ? 'rush' : g.game === 'eights' ? 'games' : g.game}.svg`;

  let status = '', cta = '';
  if (g.legacy || !isNetGame(g.game)) status = 'Played in the old app';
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
    const score = `${host} ${tally?.h ?? 0}, ${guest ?? 'open seat'} ${tally?.g ?? 0}`;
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
  const players = guest ? `${host} vs ${guest}` : `${host} · open seat`;

  return (
    <div className={`r-game${g.over ? ' is-over' : ''}`}>
      <div className="r-game-head">
        <img src={icon} alt="" width={36} height={36} />
        <span className="r-game-t"><span className="r-game-name">{gameTitle(g.game)}</span><span className="r-game-sub">{g.legacy ? 'Old game' : players}</span></span>
      </div>
      {pos && <ChessBoard board={pos.pos.board} className="r-game-board" last={pos.last} />}
      <span className={`r-game-status${status === 'Your move' || status.startsWith('Your turn') || cta === 'Pick' || cta === 'Join' ? ' is-you' : ''}`}>{status}</span>
      {cta && !still && <Link href={gameHref(m.roomId, g)} className="r-game-btn" onClick={e => e.stopPropagation()} onPointerDown={e => e.stopPropagation()}>{cta}</Link>}
    </div>
  );
}
