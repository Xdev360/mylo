'use client';

import { supabase } from '@/lib/account/supabase';
import { myId } from '@/lib/rooms/remote';
import { ME, gameTitle, type ChancePick, type GamePlay } from '@/lib/rooms/core';
import { msgs } from '@/lib/rooms';
import { firstUp, fits, freshDeck, handPoints, isWild, bestColour, picksFor, shuffle, skipsNext, type Action, type Card, type Colour } from './rush';

/* Group games in a room, for up to five: Chance (rock paper scissors,
   knockout) and Mylo Cards. Like the two-player games they live in the
   room's messages: each move sends the whole table again. Seats hold real
   user ids, so every phone reads the same table.

   The table: { party: true, max, seats, started, ... }. Until the host taps
   Start anyone in the room can take a seat; after that the rest watch. */

const PARTY_GAMES = ['chance', 'rush'] as const;
export type PartyGame = typeof PARTY_GAMES[number];
const PARTY_MAX: Record<PartyGame, number> = { chance: 5, rush: 5 };

export type { Card };
type ChanceRound = { locked: string[]; picks?: Record<string, ChancePick>; out?: string[] };
export type Party = {
  party: true; max: number; seats: string[]; started: boolean;
  // Chance
  alive?: string[]; rounds?: ChanceRound[];
  // Mylo Cards
  deck?: Card[]; pile?: Card[]; hands?: Record<string, Card[]>; turn?: string; drew?: boolean; rushed?: boolean;
  dir?: 1 | -1; want?: Colour; last?: { by: string; to?: string; k: Action; want?: Colour };
  wins?: Record<string, number>; round?: number; roundWinner?: string | null;
  outs?: string[]; roundOut?: string | null; left?: Record<string, number>;
  // Both
  winner?: string | null;
};

export const partyOf = (g: GamePlay | undefined): Party | null =>
  g?.state && (g.state as Record<string, unknown>).party === true ? (g.state as unknown as Party) : null;
/* A table opened by a link (components/games/LinkTable) is played by people who
   may have no account, so it says who you are and where a move goes. */
export type LinkSeat = { me: string; send: (s: Party, text: string, over?: GamePlay['over']) => Promise<unknown> };
let linked: LinkSeat | null = null;
export const atLink = (l: LinkSeat | null) => { linked = l; };
export const me = () => linked?.me ?? myId() ?? '';

const gid = () => `g${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;

export async function startParty(roomId: string, game: PartyGame): Promise<GamePlay> {
  const state: Party = { party: true, max: PARTY_MAX[game], seats: [me()], started: false };
  const play: GamePlay = { game, gameId: gid(), hostId: ME, guestId: null, state: state as unknown as Record<string, unknown> };
  await msgs.send(roomId, { kind: 'game', game: play, text: `${gameTitle(game)} · who's in?` });
  return play;
}

export function sendParty(roomId: string, g: GamePlay, s: Party, text: string, over?: GamePlay['over']): Promise<unknown> {
  if (linked) return linked.send(s, text, over);
  const play: GamePlay = { ...g, state: s as unknown as Record<string, unknown>, ...(over ? { over } : {}) };
  return msgs.send(roomId, { kind: 'game', game: play, text });
}

export function join(s: Party): Party | null {
  if (s.started || s.seats.includes(me()) || s.seats.length >= s.max) return null;
  return { ...s, seats: [...s.seats, me()] };
}

/* ── Chance: everyone picks at once; when exactly two shapes show, the
   losing shape is out. All three, or all the same, and it goes again. ── */
const BEATS: Record<ChancePick, ChancePick> = { rock: 'scissors', paper: 'rock', scissors: 'paper' };

export function beginChance(s: Party): Party {
  return { ...s, started: true, alive: [...s.seats], rounds: [{ locked: [] }], winner: undefined };
}

export async function chanceLock(s: Party, gameId: string, pick: ChancePick): Promise<Party> {
  const rounds = [...(s.rounds ?? [{ locked: [] }])];
  const n = rounds.length - 1;
  const { error } = await supabase().from('chance_picks').insert({ game_id: gameId, round: n, pick });
  if (error && error.code !== '23505') throw error;
  rounds[n] = { ...rounds[n], locked: [...new Set([...rounds[n].locked, me()])] };
  return await chanceSettle({ ...s, rounds }, gameId) ?? { ...s, rounds };
}

/* Once every player still in has picked, reveal and score the round. Safe to
   call again: it does nothing until all picks are in, or once scored. */
export async function chanceSettle(s: Party, gameId: string): Promise<Party | null> {
  const rounds = [...(s.rounds ?? [])];
  const n = rounds.length - 1;
  const cur = rounds[n];
  const alive = s.alive ?? [];
  if (!cur || cur.picks || s.winner) return null;
  const { data } = await supabase().rpc('chance_reveal_all', { p_game: gameId, p_round: n, p_need: alive.length });
  const rows = (data ?? []) as { user_id: string; pick: ChancePick }[];
  const picks: Record<string, ChancePick> = {};
  for (const r of rows) if (alive.includes(r.user_id)) picks[r.user_id] = r.pick;
  if (Object.keys(picks).length < alive.length) return null;
  const shapes = [...new Set(Object.values(picks))];
  let out: string[] = [];
  if (shapes.length === 2) {
    const [a, b] = shapes as ChancePick[];
    const losing = BEATS[a] === b ? b : a;
    out = alive.filter(id => picks[id] === losing);
  }
  const still = alive.filter(id => !out.includes(id));
  rounds[n] = { ...cur, locked: alive, picks, out };
  const done = still.length === 1;
  return { ...s, alive: still, rounds: done ? rounds : [...rounds, { locked: [] }], winner: done ? still[0] : undefined };
}

