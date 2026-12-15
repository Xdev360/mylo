'use client';

import { supabase } from './supabase';
import { myId } from './rooms-remote';
import { ME, gameTitle, type ChancePick, type GamePlay } from './rooms-core';
import { msgs } from './rooms';

/* Group games in a room, for up to five: Chance (rock paper scissors,
   knockout) and Colour Rush. Like the two-player games they live in the
   room's messages: each move sends the whole table again. Seats hold real
   user ids, so every phone reads the same table.

   The table: { party: true, max, seats, started, ... }. Until the host taps
   Start anyone in the room can take a seat; after that the rest watch. */

export const PARTY_GAMES = ['chance', 'rush'] as const;
export type PartyGame = typeof PARTY_GAMES[number];
export const PARTY_MAX: Record<PartyGame, number> = { chance: 5, rush: 5 };

export type Card = { id: string; colour: 'red' | 'blue' | 'yellow' | 'white'; n: number };
export type ChanceRound = { locked: string[]; picks?: Record<string, ChancePick>; out?: string[] };
export type Party = {
  party: true; max: number; seats: string[]; started: boolean;
  // Chance
  alive?: string[]; rounds?: ChanceRound[];
  // Colour Rush
  deck?: Card[]; pile?: Card[]; hands?: Record<string, Card[]>; turn?: string; drew?: boolean; rushed?: boolean;
  wins?: Record<string, number>; round?: number; roundWinner?: string | null;
  done?: string[]; out?: string | null;
  // Both
  winner?: string | null;
};

export const partyOf = (g: GamePlay | undefined): Party | null =>
  g?.state && (g.state as Record<string, unknown>).party === true ? (g.state as unknown as Party) : null;
export const me = () => myId() ?? '';

const gid = () => `g${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
const cid = () => Math.random().toString(36).slice(2, 10);

export async function startParty(roomId: string, game: PartyGame): Promise<GamePlay> {
  const state: Party = { party: true, max: PARTY_MAX[game], seats: [me()], started: false };
  const play: GamePlay = { game, gameId: gid(), hostId: ME, guestId: null, state: state as unknown as Record<string, unknown> };
  await msgs.send(roomId, { kind: 'game', game: play, text: `${gameTitle(game)} · who's in?` });
  return play;
}

export function sendParty(roomId: string, g: GamePlay, s: Party, text: string, over?: GamePlay['over']) {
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

/* ── Colour Rush for up to five, one round: match colour or number; can't,
   draw one. Down to two cards, press Rush! first or take one back. The first
   to empty their hand wins; the rest play on for their places, and the last
   one still holding cards is out. Whoever has finished watches. ── */
const COLOURS: Card['colour'][] = ['red', 'blue', 'yellow', 'white'];
function shuffle<T>(a: T[]) { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }
export const fits = (c: Card, top: Card) => c.colour === top.colour || c.n === top.n;

export function dealRush(s: Party, round = 1): Party {
  const deck = shuffle(COLOURS.flatMap(colour => [0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9].map(n => ({ id: cid(), colour, n }))));
  const hands: Record<string, Card[]> = {};
  const per = s.seats.length > 3 ? 5 : 7;
  for (const id of s.seats) hands[id] = deck.splice(0, per);
  const pile = deck.splice(0, 1);
  return { ...s, started: true, deck, pile, hands, round, done: [], out: null, winner: undefined, turn: s.seats[(round - 1) % s.seats.length], drew: false, rushed: false, roundWinner: null };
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
export const stillIn = (s: Party) => s.seats.filter(id => !(s.done ?? []).includes(id));
function nextSeat(s: Party) {
  const live = stillIn(s);
  for (let k = 1; k <= s.seats.length; k++) {
    const id = s.seats[(s.seats.indexOf(s.turn!) + k) % s.seats.length];
    if (live.includes(id)) return id;
  }
  return s.turn!;
}

function endTurn(s: Party): Party {
  const who = s.turn!;
  if (!(s.hands?.[who] ?? []).length) {
    const done = [...(s.done ?? []), who];
    const next: Party = { ...s, done, winner: done[0] };
    const live = stillIn(next);
    // One left holding cards: they're out and the game is over.
    if (live.length <= 1) return { ...next, out: live[0] ?? null, turn: undefined };
    return { ...next, turn: nextSeat(next), drew: false, rushed: false };
  }
  return { ...s, turn: nextSeat(s), drew: false, rushed: false };
}
export const rushOver = (s: Party) => !!s.started && s.out !== undefined && s.out !== null;
/* Time ran out on my turn: draw if I haven't, then pass. */
export function rushTimeout(s: Party): Party | null {
  if (s.turn !== me()) return null;
  const t = s.drew ? s : drawFor(s, me(), 1);
  return { ...t, turn: nextSeat(t), drew: false, rushed: false };
}

export function rushPlay(s: Party, card: Card): { next: Party; penalty: boolean } | null {
  const who = me();
  const top = s.pile?.[s.pile.length - 1];
  if (s.turn !== who || !top || !fits(card, top)) return null;
  const hand = (s.hands?.[who] ?? []).filter(c => c.id !== card.id);
  let next: Party = { ...s, pile: [...(s.pile ?? []), card], hands: { ...s.hands, [who]: hand } };
  const penalty = hand.length === 1 && !s.rushed;
  if (penalty) next = drawFor(next, who, 1);
  return { next: endTurn(next), penalty };
}
export function rushDraw(s: Party): Party | null {
  if (s.turn !== me()) return null;
  if (s.drew) return { ...s, turn: nextSeat(s), drew: false, rushed: false };
  return { ...drawFor(s, me(), 1), drew: true };
}
export const rushCall = (s: Party): Party | null => (s.turn === me() && !s.rushed ? { ...s, rushed: true } : null);
