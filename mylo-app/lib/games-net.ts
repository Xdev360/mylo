'use client';

import { ME, firstName, gameTitle, type ChancePick, type GamePlay, type Message, type Room } from './rooms-core';
import { msgs } from './rooms';

/* Games played through a chat. A game is a run of messages that share a
   gameId; each move sends the whole game again, and the chat shows only the
   newest one as a card. Chess and Chance are played between people here;
   the other games are still played against Mylo. */
export const NET_GAMES = ['chess', 'chance'] as const;
export type NetGame = typeof NET_GAMES[number];
export const isNetGame = (g: string): g is NetGame => (NET_GAMES as readonly string[]).includes(g);

const gid = () => `g${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
export const gameHref = (roomId: string, g: GamePlay) => `/games/${g.game}?play=${encodeURIComponent(roomId)}&g=${encodeURIComponent(g.gameId)}`;

/* The newest message of a game in a room. */
export function latest(list: Message[], gameId: string) {
  let found: Message | undefined;
  for (const m of list) if (m.kind === 'game' && m.game?.gameId === gameId && !m.deleted) found = m;
  return found;
}

export function nameIn(room: Room | undefined, id: string | null) {
  if (!id) return 'Someone';
  if (id === ME) return 'You';
  const m = room?.members.find(x => x.id === id);
  return m ? firstName(m.name) : 'Someone';
}

/* Which seat I hold: host, guest, a free guest seat I can take, or none. */
export function seatOf(g: GamePlay): 'host' | 'guest' | 'open' | null {
  if (g.hostId === ME) return 'host';
  if (g.guestId === ME) return 'guest';
  if (!g.guestId) return 'open';
  return null;
}

export async function start(roomId: string, game: NetGame, guestId: string | null) {
  const play: GamePlay = { game, gameId: gid(), hostId: ME, guestId, ...(game === 'chess' ? { line: [] } : { rounds: [{}] }) };
  await msgs.send(roomId, { kind: 'game', game: play, text: `${gameTitle(game)} · new game` });
  return play;
}

export function send(roomId: string, play: GamePlay, text: string) {
  return msgs.send(roomId, { kind: 'game', game: play, text });
}

/* ── Chance ─────────────────────────────────────────────────────────────── */
const BEATS: Record<ChancePick, ChancePick> = { rock: 'scissors', paper: 'rock', scissors: 'paper' };
export function chanceScore(g: GamePlay) {
  let h = 0, gs = 0;
  for (const r of g.rounds ?? []) {
    if (!r.h || !r.g) continue;
    if (BEATS[r.h] === r.g) h++; else if (BEATS[r.g] === r.h) gs++;
  }
  return { h, g: gs };
}
export const roundWinner = (r: { h?: ChancePick; g?: ChancePick }) =>
  !r.h || !r.g ? null : BEATS[r.h] === r.g ? 'h' : BEATS[r.g] === r.h ? 'g' : 'even';

/* Play a pick for my seat; returns the next game. */
export function chancePick(g: GamePlay, pick: ChancePick): GamePlay {
  const seat = seatOf(g);
  const rounds = [...(g.rounds ?? [{}])];
  const cur = { ...(rounds[rounds.length - 1] ?? {}) };
  const guestId = seat === 'open' ? ME : g.guestId;
  if (seat === 'host') cur.h = pick; else cur.g = pick;
  rounds[rounds.length - 1] = cur;
  const next: GamePlay = { ...g, guestId, rounds };
  if (cur.h && cur.g) {
    const s = chanceScore(next);
    if (s.h === 2 || s.g === 2) next.over = { winner: s.h === 2 ? next.hostId : next.guestId, how: `${Math.max(s.h, s.g)} to ${Math.min(s.h, s.g)}` };
    else next.rounds = [...rounds, {}];
  }
  return next;
}
