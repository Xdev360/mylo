'use client';

import { useEffect, useRef, useState } from 'react';
import Icon from '@/components/ui/Icon';
import { Head, useToast, BackLink } from '@/components/apps/ui';
import { Avatar } from '@/components/rooms/ui';
import { nameIn } from '@/lib/games/net';
import { errText, type ChancePick, type GamePlay, type Room } from '@/lib/rooms';
import { beginChance, chanceLock, chanceSettle, dealRush, join, me, rushDraw, rushOver, rushPlay, rushTimeout, sendParty, stillIn, type Party } from '@/lib/games/party';
import ShowOff from './ShowOff';
import Sheet from '@/components/ui/Sheet';
import RushCard, { CardBack, TurnCard, ColourPick } from './RushCard';
import { ACTION, HEX, cardName, fits, isWild, matchText, type Card, type Colour } from '@/lib/games/rush';

/* Group Chance and Mylo Cards for up to five people in a room. First a
   lobby where everyone takes a seat (faces fill the circles), then the
   host starts and everyone plays; anyone else in the room watches. */
type P = { g: GamePlay; s: Party; room: Room; roomId: string; pending: boolean; back: string; link?: LinkTable };
/* At a link table: what stands between rounds (sign in, or who we are waiting for) and after the last one. */
export type LinkTable = { between: React.ReactNode | null; after: React.ReactNode; leave: () => void };
const first = (room: Room, id: string) => (id === me() ? 'You' : nameIn(room, id));

export default function PartyScreen(p: P) {
  if (!p.s.started) return <Lobby {...p} />;
  return p.g.game === 'chance' ? <ChanceParty {...p} /> : <RushParty {...p} />;
}

