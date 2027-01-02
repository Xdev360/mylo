'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import Icon from '@/components/ui/Icon';
import { useResults } from '@/lib/apps';
import { chancePick, chanceScore, fromSeats, gameHref, latest, nameIn, roundWinner, seatOf, send, start, toSeats, type NetGame } from '@/lib/games/net';
import { ScrabblePlay, type Save as ScrabbleSave } from './ScrabbleGame';
import { RushPlay, type Save as RushSave } from './RushGame';
import { ME, errText, gameTitle, useRoom, type ChancePick, type GamePlay, type Room } from '@/lib/rooms';
import * as C from '@/lib/games/chess';
import ShowOff from './ShowOff';
import ChessBoard from './ChessBoard';
import { replay, type Line } from './ChessGame';
import { Head, useToast, BackLink } from '@/components/apps/ui';
import { Avatar as RoomAvatar } from '@/components/rooms/ui';
import PartyScreen from './PartyGames';
import { partyOf } from '@/lib/games/party';

/* A player's real picture (photo or Mylo); an empty seat is a dashed circle you can take. */
function Avatar({ name, size, id }: { name: string; size: number; me?: boolean; id?: string | null }) {
  if (!id) return <span className="ax-seat-free" style={{ width: size, height: size }} aria-label="Free seat">+</span>;
  return <RoomAvatar name={name} size={size} id={id} />;
}

/* Chess and Chance between two people in a room. The game lives in the
   room's messages (lib/games/net.ts): this screen reads the newest one for
   its gameId and every move sends the next. The room's live updates bring
   the other player's moves in. */
export default function NetGameScreen({ game, roomId, gameId, replay: rewatch = false }: { game: NetGame; roomId: string; gameId: string; replay?: boolean }) {
  const { ready, signedOut, room, all, status } = useRoom(roomId);
  const msg = latest(all, gameId);
  const back = `/chats/${roomId}`;
  if (signedOut) return <Gone title={gameTitle(game)} back="/games" text="Sign in to play with your room." />;
  if (!ready || (!msg && status !== 'ready')) return (
    <main className="screen on-desk ax-no-tabs no-tabs ax-game" aria-busy="true">
      <Head title={gameTitle(game)} fallback={back} />
      <div className="ax-net-wait"><span className="ax-net-wait-board" /><span className="ax-net-wait-line" /><span className="ax-net-wait-line is-short" /></div>
      <SlowLoad back={back} />
    </main>
  );
  if (!room || !msg?.game) return <Gone title={gameTitle(game)} back={room ? back : '/games'} text="This game is not in this chat any more." />;
  const props = { g: msg.game, room, roomId, pending: !!msg.pending, back };
  if (rewatch) return <Replay {...props} steps={all.filter(m => m.kind === 'game' && m.game?.gameId === gameId && !m.deleted).map(m => m.game!)} />;
  const party = partyOf(msg.game);
  if (party) return <PartyScreen {...props} s={party} />;
  return game === 'chess' ? <ChessNet {...props} /> : game === 'chance' ? <ChanceNet {...props} /> : game === 'scrabble' ? <ScrabbleNet {...props} /> : <RushNet {...props} />;
}

type P = { g: GamePlay; room: Room; roomId: string; pending: boolean; back: string };

function Gone({ title, back, text }: { title: string; back: string; text: string }) {
  return (
    <main className="screen on-desk ax-no-tabs no-tabs ax-result">
      <Head title={title} fallback={back} />
      <p className="ax-14 c-2 ax-center" style={{ marginTop: 48 }}>{text}</p>
    </main>
  );
}

/* Saves a finished game to Recent once, with who it was against. */
function useSaveResult(g: GamePlay, room: Room) {
  const [, setResults] = useResults();
  useEffect(() => {
    if (!g.over) return;
    const seat = seatOf(g);
    if (seat !== 'host' && seat !== 'guest') return;
    const vs = nameIn(room, seat === 'host' ? g.guestId : g.hostId);
    const outcome = g.over.winner === null ? 'draw' : g.over.winner === ME ? 'won' : 'lost';
    setResults(r => (r.some(x => x.id === g.gameId) ? r : [{ id: g.gameId, game: g.game as 'chess', vs, outcome, at: new Date().toISOString(), how: g.over!.how, ...(g.line ? { moves: Math.ceil(g.line.length / 2) } : {}) }, ...r]));
  }, [g, room, setResults]);
}

