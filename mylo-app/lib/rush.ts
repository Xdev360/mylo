/* Colour Rush, the rules and the deck, shared by every table: against Mylo,
   two people in a chat, and a group in a room.

   Match the top card's colour, its number, or its action. The action cards:
   Pick 2 (the next player takes two and misses a turn), Hold on (the next
   player misses a turn), Turn back (play goes the other way; with two people
   it works like Hold on), Any colour (you say the colour), and Pick 4 (you say
   the colour and the next player takes four and misses a turn). */
export type Colour = 'red' | 'blue' | 'yellow' | 'green';
export type Action = 'two' | 'hold' | 'back' | 'any' | 'four';
/* 'white' is only in games dealt before green took its place. */
export type Card = { id: string; colour: Colour | 'white' | 'any'; n: number; k?: Action };
export const COLOURS: Colour[] = ['red', 'blue', 'yellow', 'green'];
export const colourName = (c: Card['colour']) => (c === 'white' ? 'green' : c === 'any' ? 'any colour' : c);
export const HEX: Record<Card['colour'], string> = { red: '#E5383B', blue: '#1D6FE8', yellow: '#F2AE00', green: '#17995B', white: '#17995B', any: '#17171A' };
export const ACTION: Record<Action, string> = { two: 'Pick 2', hold: 'Hold on', back: 'Turn back', any: 'Any colour', four: 'Pick 4' };
export const isWild = (c: Card) => c.k === 'any' || c.k === 'four';

const cid = () => Math.random().toString(36).slice(2, 10);
export function shuffle<T>(a: T[]) { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }

export function freshDeck(): Card[] {
  const out: Card[] = [];
  for (const colour of COLOURS) {
    for (const n of [0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9]) out.push({ id: cid(), colour, n });
    for (const k of ['two', 'two', 'hold', 'hold', 'back', 'back'] as Action[]) out.push({ id: cid(), colour, n: -1, k });
  }
  for (let i = 0; i < 4; i++) out.push({ id: cid(), colour: 'any', n: -1, k: 'any' }, { id: cid(), colour: 'any', n: -1, k: 'four' });
  return shuffle(out);
}
/* The first card up is always a plain number. */
export function firstUp(deck: Card[]): { up: Card; deck: Card[] } {
  const i = deck.findIndex(c => !c.k);
  return { up: deck[i], deck: deck.filter((_, j) => j !== i) };
}

export function fits(c: Card, top: Card, want?: Colour) {
  if (isWild(c)) return true;
  if (isWild(top)) return !want || c.colour === want;
  if (c.colour === top.colour) return true;
  return c.k ? c.k === top.k : !top.k && c.n === top.n;
}
export const matchText = (top: Card, want?: Colour) =>
  isWild(top) ? `Match ${want ?? 'any colour'}` : `Match ${colourName(top.colour)} or ${top.k ? ACTION[top.k] : top.n}`;
export const cardName = (c: Card) => (isWild(c) ? ACTION[c.k!] : `${colourName(c.colour)} ${c.k ? ACTION[c.k] : c.n}`);

/* What a card makes the next player do. */
export const picksFor = (c: Card) => (c.k === 'two' ? 2 : c.k === 'four' ? 4 : 0);
export const skipsNext = (c: Card, players: number) => c.k === 'two' || c.k === 'four' || c.k === 'hold' || (c.k === 'back' && players === 2);

/* The colour a hand has most of: what Mylo asks for. */
export function bestColour(hand: Card[]): Colour {
  const n = (c: Colour) => hand.filter(x => x.colour === c).length;
  return COLOURS.slice().sort((a, b) => n(b) - n(a))[0];
}
/* Points left in a hand, to break a tie. */
export const handPoints = (hand: Card[]) => hand.reduce((t, c) => t + (isWild(c) ? 50 : c.k ? 20 : c.n), 0);