function Seats({ s, room, highlight }: { s: Party; room: Room; highlight?: string | null }) {
  return (
    <div className="gp-seats">
      {Array.from({ length: s.max }, (_, i) => {
        const id = s.seats[i];
        const outNow = s.alive && id && !s.alive.includes(id);
        return (
          <span key={i} className={`gp-seat${id ? ' is-taken' : ''}${highlight && id === highlight ? ' is-hl' : ''}${outNow ? ' is-out' : ''}`} style={{ '--i': i } as React.CSSProperties}>
            {id ? <Avatar name={first(room, id)} size={52} id={id} /> : <span className="gp-free">+</span>}
            <span className="gp-seat-name">{id ? first(room, id) : 'Free'}</span>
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
    <main className="screen on-desk ax-no-tabs no-tabs gp">
      <Head title={g.game === 'chance' ? 'Chance · group' : 'Mylo Cards · group'} fallback={back} />
      <h1 className="gp-title">{g.game === 'chance' ? 'Rock, paper, scissors' : 'Mylo Cards'}</h1>
      <p className="t-body-s c-2 gp-sub">{g.game === 'chance' ? 'Everyone picks at once. Lose and you are out, until one is left.' : 'Match colour or number. Each round, whoever holds the most cards when someone finishes is out. Last one standing wins.'}</p>
      <Seats s={s} room={room} />
      <p className="t-caption c-3 gp-count">{s.seats.length} of {s.max} in · {s.max - s.seats.length} {s.max - s.seats.length === 1 ? 'seat' : 'seats'} free</p>
      <span className="spacer" />
      {!seated && s.seats.length < s.max && <button type="button" className="ax-btn" onClick={() => go(join(s), `${g.game === 'chance' ? 'Chance' : 'Mylo Cards'} · ${first(room, me())} joined`)}>Take a seat</button>}
      {host && <button type="button" className="ax-btn" disabled={s.seats.length < 2} onClick={() => go(g.game === 'chance' ? beginChance(s) : dealRush(s), `${g.game === 'chance' ? 'Chance' : 'Mylo Cards'} · game on`)}>{s.seats.length < 2 ? 'Waiting for one more' : `Start with ${s.seats.length}`}</button>}
      {seated && !host && <p className="ax-net-status">You are in. Waiting for {first(room, s.seats[0])} to start.</p>}
      <BackLink href={back} className="ax-btn ax-btn-soft">Back to chat</BackLink>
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
    <main className="screen on-desk ax-no-tabs no-tabs gp">
      <Head title={`Chance · round ${rounds.length}`} fallback={back} />
      <Seats s={s} room={room} highlight={s.winner} />
      {last?.picks && (
        <div className="gp-reveal" aria-live="polite">
          {Object.entries(last.picks).map(([id, p], i) => (
            <span key={id} className={`gp-reveal-one${last.out?.includes(id) ? ' is-out' : ''}`} style={{ '--i': i } as React.CSSProperties}>
              <Icon name={`apps/i-${p}`} size={40} /><span className="t-caption ax-600">{first(room, id)}</span>
            </span>
          ))}
          <p className="t-caption c-2 gp-reveal-note">{last.out?.length ? `${last.out.map(id => first(room, id)).join(', ')} out` : 'No one out, go again'}</p>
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
      <BackLink href={back} className="ax-btn ax-btn-soft">Back to chat</BackLink>
      {toast}
    </main>
  );
}

function RushParty({ g, s, room, roomId, pending, back, link }: P) {
  const [toast, say] = useToast();
  const [left, setLeft] = useState(45);
  const me_ = me();
  const mine = s.hands?.[me_] ?? [];
  const top = s.pile?.[s.pile.length - 1];
  const over = rushOver(s);
  const live = stillIn(s);
  const between = !!s.roundWinner && !over;
  const playing = live.includes(me_) && !over && !between;
  const myTurn = playing && s.turn === me_ && !pending;
  const others = s.seats.filter(id => id !== me_);
  const isOut = (id: string) => (s.outs ?? []).includes(id);
  const go = (next: Party | null, text: string) => {
    if (!next) return;
    const done = rushOver(next);
    sendParty(roomId, g, next, done ? `Mylo Cards · ${first(room, next.winner!)} wins` : next.roundWinner && !s.roundWinner ? `Mylo Cards · ${first(room, next.roundOut!)} is out` : text,
      done ? { winner: next.winner === me_ ? 'me' : next.winner!, how: `last of ${s.seats.length}` } : undefined).catch(e => say(errText(e)));
  };

  // 45 seconds a turn; at nought you draw (if you haven't) and the turn passes.
  useEffect(() => {
    if (!myTurn) return;
    const started = Date.now();
    const id = setInterval(() => setLeft(Math.max(0, 45 - Math.floor((Date.now() - started) / 1000))), 250);
    return () => { clearInterval(id); setLeft(45); };
  }, [myTurn, s.pile?.length, s.turn]);
  useEffect(() => {
    if (!myTurn || left > 0) return;
    const t = setTimeout(() => go(rushTimeout(s), 'Mylo Cards · time up'), 0);
    return () => clearTimeout(t);
  });

  const [asking, setAsking] = useState<Card | null>(null);
  const asked = asking && myTurn && mine.some(c => c.id === asking.id) ? asking : null;
  const put = (c: Card, want?: Colour) => {
    const r = rushPlay(s, c, want); if (!r) return;
    go(r.next, 'Mylo Cards · played');
  };
  const last = s.last;
  const news = !last || over || between ? '' : (() => {
    const by = last.by === me_ ? 'You' : first(room, last.by), to = last.to === me_ ? 'You' : first(room, last.to ?? '');
    if (last.k === 'two' || last.k === 'four') return `${ACTION[last.k]}! ${to} ${to === 'You' ? 'take' : 'takes'} ${last.k === 'two' ? 'two' : 'four'}${last.want ? `. Now ${last.want}` : ''}`;
    if (last.k === 'any') return `${by} asked for ${last.want}`;
    return last.k === 'back' && live.length > 2 ? `${by} turned it back` : `Hold on! ${to} ${to === 'You' ? 'miss' : 'misses'} a turn`;
  })();
  const tapCard = (c: Card, el: HTMLElement) => {
    if (!myTurn || !top) return;
    if (!fits(c, top, s.want)) { say(matchText(top, s.want)); el.animate([{ translate: '0 0' }, { translate: '-6px 0' }, { translate: '6px 0' }, { translate: '0 0' }], { duration: 260, composite: 'add' }); return; }
    if (isWild(c) && mine.length > 1) { setAsking(c); return; }
    put(c);
  };
  const spread = Math.min(46, mine.length > 1 ? 216 / (mine.length - 1) : 0);
  const width = spread * (mine.length - 1) + 84;
  const status = over || between ? '' : isOut(me_) ? 'You’re out. Watching' : !live.includes(me_) ? 'Watching'
    : myTurn ? `Your turn · 0:${String(left).padStart(2, '0')}` : `${first(room, s.turn ?? '')}’s turn`;

  return (
    <main className="screen on-desk ax-no-tabs no-tabs ax-game ax-rush">
      <Head title={live.length > 2 ? `Mylo Cards · ${live.length} left` : 'Mylo Cards · final'} fallback={back} />
      <div className={`ax-rush-players${others.length > 1 ? ' is-many' : ''}`}>
        {others.map(id => {
          const n = (s.hands?.[id] ?? []).length;
          return (
            <div key={id} className={`ax-rush-player${s.turn === id && !between && !over ? ' is-turn' : ''}${isOut(id) ? ' is-out' : ''}`}>
              <Avatar name={first(room, id)} size={36} id={id} />
              <span className="ax-13 ax-600 gp-name">{first(room, id)}</span>
              <span className="ax-11 c-2 ax-count" key={n}>{isOut(id) ? 'Out' : `${n} ${n === 1 ? 'card' : 'cards'}`}</span>
            </div>
          );
        })}
      </div>
      <div className="ax-rush-table">
        <button type="button" className="ax-rush-draw" onClick={() => go(rushDraw(s), s.drew ? 'Mylo Cards · passed' : 'Mylo Cards · drew')} disabled={!myTurn} aria-label={s.drew ? 'Pass' : 'Draw a card'}>
          <span className="mc-deck"><CardBack /><CardBack /><CardBack /></span>
          <span className="ax-12 ax-600 c-2">{s.drew ? 'Pass' : 'Draw'}</span>
        </button>
        <div className="ax-rush-pile" aria-label={top ? `Top card ${cardName(top)}` : 'Pile'}>
          {(s.pile?.length ?? 0) > 1 && <RushCard card={s.pile![s.pile!.length - 2]} className="is-under" />}
          {top && <TurnCard card={top} want={s.want} key={top.id} className="is-top is-turning" />}
        </div>
      </div>
      {top && playing && <p className="ax-rush-match"><span className="ax-chip-static">{s.want && <i className="ax-want" style={{ background: HEX[s.want] }} />}{matchText(top, s.want)}</span></p>}
      <p className="ax-rush-news" aria-live="polite">{news && top && <span key={top.id}>{news}</span>}</p>
      {playing && (
        <div className="ax-hand" style={{ width }} role="list" aria-label="Your hand">
          {mine.map((c, i) => {
            const ok = myTurn && !!top && fits(c, top, s.want);
            const mid = (mine.length - 1) / 2;
            return (
              <button key={c.id} type="button" role="listitem" className={`ax-hand-card${ok ? ' is-ok' : ''}`} onClick={e => tapCard(c, e.currentTarget)}
                      aria-label={`${cardName(c)}${ok ? ', playable' : ''}`}
                      style={{ left: i * spread, rotate: `${(i - mid) * 5}deg`, translate: `0 ${Math.abs(i - mid) * 5 - (ok ? 28 : 0)}px`, zIndex: i }}>
                <TurnCard card={c} className="is-turning" />
              </button>
            );
          })}
        </div>
      )}
      <div className="ax-rush-foot">
        <p className="t-body ax-600">{status}</p>
        {myTurn && <span className="ax-turnbar" aria-hidden><i style={{ transform: `scaleX(${left / 45})` }} /></span>}
      </div>
      {toast}
      <ColourPick card={asked} onCancel={() => setAsking(null)} onPick={want => { const c = asked!; setAsking(null); put(c, want); }} />
      <Sheet open={between} onClose={() => {}} title={s.roundOut === me_ ? 'You’re out' : `${first(room, s.roundOut ?? '')} is out`}
             sub={`${first(room, s.roundWinner ?? '')} emptied ${s.roundWinner === me() ? 'your' : 'their'} hand first. ${first(room, s.roundOut ?? '')} had the most cards left (${s.left?.[s.roundOut ?? ''] ?? 0}). ${live.length} play on.`}>
        <img className="ax-sticker ax-round-sticker" src={s.roundOut === me_ ? '/figma/apps/mylo-sad.svg' : '/figma/apps/mylo-laugh.svg'} alt="" width={124} height={124} />
        {link?.between ?? (live.includes(me_) && <button type="button" className="ax-btn" onClick={() => go(dealRush(s, (s.round ?? 1) + 1), `Mylo Cards · ${live.length} left`)}>Next round</button>)}
        {link ? <button type="button" className="ax-btn ax-btn-soft" onClick={link.leave}>Leave the table</button> : <BackLink href={back} className="ax-btn ax-btn-soft">Back to chat</BackLink>}
      </Sheet>
      <Sheet open={over} onClose={() => {}} title={s.winner === me_ ? 'You win!' : `${first(room, s.winner ?? '')} wins`}
             sub={`Last one standing. ${first(room, s.roundOut ?? '')} went out in the final.`}>
        <img className="ax-sticker ax-round-sticker" src={s.winner === me_ ? '/figma/apps/mylo-laugh.svg' : '/figma/apps/mylo-sad.svg'} alt="" width={124} height={124} />
        {over && <ShowOff pic={{ game: 'rush', card: top, won: s.winner === me_, title: s.winner === me_ ? 'Out of cards. Out of mercy.' : `${first(room, s.winner ?? '')} cleaned us out`, line: `${s.winner === me_ ? 'I' : first(room, s.winner ?? '')} won, last of ${s.seats.length}`, sub: `${first(room, s.roundOut ?? '') === 'You' ? 'I' : first(room, s.roundOut ?? '')} still had ${s.left?.[s.roundOut ?? ''] ?? 0} cards` }} />}
        {link ? link.after : <BackLink href={back} className="ax-btn ax-btn-soft">Back to chat</BackLink>}
      </Sheet>
    </main>
  );
}