function Rematch({ g, roomId }: { g: GamePlay; roomId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const seat = seatOf(g);
  if (seat !== 'host' && seat !== 'guest') return null;
  const other = seat === 'host' ? g.guestId : g.hostId;
  return (
    <button type="button" className="ax-btn" disabled={busy} onClick={() => {
      setBusy(true);
      start(roomId, g.game as NetGame, other).then(n => router.replace(gameHref(roomId, n))).catch(() => setBusy(false));
    }}><Icon name="apps/i-repeat" size={22} />Rematch</button>
  );
}

const HOW: Record<Exclude<C.Ending, null | 'checkmate'>, string> = {
  stalemate: 'Draw by stalemate', repetition: 'Draw by repetition', fifty: 'Draw by the fifty move rule', material: 'Draw, not enough pieces left'
};

function ChessNet({ g, room, roomId, pending, back }: P) {
  const [toast, showToast] = useToast();
  const [sel, setSel] = useState<number | null>(null);
  const [promo, setPromo] = useState<{ from: number; to: number } | null>(null);
  useSaveResult(g, room);
  const line = useMemo(() => (g.line ?? []) as Line, [g.line]);
  const { pos, sans, last } = useMemo(() => replay(line), [line]);
  const legal = useMemo(() => C.legal(pos), [pos]);
  const seat = seatOf(g);
  const mine: C.Side | null = seat === 'host' ? 'w' : seat === 'guest' || seat === 'open' ? 'b' : null;
  const myTurn = !g.over && !pending && mine === pos.turn;
  const white = nameIn(room, g.hostId), black = g.guestId ? nameIn(room, g.guestId) : 'Free seat';
  const top = mine === 'b' ? { n: white, s: 'w' as C.Side } : { n: black, s: 'b' as C.Side };
  const bottom = mine === 'b' ? { n: seat === 'open' ? 'You (join as black)' : black, s: 'b' as C.Side } : { n: white, s: 'w' as C.Side };

  const commit = (m: C.Move) => {
    setSel(null);
    const nextLine: Line = [...line, m.promo ? [m.from, m.to, m.promo] : [m.from, m.to]];
    const after = replay(nextLine);
    const e = C.ending(after.pos, after.keys);
    const next: GamePlay = { ...g, line: nextLine, guestId: seat === 'open' ? ME : g.guestId };
    if (e === 'checkmate') next.over = { winner: ME, how: `Checkmate in ${Math.ceil(nextLine.length / 2)} moves` };
    else if (e) next.over = { winner: null, how: HOW[e] };
    const san = after.sans[after.sans.length - 1] ?? '';
    send(roomId, next, next.over ? `Chess · ${next.over.how}` : `Chess · ${san}`).catch(err => showToast(errText(err)));
  };
  const resign = () => {
    const other = seat === 'host' ? g.guestId : g.hostId;
    const next: GamePlay = { ...g, over: other ? { winner: other, how: 'Resigned' } : { winner: null, how: 'Called off' } };
    send(roomId, next, `Chess · ${next.over!.how}`).catch(err => showToast(errText(err)));
  };

  const targets = sel === null ? [] : [...new Set(legal.filter(m => m.from === sel).map(m => m.to))];
  const tap = (i: number) => {
    if (!myTurn) { if (!g.over && mine) showToast(pending ? 'Sending your move' : 'Not your move yet'); return; }
    if (sel !== null && targets.includes(i)) {
      const ms = legal.filter(m => m.from === sel && m.to === i);
      if (ms.length > 1) { setPromo({ from: sel, to: i }); return; }
      commit(ms[0]); return;
    }
    const p = pos.board[i];
    setSel(p && p[0] === mine && sel !== i ? i : null);
  };
  const checkSq = C.inCheck(pos) ? pos.board.indexOf(`${pos.turn}K`) : null;
  const pairs: string[] = [];
  for (let k = 0; k < sans.length; k += 2) pairs.push(`${k / 2 + 1}. ${sans[k]}${sans[k + 1] ? ` ${sans[k + 1]}` : ''}`);
  const status = g.over
    ? (g.over.winner === null ? g.over.how : `${g.over.winner === ME ? 'You' : nameIn(room, g.over.winner)} won · ${g.over.how}`)
    : myTurn ? 'Your move' : pending ? 'Sending' : !g.guestId && pos.turn === 'b' ? 'Waiting for someone to take black' : `${pos.turn === 'w' ? white : black} to move`;

  return (
    <main className="screen on-desk ax-no-tabs no-tabs ax-game">
      <Head title={`Chess · ${white} vs ${black}`} fallback={back} />
      <div className="ax-player">
        <Avatar name={top.n} size={36} id={top.s === 'w' ? g.hostId : g.guestId} />
        <span className="ax-player-text"><span className="t-body ax-600">{top.n}</span><span className="t-caption c-2">{top.s === 'w' ? 'White' : 'Black'}</span></span>
        {!g.over && pos.turn === top.s && <span className="ax-clock is-on">To move</span>}
      </div>
      <div className="ax-board-wrap">
        <ChessBoard board={pos.board} className="is-live" flip={mine === 'b'} selected={sel} targets={targets} last={last} check={checkSq} onSquare={tap} name="ax-chess" />
        {promo && (
          <div className="ax-promo" role="dialog" aria-label="Promote to">
            {(['Q', 'R', 'B', 'N'] as C.Kind[]).map(k => (
              <button key={k} type="button" aria-label={{ Q: 'Queen', R: 'Rook', B: 'Bishop', N: 'Knight' }[k as 'Q']}
                      onClick={() => { const m = legal.find(x => x.from === promo.from && x.to === promo.to && x.promo === k); setPromo(null); if (m) commit(m); }}>
                <img src={`/figma/apps/piece-${mine ?? 'w'}${k}.svg`} alt="" />
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="ax-player">
        <Avatar name={bottom.n} size={36} id={bottom.s === 'w' ? g.hostId : (g.guestId ?? (seat === 'open' ? ME : null))} />
        <span className="ax-player-text"><span className="t-body ax-600">{mine ? 'You' : bottom.n}</span><span className="t-caption c-2">{bottom.s === 'w' ? 'White' : 'Black'}</span></span>
        {!g.over && pos.turn === bottom.s && <span className="ax-clock is-on">To move</span>}
      </div>
      <p className={`ax-net-status${myTurn ? ' is-you' : ''}`} role="status">{status}</p>
      {pairs.length > 0 && <div className="ax-moves" aria-label="Moves">{pairs.slice(-3).map(p => <span key={p} className="ax-move">{p}</span>)}</div>}
      <div className="ax-actions">
        <BackLink href={back} className="ax-action"><Icon name="apps/i-chat" size={24} />Chat</BackLink>
        {!g.over && mine && seat !== 'open' && <button type="button" className="ax-action" onClick={resign}><Icon name="apps/i-flag" size={24} />{g.guestId ? 'Resign' : 'Call off'}</button>}
      </div>
      {g.over && mine && <div className="ax-net-show"><ShowOff pic={{ game: 'chess', board: pos.board, last: last ?? undefined, flip: mine === 'b', title: g.over.winner === ME ? g.over.how : g.over.winner === null ? 'Nobody blinked' : 'I want a rematch', line: g.over.winner === null ? `Me and ${top.n}, a draw` : g.over.winner === ME ? `I beat ${top.n}` : `${top.n} beat me` }} /></div>}
      {g.over && <div className="ax-net-over"><Rematch g={g} roomId={roomId} /><ReplayLink g={g} roomId={roomId} /></div>}
      {toast}
    </main>
  );
}

const PICKS: { id: ChancePick; label: string }[] = [{ id: 'rock', label: 'Rock' }, { id: 'paper', label: 'Paper' }, { id: 'scissors', label: 'Scissors' }];

function ChanceNet({ g, room, roomId, pending, back }: P) {
  const [toast, showToast] = useToast();
  const [pick, setPick] = useState<ChancePick | null>(null);
  useSaveResult(g, room);
  const seat = seatOf(g);
  const host = g.hostId === ME ? 'You' : nameIn(room, g.hostId);
  const guest = g.guestId === ME ? 'You' : g.guestId ? nameIn(room, g.guestId) : 'Free seat';
  const s = chanceScore(g);
  const rounds = g.rounds ?? [{}];
  const cur = rounds[rounds.length - 1] ?? {};
  const prev = g.over ? cur : rounds.length > 1 ? rounds[rounds.length - 2] : null;
  const myPick = seat === 'host' ? (cur.h || cur.hs) : seat === 'guest' ? (cur.g || cur.gs) : undefined;
  const [busy, setBusy] = useState(false);
  const canPick = !g.over && !pending && !busy && seat !== null && !myPick;
  const lock = async () => {
    if (!pick || !canPick) return;
    setBusy(true);
    try {
      const next = await chancePick(g, pick);
      setPick(null);
      const text = next.over ? `Chance · ${next.over.how}` : 'Chance · pick made';
      await send(roomId, next, text);
    } catch (err) { showToast(errText(err)); }
    finally { setBusy(false); }
  };
  const name = (side: 'h' | 'g') => (side === 'h' ? host : guest);
  const w = prev ? roundWinner(prev) : null;
  const status = g.over
    ? `${g.over.winner === ME ? 'You' : nameIn(room, g.over.winner)} won ${g.over.how}`
    : myPick ? `Locked in. Waiting for ${seat === 'host' ? guest : host}` : seat === null ? 'You are watching' : 'Make your pick';

  return (
    <main className="screen on-desk ax-no-tabs no-tabs ax-chance">
      <Head title="Chance · best of 3" fallback={back} />
      <div className="ax-versus">
        <Avatar name={host} size={48} id={g.hostId} />
        <span className="ax-versus-side"><span className="t-body ax-600">{host}</span><span className="ax-score">{s.h}</span></span>
        <span className="ax-14 c-3">vs</span>
        <span className="ax-versus-side is-right"><span className="t-body ax-600">{guest}</span><span className="ax-score">{s.g}</span></span>
        <Avatar name={guest} size={48} id={g.guestId} />
      </div>
      {prev && prev.h && prev.g && (
        <div className="ax-reveal is-small" aria-live="polite">
          <div className={`ax-picked${w === 'h' ? ' is-win' : ''}`}><span className="ax-hand-icon"><Icon name={`apps/i-${prev.h}`} size={48} /></span><span className="t-caption ax-600">{name('h')}</span></div>
          <span className="ax-beats">{w === 'even' ? 'even' : 'beats'}</span>
          <div className={`ax-picked${w === 'g' ? ' is-win' : ''}`}><span className="ax-hand-icon"><Icon name={`apps/i-${prev.g}`} size={48} className="ax-mirror" /></span><span className="t-caption ax-600">{name('g')}</span></div>
        </div>
      )}
      {!g.over && <p className="ax-how">Round {rounds.length}</p>}
      <h1 className="ax-moment-title is-24">{status}</h1>
      {canPick && (
        <>
          <div className="ax-picks" role="radiogroup" aria-label="Your pick">
            {PICKS.map(p => (
              <button key={p.id} type="button" role="radio" aria-checked={pick === p.id} className={`ax-pick${pick === p.id ? ' is-on' : ''}`} onClick={() => setPick(p.id)}>
                <Icon name={`apps/i-${p.id}`} size={52} />
                <span className="t-body ax-600">{p.label}</span>
              </button>
            ))}
          </div>
          <button type="button" className="ax-btn" disabled={!pick} onClick={lock}><img src="/figma/apps/i-lock.svg" alt="" width={22} height={22} className="ax-on-ink" />Lock it in</button>
        </>
      )}
      <span className="spacer" />
      <div className="ax-moment-btns">
        {g.over && <Rematch g={g} roomId={roomId} />}
        <BackLink href={back} className="ax-btn ax-btn-soft"><Icon name="apps/i-chat" size={22} />Back to chat</BackLink>
      </div>
      {toast}
    </main>
  );
}

/* ── Scrabble and Mylo Cards between two people ────────────────────────────
   The table travels in the game message with seats h (host) and g (guest);
   each screen turns it round so "you" is always the person holding it. A
   free guest seat is taken by whoever plays first in it. */
function useTable<T>(g: GamePlay, room: Room, roomId: string) {
  const router = useRouter();
  const [toast, showToast] = useToast();
  const seat = seatOf(g);
  const me: 'h' | 'g' = seat === 'host' || seat === null ? 'h' : 'g';
  const watching = seat === null;
  const vs = seat === 'host' ? (g.guestId ? nameIn(room, g.guestId) : 'Free seat') : nameIn(room, g.hostId);
  const local = useMemo(() => fromSeats<T>((g.state ?? {}) as Record<string, unknown>, me), [g.state, me]);
  const latestRef = useRef(local);
  useEffect(() => { latestRef.current = local; }, [local]);
  const other = seat === 'host' ? g.guestId : g.hostId;
  const push = (next: T, text: string, over?: GamePlay['over']) => {
    latestRef.current = next;
    const play: GamePlay = { ...g, guestId: seat === 'open' ? ME : g.guestId, state: toSeats(next as Record<string, unknown>, me), ...(over ? { over } : {}) };
    send(roomId, play, text).catch(err => showToast(errText(err)));
  };
  const rematch = (seat === 'host' || seat === 'guest')
    ? () => { start(roomId, g.game as NetGame, other).then(n => router.replace(gameHref(roomId, n))).catch(err => showToast(errText(err))); }
    : undefined;
  return { local, latestRef, push, vs, watching, rematch, toast, other };
}

function ScrabbleNet({ g, room, roomId, back }: P) {
  const t = useTable<ScrabbleSave>(g, room, roomId);
  useSaveResult(g, room);
  const setSave = (s: ScrabbleSave) => {
    const prev = t.latestRef.current;
    if (s.over) {
      const winner = s.scores.you === s.scores.mylo ? null : s.scores.you > s.scores.mylo ? ME : t.other;
      t.push(s, `Scrabble · ${s.scores.you} to ${s.scores.mylo}`, { winner, how: `${Math.max(s.scores.you, s.scores.mylo)} to ${Math.min(s.scores.you, s.scores.mylo)}` });
    } else {
      const played = s.last && s.last !== prev.last && s.last.who === 'you' ? `${s.last.word} for ${s.last.score}` : s.passes > prev.passes ? 'passed' : 'played';
      t.push(s, `Scrabble · ${played}`);
    }
  };
  return <>
    <ScrabblePlay key={g.gameId} save={t.local} setSave={setSave} net={{ vs: t.vs, watching: t.watching, back, onRematch: t.rematch }} />
    {g.over && <div className="ax-replay-float"><ReplayLink g={g} roomId={roomId} /></div>}
    {t.toast}
  </>;
}

function RushNet({ g, room, roomId, back }: P) {
  const t = useTable<RushSave>(g, room, roomId);
  useSaveResult(g, room);
  const setSave = (u: RushSave | ((p: RushSave) => RushSave)) => {
    const s = typeof u === 'function' ? u(t.latestRef.current) : u;
    if (s === t.latestRef.current) return;
    const done = s.wins.you >= 2 || s.wins.mylo >= 2;
    const text = s.winner ? `Mylo Cards · round ${s.round} done` : `Mylo Cards · round ${s.round}`;
    t.push(s, text, done ? { winner: s.wins.you >= 2 ? ME : t.other, how: `${Math.max(s.wins.you, s.wins.mylo)} rounds to ${Math.min(s.wins.you, s.wins.mylo)}` } : undefined);
  };
  return <>
    <RushPlay key={`${g.gameId}-${t.local.round}`} save={t.local} setSave={setSave} net={{ vs: t.vs, watching: t.watching, back, onRematch: t.rematch }} />
    {g.over && <div className="ax-replay-float"><ReplayLink g={g} roomId={roomId} /></div>}
    {t.toast}
  </>;
}

/* If the table takes long to arrive, say so and offer a way out or a retry. */
function SlowLoad({ back }: { back: string }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => { const t = setTimeout(() => setSlow(true), 7000); return () => clearTimeout(t); }, []);
  if (!slow) return null;
  return (
    <div className="ax-net-slow">
      <p className="ax-14 c-2 ax-center">Still loading the game.</p>
      <button type="button" className="ax-btn" onClick={() => location.reload()}>Try again</button>
      <BackLink href={back} className="ax-btn ax-btn-soft">Back to chat</BackLink>
    </div>
  );
}

/* ── Watching a finished match again ────────────────────────────────────────
   Every move of a game is a message in the room, so the whole match can be
   played back, move by move, as often as anyone likes. */
function ReplayLink({ g, roomId }: { g: GamePlay; roomId: string }) {
  if (g.game === 'chance' || partyOf(g)) return null;
  return <Link href={`${gameHref(roomId, g)}&replay=1`} className="ax-btn ax-btn-soft"><Icon name="apps/i-repeat" size={22} />Watch the match</Link>;
}

function Replay({ g, room, back, roomId, steps }: P & { steps: GamePlay[] }) {
  const chess = g.game === 'chess';
  const line = useMemo(() => (g.line ?? []) as Line, [g.line]);
  // Chess steps through its moves; Scrabble and Mylo Cards through each table sent.
  const count = chess ? line.length + 1 : Math.max(1, steps.length);
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(true);
  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => { if (i >= count - 1) setPlaying(false); else setI(i + 1); }, chess ? 900 : 1600);
    return () => clearTimeout(t);
  }, [playing, i, count, chess]);
  const host = nameIn(room, g.hostId), guest = nameIn(room, g.guestId);
  const result = g.over ? (g.over.winner === null ? g.over.how : `${g.over.winner === ME ? 'You' : nameIn(room, g.over.winner)} won · ${g.over.how}`) : 'Not finished yet';

  let view: React.ReactNode = null;
  if (chess) {
    const { pos, last } = replay(line.slice(0, i) as Line);
    view = <div className="ax-board-wrap"><ChessBoard board={pos.board} last={last} name="ax-chess-replay" label={`Move ${i} of ${line.length}`} /></div>;
  } else if (partyOf(g) || g.game === 'chance') {
    view = <p className="ax-14 c-2 ax-center" style={{ marginTop: 40 }}>Replays are for Chess, Scrabble and Mylo Cards.</p>;
  } else {
    const snap = steps[Math.min(i, steps.length - 1)] ?? g;
    const st = fromSeats<Record<string, unknown>>((snap.state ?? {}) as Record<string, unknown>, 'h');
    const noop = () => {};
    view = g.game === 'scrabble'
      ? <ScrabblePlay key={`r-${i}`} save={st as unknown as ScrabbleSave} setSave={noop} net={{ vs: guest, watching: true, back }} />
      : <RushPlay key={`r-${i}`} save={st as unknown as RushSave} setSave={noop} net={{ vs: guest, watching: true, back }} />;
  }

  return (
    <main className={`screen on-desk ax-no-tabs no-tabs ax-game ax-replay${chess ? '' : ' is-embed'}`}>
      {chess && <Head title={`Replay · ${host} vs ${guest}`} fallback={back} />}
      {chess && (
        <div className="ax-player">
          <Avatar name={host} size={32} id={g.hostId} /><span className="ax-player-text"><span className="t-body ax-600">{host}</span><span className="t-caption c-2">White</span></span>
          <span className="ax-replay-vs">vs</span>
          <Avatar name={guest} size={32} id={g.guestId} /><span className="ax-player-text"><span className="t-body ax-600">{guest}</span><span className="t-caption c-2">Black</span></span>
        </div>
      )}
      {view}
      <div className="ax-replay-bar" role="group" aria-label="Replay controls">
        <span className="ax-replay-tag"><Icon name="apps/i-repeat" size={18} />Replay · {result}</span>
        <input type="range" min={0} max={count - 1} value={i} aria-label="Move" onChange={e => { setPlaying(false); setI(Number(e.target.value)); }} />
        <div className="ax-replay-btns">
          <button type="button" aria-label="Back one" onClick={() => { setPlaying(false); setI(Math.max(0, i - 1)); }} disabled={i === 0}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
          </button>
          <button type="button" className="is-main" aria-label={playing ? 'Pause' : 'Play'} onClick={() => { if (!playing && i >= count - 1) setI(0); setPlaying(p => !p); }}>
            {playing
              ? <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1.2" /><rect x="14" y="5" width="4" height="14" rx="1.2" /></svg>
              : <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5z" /></svg>}
          </button>
          <button type="button" aria-label="Forward one" onClick={() => { setPlaying(false); setI(Math.min(count - 1, i + 1)); }} disabled={i >= count - 1}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18l6-6-6-6" /></svg>
          </button>
        </div>
        <span className="ax-replay-count">{chess ? `Move ${i} of ${line.length}` : `Turn ${i + 1} of ${count}`}</span>
        <BackLink href={back} className="ax-btn ax-btn-soft">Back to chat</BackLink>
      </div>
    </main>
  );
}
