'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import Icon from '@/components/Icon';
import Sheet from '@/components/Sheet';
import { useHydrated, useLocal } from '@/lib/local';
import { uid, useResults } from '@/lib/apps';
import { flyFrom, lessMotion } from './motion';
import { Avatar, Head, useToast, BackLink } from './ui';
import RushCard, { ColourPick, RushHelp } from './RushCard';
import { ACTION, HEX, bestColour, cardName, firstUp, fits, freshDeck, isWild, matchText, picksFor, shuffle, skipsNext, type Action, type Card, type Colour } from '@/lib/rush';

/* G6 · Colour Rush (879:184493). Match the top card's colour, number or
   action (lib/rush.ts has the rules: Pick 2, Hold on, Turn back, Any colour,
   Pick 4); can't, so draw one. Down to two cards, press Rush! before you play, or
   draw one. First to empty their hand takes the round. Against Mylo, fifteen
   seconds a turn. The cards move like cards: a new round deals the hand
   from the deck one by one, a played card flies from the hand (or from
   Mylo's seat) onto the pile, a drawn card comes off the deck, and the fan
   closes up around the gap. */
export type Who = 'you' | 'mylo';
export type Save = {
  id: string; round: number; deck: Card[]; pile: Card[]; hands: Record<Who, Card[]>;
  turn: Who; drew: boolean; rushed: boolean; wins: Record<Who, number>; winner?: Who;
  want?: Colour; last?: { who: Who; k: Action; want?: Colour };
};
const TURN = 15;

export function deal(round: number, wins: Record<Who, number>, id = uid()): Save {
  const all = freshDeck();
  const you = all.splice(0, 7), mylo = all.splice(0, 7);
  const { up, deck } = firstUp(all);
  return { id, round, deck, pile: [up], hands: { you, mylo }, turn: round % 2 ? 'you' : 'mylo', drew: false, rushed: false, wins };
}
function draw(s: Save, who: Who, k = 1): Save {
  let deck = s.deck.slice(), pile = s.pile.slice();
  const hand = s.hands[who].slice();
  for (let i = 0; i < k; i++) {
    if (!deck.length) { const top = pile.pop()!; deck = shuffle(pile); pile = [top]; }
    if (!deck.length) break;
    hand.push(deck.shift()!);
  }
  return { ...s, deck, pile, hands: { ...s.hands, [who]: hand } };
}
const other = (w: Who): Who => (w === 'you' ? 'mylo' : 'you');
/* After a play: a hand at nought takes the round, else the turn passes
   (or stays, when the card made the other player miss it). */
function end(s: Save, again = false): Save {
  for (const w of ['you', 'mylo'] as Who[]) if (!s.hands[w].length) return { ...s, wins: { ...s.wins, [w]: s.wins[w] + 1 }, winner: w };
  return { ...s, turn: again ? s.turn : other(s.turn), drew: false, rushed: false };
}
function playCard(s: Save, who: Who, card: Card, want?: Colour) {
  const hand = s.hands[who].filter(c => c.id !== card.id);
  let next: Save = { ...s, pile: [...s.pile, card], hands: { ...s.hands, [who]: hand }, want: isWild(card) ? want ?? bestColour(hand) : undefined,
    last: card.k ? { who, k: card.k, ...(isWild(card) ? { want: want ?? bestColour(hand) } : {}) } : undefined };
  // Forgot Rush!: one card back, not two, so a round still ends.
  const penalty = hand.length === 1 && !s.rushed;
  if (penalty) next = draw(next, who, 1);
  const picks = picksFor(card);
  if (picks && hand.length) next = draw(next, other(who), picks);
  return { next: end(next, skipsNext(card, 2)), penalty };
}

export default function RushGame() {
  const ready = useHydrated();
  const [save, setSave] = useLocal<Save>('mylo.apps.rush.v1', deal(1, { you: 0, mylo: 0 }));
  if (!ready) return <main className="screen on-desk" aria-busy="true" />;
  return <RushPlay key={save.id} save={save} setSave={setSave} />;
}

/* `net` is a game with a person in a room (NetGames.tsx): no Mylo moves, a
   longer turn, and the first to two rounds takes the game. */
