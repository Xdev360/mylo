'use client';

import { supabase } from '@/lib/account/supabase';
import { myId } from '@/lib/rooms/remote';
import { ME, firstName, gameTitle, type ChancePick, type GamePlay, type Message, type Room } from '@/lib/rooms/core';
import { msgs } from '@/lib/rooms';
import { fresh as newScrabble } from '@/components/games/ScrabbleGame';
import { deal as newRush } from '@/components/games/RushGame';

/* Games played through a chat. A game is a run of messages that share a
   gameId; each move sends the whole game again, and the chat shows only the
   newest one as a card. Chess, Chance, Scrabble and Mylo Cards are all
   played between people here. */
export const NET_GAMES = ['chess', 'chance', 'scrabble', 'rush'] as const;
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

/* A table seen from one seat ('you' and 'mylo' in the game screens) turned
   into seats h and g for the wire, and back. */
type Local = Record<string, unknown>;
const SEATED = ['racks', 'scores', 'hands', 'wins', 'best'];
export function toSeats(s: Local, me: 'h' | 'g'): Record<string, unknown> {
  const them = me === 'h' ? 'g' : 'h';
  const flip = (w: unknown) => (w === 'you' ? me : w === 'mylo' ? them : w);
  const out: Local = { ...s };
  for (const k of SEATED) if (s[k] && typeof s[k] === 'object') { const r = s[k] as Local; out[k] = { [me]: r.you, [them]: r.mylo }; }
  if ('turn' in s) out.turn = flip(s.turn);
  if ('winner' in s) out.winner = flip(s.winner);
  if (s.last && typeof s.last === 'object') out.last = { ...(s.last as Local), who: flip((s.last as Local).who) };
  return out;
}
export function fromSeats<T>(st: Record<string, unknown>, me: 'h' | 'g'): T {
  const them = me === 'h' ? 'g' : 'h';
  const flip = (w: unknown) => (w === me ? 'you' : w === them ? 'mylo' : w);
  const out: Local = { ...st };
  for (const k of SEATED) if (st[k] && typeof st[k] === 'object') { const r = st[k] as Local; out[k] = { you: r[me], mylo: r[them] }; }
  if ('turn' in st) out.turn = flip(st.turn);
  if ('winner' in st) out.winner = flip(st.winner);
  if (st.last && typeof st.last === 'object') out.last = { ...(st.last as Local), who: flip((st.last as Local).who) };
  return out as T;
}

export async function start(roomId: string, game: NetGame, guestId: string | null) {
  const id = gid();
  const init = game === 'chess' ? { line: [] as [number, number, string?][] }
    : game === 'chance' ? { rounds: [{}] }
    : game === 'scrabble' ? { state: toSeats({ ...newScrabble(), id }, 'h') }
    : { state: toSeats({ ...newRush(1, { you: 0, mylo: 0 }, id), turn: 'you' }, 'h') };
  const play: GamePlay = { game, gameId: id, hostId: ME, guestId, ...init };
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

/* Play a pick for my seat. The pick itself goes to chance_picks, which only
   its owner can read; the game card just says the seat has locked in. Once
   both seats have, chance_reveal hands back both picks and the round is
   scored and shown. Nobody can see the other pick early, or change theirs. */
export async function chancePick(g: GamePlay, pick: ChancePick): Promise<GamePlay> {
  const seat = seatOf(g);
  const rounds = [...(g.rounds ?? [{}])];
  const n = rounds.length - 1;
  const cur = { ...(rounds[n] ?? {}) };
  const guestId = seat === 'open' ? ME : g.guestId;
  const sb = supabase();
  const { error } = await sb.from('chance_picks').insert({ game_id: g.gameId, round: n, pick });
  if (error && error.code !== '23505') throw error;
  if (seat === 'host') cur.hs = true; else cur.gs = true;
  if (cur.hs && cur.gs) {
    const { data } = await sb.rpc('chance_reveal', { p_game: g.gameId, p_round: n });
    const rows = (data ?? []) as { user_id: string; pick: ChancePick }[];
    const hostRaw = g.hostId === ME ? myId() : g.hostId;
    const h = rows.find(r => r.user_id === hostRaw)?.pick;
    const gp = rows.find(r => r.user_id !== hostRaw)?.pick;
    if (h && gp) { cur.h = h; cur.g = gp; }
  }
  rounds[n] = cur;
  const next: GamePlay = { ...g, guestId, rounds };
  if (cur.h && cur.g) {
    const s = chanceScore(next);
    if (s.h === 2 || s.g === 2) next.over = { winner: s.h === 2 ? next.hostId : next.guestId, how: `${Math.max(s.h, s.g)} to ${Math.min(s.h, s.g)}` };
    else next.rounds = [...rounds, {}];
  }
  return next;
}