/* ── Mylo Cards for up to five, knockout: match colour, number or
   action (lib/games/rush.ts); can't, draw one. The first
   to empty their hand wins the round and the round stops there: whoever holds
   the most cards is out and watches. The rest play the next round, until one
   is left. ── */
export const stillIn = (s: Party) => s.alive ?? s.seats;

export function dealRush(s: Party, round = 1): Party {
  const alive = round === 1 ? [...s.seats] : stillIn(s);
  const all = freshDeck();
  const hands: Record<string, Card[]> = {};
  const per = alive.length > 3 ? 5 : 7;
  for (const id of alive) hands[id] = all.splice(0, per);
  const { up, deck } = firstUp(all);
  const pile = [up];
  return { ...s, started: true, alive, outs: round === 1 ? [] : s.outs ?? [], deck, pile, hands, round, winner: undefined,
    turn: alive[(round - 1) % alive.length], drew: false, rushed: false, roundWinner: null, roundOut: null, left: undefined, dir: 1, want: undefined, last: undefined };
}

function drawFor(s: Party, who: string, k = 1): Party {
  let deck = (s.deck ?? []).slice(), pile = (s.pile ?? []).slice();
  const hand = (s.hands?.[who] ?? []).slice();
  for (let i = 0; i < k; i++) {
    if (!deck.length) { const top = pile.pop()!; deck = shuffle(pile); pile = [top]; }
    if (!deck.length) break;
    hand.push(deck.shift()!);
  }
  return { ...s, deck, pile, hands: { ...s.hands, [who]: hand } };
}
function nextSeat(s: Party, steps = 1) {
  const live = stillIn(s);
  return live[(((live.indexOf(s.turn!) + (s.dir ?? 1) * steps) % live.length) + live.length) % live.length];
}

function endTurn(s: Party, steps = 1): Party {
  const who = s.turn!;
  if ((s.hands?.[who] ?? []).length) return { ...s, turn: nextSeat(s, steps), drew: false, rushed: false };
  // Round over: the most cards left goes out (a tie: the higher total, then the later seat).
  const live = stillIn(s);
  const left = Object.fromEntries(live.map(id => [id, (s.hands?.[id] ?? []).length]));
  const sum = (id: string) => handPoints(s.hands?.[id] ?? []);
  const loser = live.filter(id => id !== who).sort((a, b) => left[b] - left[a] || sum(b) - sum(a) || live.indexOf(b) - live.indexOf(a))[0];
  const alive = live.filter(id => id !== loser);
  return { ...s, alive, outs: [...(s.outs ?? []), loser], left, roundWinner: who, roundOut: loser, turn: undefined, winner: alive.length === 1 ? alive[0] : undefined };
}
export const rushOver = (s: Party) => !!s.started && !!s.winner;
/* Time ran out on my turn: draw if I haven't, then pass. */
export function rushTimeout(s: Party): Party | null {
  if (s.turn !== me()) return null;
  const t = s.drew ? s : drawFor(s, me(), 1);
  return { ...t, turn: nextSeat(t), drew: false, rushed: false };
}

/* Somebody has gone quiet at a link table: the host lets the turn pass them. */
export const rushPass = (s: Party): Party => ({ ...s, turn: nextSeat(s), drew: false, rushed: false });
/* Going on without people who did not come back for the next round. */
export const rushWithout = (s: Party, gone: string[]): Party => ({ ...s, alive: stillIn(s).filter(id => !gone.includes(id)), outs: [...(s.outs ?? []), ...gone.filter(id => stillIn(s).includes(id))] });

export function rushPlay(s: Party, card: Card, want?: Colour): { next: Party } | null {
  const who = me();
  const top = s.pile?.[s.pile.length - 1];
  if (s.turn !== who || !top || !fits(card, top, s.want)) return null;
  const hand = (s.hands?.[who] ?? []).filter(c => c.id !== card.id);
  const asks = isWild(card) ? want ?? bestColour(hand) : undefined;
  let next: Party = { ...s, pile: [...(s.pile ?? []), card], hands: { ...s.hands, [who]: hand }, want: asks };
  if (card.k === 'back') next.dir = next.dir === -1 ? 1 : -1;
  const target = nextSeat(next);
  next.last = card.k ? { by: who, to: target, k: card.k, ...(asks ? { want: asks } : {}) } : undefined;
  if (picksFor(card) && hand.length) next = drawFor(next, target, picksFor(card));
  return { next: endTurn(next, skipsNext(card, stillIn(s).length) ? 2 : 1) };
}
export function rushDraw(s: Party): Party | null {
  if (s.turn !== me()) return null;
  if (s.drew) return { ...s, turn: nextSeat(s), drew: false, rushed: false };
  return { ...drawFor(s, me(), 1), drew: true };
}