export function RushPlay({ save, setSave, net }: { save: Save; setSave: (s: Save | ((p: Save) => Save)) => void; net?: { vs: string; watching?: boolean; back: string; onRematch?: () => void } }) {
  const VS = net?.vs ?? 'Mylo';
  const [, setResults] = useResults();
  const [toast, showToast] = useToast();
  const [left, setLeft] = useState(net ? 45 : TURN);
  const [menu, setMenu] = useState(false);
  const [roundSeen, setRoundSeen] = useState(false);
  useEffect(() => { const t = setTimeout(() => setRoundSeen(false), 0); return () => clearTimeout(t); }, [save.round]);
  const top = save.pile[save.pile.length - 1];
  const mine = save.hands.you;
  const yourTurn = save.turn === 'you' && !save.winner && !net?.watching;
  const turnSecs = net ? 45 : TURN;
  const matchOver = !!net && (save.wins.you >= 2 || save.wins.mylo >= 2);

  const log = useCallback((s: Save) => {
    if (s.winner && !net) setResults(r => (r.some(x => x.id === s.id) ? r : [{ id: s.id, game: 'rush', vs: VS, outcome: s.winner === 'you' ? 'won' : 'lost', at: new Date().toISOString(), how: `Round ${s.round}` }, ...r]));
  }, [setResults, net, VS]);
  const commit = useCallback((s: Save) => { setSave(s); log(s); }, [setSave, log]);

  // Your turn's clock; at nought you draw (if you haven't) and the turn passes.
  useEffect(() => {
    if (!yourTurn) return;
    const started = Date.now();
    const id = setInterval(() => setLeft(Math.max(0, turnSecs - Math.floor((Date.now() - started) / 1000))), 250);
    return () => { clearInterval(id); setLeft(turnSecs); };
  }, [yourTurn, save.round, turnSecs, save.pile.length]);
  useEffect(() => {
    if (!yourTurn || left > 0) return;
    const t = setTimeout(() => commit(end(save.drew ? save : draw(save, 'you'))), 0);
    return () => clearTimeout(t);
  }, [left, yourTurn, save, commit]);

  // Mylo's turn.
  useEffect(() => {
    if (net || save.turn !== 'mylo' || save.winner) return;
    const t = setTimeout(() => {
      let cur = save;
      const t0 = cur.pile[cur.pile.length - 1];
      let options = cur.hands.mylo.filter(c => fits(c, t0, cur.want));
      if (!options.length) {
        cur = draw(cur, 'mylo');
        options = cur.hands.mylo.filter(c => fits(c, t0, cur.want));
        if (!options.length) { commit(end(cur)); return; }
      }
      // Mylo keeps his colour cards for last and his actions for when you are close to out.
      const count = (c: Card) => cur.hands.mylo.filter(x => x.colour === c.colour).length;
      const close = cur.hands.you.length <= 3;
      const worth = (c: Card) => (isWild(c) ? (close && c.k === 'four' ? 30 : -20) : count(c) + (c.k ? (close ? 20 : 1) : 0));
      const card = options.sort((a, b) => worth(b) - worth(a) || b.n - a.n)[0];
      if (cur.hands.mylo.length === 2 && Math.random() < 0.9) cur = { ...cur, rushed: true };
      commit(playCard(cur, 'mylo', card, bestColour(cur.hands.mylo.filter(c => c.id !== card.id))).next);
    }, 1100);
    return () => clearTimeout(t);
  }, [save, commit, net]);

  // Where things fly from and to.
  const deckRef = useRef<HTMLImageElement>(null);
  const seatRef = useRef<HTMLDivElement>(null);
  const pileRef = useRef<HTMLDivElement>(null);
  const handRef = useRef<HTMLDivElement>(null);
  const played = useRef<Map<string, DOMRect>>(new Map());
  const seen = useRef<{ top: string; hand: Set<string> } | null>(null);
  useLayoutEffect(() => {
    const before = seen.current;
    seen.current = { top: top.id, hand: new Set(mine.map(c => c.id)) };
    if (lessMotion()) return;
    // The pile: a card from your hand, or one Mylo put down.
    if (before && before.top !== top.id) {
      const el = pileRef.current?.querySelector('.is-top');
      const from = played.current.get(top.id) ?? seatRef.current?.getBoundingClientRect();
      flyFrom(el, from, { scale: true, rotate: played.current.has(top.id) ? -10 : 14, duration: 420 });
      played.current.delete(top.id);
    }
    // New cards in your hand come off the deck; a new round deals them one by one.
    const deck = deckRef.current?.getBoundingClientRect();
    const fresh = mine.filter(c => !before?.hand.has(c.id));
    fresh.forEach((c, k) => {
      const el = handRef.current?.querySelector(`[data-card="${c.id}"]`);
      flyFrom(el, deck, { scale: true, rotate: -18, duration: 460, delay: before ? k * 90 : 120 + k * 70 });
    });
  });

  const [asking, setAsking] = useState<{ card: Card; from: DOMRect } | null>(null);
  const asked = asking && yourTurn && mine.some(c => c.id === asking.card.id) ? asking : null;
  const put = (c: Card, from: DOMRect, want?: Colour) => {
    played.current.set(c.id, from);
    const { next, penalty } = playCard(save, 'you', c, want);
    if (penalty) showToast('You forgot Rush! Draw one.');
    commit(next);
  };
  const tapCard = (c: Card, el: HTMLElement) => {
    if (!yourTurn) return;
    if (!fits(c, top, save.want)) { showToast(matchText(top, save.want)); el.animate([{ translate: '0 0' }, { translate: '-6px 0' }, { translate: '6px 0' }, { translate: '0 0' }], { duration: 260, composite: 'add' }); return; }
    if (isWild(c) && mine.length > 1) { setAsking({ card: c, from: el.getBoundingClientRect() }); return; }
    put(c, el.getBoundingClientRect());
  };
  // Say what an action card just did.
  const last = save.last;
  const news = !last || save.winner ? '' : (() => {
    const by = last.who === 'you' ? 'You' : VS, to = last.who === 'you' ? VS : 'you';
    if (last.k === 'two' || last.k === 'four') return `${ACTION[last.k]}! ${to === 'you' ? 'You take' : `${to} takes`} ${last.k === 'two' ? 'two' : 'four'}${last.want ? `. Now ${last.want}` : ''}`;
    if (last.k === 'any') return `${by} asked for ${last.want}`;
    return last.who === 'you' ? 'Hold on! You go again' : `Hold on! ${VS} goes again`;
  })();
  const tapDraw = () => {
    if (!yourTurn || save.drew) return;
    const next = { ...draw(save, 'you'), drew: true };
    const got = next.hands.you[next.hands.you.length - 1];
    setSave(next);
    if (!fits(got, top, save.want)) setTimeout(() => setSave(s => (s.turn === 'you' && s.drew && !s.winner ? end(s) : s)), 700);
  };
  const needRush = yourTurn && mine.length === 2 && !save.rushed;
  const rush = () => { if (yourTurn && mine.length === 2 && !save.rushed) { setSave({ ...save, rushed: true }); showToast('Rush!'); } };

  // The hand as a fan that fits the screen.
  const spread = Math.min(46, mine.length > 1 ? 216 / (mine.length - 1) : 0);
  const width = spread * (mine.length - 1) + 84;
  return (
    <main className="screen on-desk ax-no-tabs no-tabs ax-game ax-rush">
      <Head title={net ? `Colour Rush · you vs ${VS} · round ${save.round}` : `Colour Rush · round ${save.round}`} fallback={net?.back ?? '/games'}
            right={<button type="button" className="ax-more is-soft" aria-label="More" onClick={() => setMenu(true)}><Icon name="apps/i-more" size={22} /></button>} />
      <div className="ax-rush-players">
        <div ref={seatRef} className={`ax-rush-player${save.turn === 'mylo' && !save.winner ? ' is-turn' : ''}`}>
          <Avatar name={VS} size={36} tint="var(--tint-green)" />
          <span className="ax-13 ax-600">{VS}</span>
          <span className="ax-11 c-2 ax-count" key={save.hands.mylo.length}>{save.hands.mylo.length} {save.hands.mylo.length === 1 ? 'card' : 'cards'}</span>
        </div>
      </div>
      <div className="ax-rush-table">
        <button type="button" className="ax-rush-draw" onClick={tapDraw} disabled={!yourTurn || save.drew} aria-label="Draw a card">
          <img ref={deckRef} src="/figma/apps/rush-back.svg" alt="" width={99} height={135} />
          <span className="ax-12 ax-600 c-2">Draw</span>
        </button>
        <div ref={pileRef} className="ax-rush-pile" aria-label={`Top card ${cardName(top)}`}>
          {save.pile.length > 1 && <RushCard card={save.pile[save.pile.length - 2]} className="is-under" />}
          <RushCard card={top} want={save.want} key={top.id} className="is-top" />
        </div>
      </div>
      <p className="ax-rush-match"><span className="ax-chip-static">{save.want && <i className="ax-want" style={{ background: HEX[save.want] }} />}{needRush ? 'Two cards left: press Rush! first' : matchText(top, save.want)}</span></p>
      <p className="ax-rush-news" aria-live="polite">{news && <span key={top.id}>{news}</span>}</p>
      <div ref={handRef} className="ax-hand" style={{ width }} role="list" aria-label="Your hand">
        {mine.map((c, i) => {
          const ok = yourTurn && fits(c, top, save.want);
          const mid = (mine.length - 1) / 2;
          return (
            <button key={c.id} type="button" role="listitem" data-card={c.id} className={`ax-hand-card${ok ? ' is-ok' : ''}`} onClick={e => tapCard(c, e.currentTarget)}
                    aria-label={`${cardName(c)}${ok ? ', playable' : ''}`}
                    style={{ left: i * spread, rotate: `${(i - mid) * 5}deg`, translate: `0 ${Math.abs(i - mid) * 5 - (ok ? 28 : 0)}px`, zIndex: i }}>
              <RushCard card={c} />
            </button>
          );
        })}
      </div>
      <div className="ax-rush-foot">
        <p className="t-body ax-600">{save.winner ? '' : yourTurn ? `Your turn · 0:${String(left).padStart(2, '0')}` : `${VS}’s turn`}</p>
        <button type="button" className={`ax-btn ax-rush-btn${save.rushed && yourTurn ? ' is-pressed' : ''}${needRush ? ' is-due' : ''}`} onClick={rush}
                disabled={!yourTurn || mine.length !== 2 || save.rushed}>Rush!</button>
      </div>
      {toast}
      <ColourPick card={asked?.card ?? null} onCancel={() => setAsking(null)} onPick={want => { const a = asked!; setAsking(null); put(a.card, a.from, want); }} />
      <Sheet open={!!save.winner && !roundSeen} onClose={() => (net ? setRoundSeen(true) : setSave(deal(save.round + 1, save.wins)))}
             title={matchOver ? (save.wins.you >= 2 ? `You beat ${VS}` : `${VS} won`) : save.winner === 'you' ? `You take round ${save.round}` : `${VS} takes round ${save.round}`} sub={`You ${save.wins.you}, ${VS} ${save.wins.mylo}.${net && !matchOver ? ' First to two rounds wins.' : ''}`}>
        {save.winner && <img className="ax-sticker ax-round-sticker" src={save.winner === 'you' ? '/figma/apps/mylo-laugh.svg' : '/figma/apps/mylo-sad.svg'} alt="" width={124} height={124} />}
        {matchOver
          ? <>{net?.onRematch && <button type="button" className="ax-btn" onClick={net.onRematch}>Rematch</button>}<BackLink href={net!.back} className="ax-btn ax-btn-soft">Back to chat</BackLink></>
          : (!net?.watching && <button type="button" className="ax-btn" onClick={() => setSave(deal(save.round + 1, save.wins))}>Next round</button>)}
      </Sheet>
      <Sheet open={menu} onClose={() => setMenu(false)} title="Colour Rush">
        <RushHelp />
        <div className="ax-menu">
          {!net && <button type="button" className="ax-menu-row" onClick={() => { setMenu(false); setSave(deal(1, { you: 0, mylo: 0 })); }}><Icon name="apps/i-repeat" size={22} />Start again</button>}
          <BackLink href={net?.back ?? '/games'} className="ax-menu-row"><Icon name={net ? 'apps/i-chat' : 'apps/i-more'} size={22} />{net ? 'Back to chat' : 'All games'}</BackLink>
        </div>
      </Sheet>
    </main>
  );
}
