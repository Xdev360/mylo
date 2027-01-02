'use client';

import '@/styles/home3d.css';
import '@/styles/signin.css';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import GoogleButton from '@/components/signin/GoogleButton';
import { supabase } from '@/lib/account/supabase';
import { useSession } from '@/lib/account/session';
import { useHydrated } from '@/lib/core/local';
import { firstName } from '@/lib/rooms';
import { chess, type Step } from './chess';
import { Face } from './PlayFace';
import { L, sound, state } from './kit';
import { useSharedLook } from './useLook3d';
import { gameOfToken, keep, keyName, rpc, takeKey, type LinkGame } from '@/lib/games/table';
import { Hop, Setup, useInApp } from './PlaySetup';
import ShowOff from '@/components/games/ShowOff';

/* Chess for anyone with the link (and from staymylo.com). The first round
   needs no account. The next one does: Continue with Google, straight back to
   this table. supabase/migrations/20270106_play_links.sql keeps the game. */
type Side = { name: string; look: Record<string, unknown>; again: boolean };
type Game = { seat: 'host' | 'guest' | null; host: Side; guest: Side | null; round: number; ended: boolean; line: Step[] };
const NAME = 'mylo.play.name.v1', FREE = 'mylo.play.free.v1';
const { get, set: put } = keep, keyOf = keyName;

/* How a finished board came out for you. Coming back from Google, the last game is still on the table. */
const ended = (done: string) => (!done ? undefined : done === 'A draw' ? null : done.endsWith('You won'));


const LinkTable = dynamic(() => import('@/components/games/LinkTable'), { ssr: false, loading: () => <main className="mx is-play no-tabs" aria-busy="true" /> });
export default function Play({ token }: { token?: string }) {
  return token && gameOfToken(token) !== 'chess' ? <LinkTable token={token} /> : <Chess token={token} />;
}

function Chess({ token }: { token?: string }) {
  const asked4 = useSearchParams().get('game'), [pick, setPick] = useState<'chess' | LinkGame | null>(asked4 === 'chess' || asked4 === 'rush' || asked4 === 'scrabble' || asked4 === 'hide' ? asked4 : null), inApp = useInApp();
  const router = useRouter(), { user, profile, name: full, loading } = useSession(), look = useSharedLook(), ready = useHydrated(), mine = firstName((profile?.display_name || full || '').trim()).slice(0, 18);
  const [typed, setTyped] = useState<string | null>(null), name = typed ?? (mine || (ready ? get(NAME) : '')), [bad, setBad] = useState(''), [busy, setBusy] = useState(false);
  const [solo, setSolo] = useState(0), [won, setWon] = useState<boolean | null | undefined>(undefined), [game, setGame] = useState<Game | null | undefined>(undefined), [key, setKey] = useState(''), [copied, setCopied] = useState(false), [asked, setAsked] = useState(false);
  const me = L(look), box = useRef<HTMLDivElement>(null), ui = useRef<ReturnType<typeof chess> | null>(null), [status, setStatus] = useState(''), [shot, setShot] = useState<{ board: (string | null)[]; last?: readonly number[]; n: number } | null>(null);
  useEffect(() => { sound.warm(); return () => sound.hush(); }, []);

  /* ── By link ── */
  const pull = useCallback(async (k: string) => { if (!token) return; const { data, error } = await rpc<Game>('play_see', { p_token: token, p_key: k || null }); if (error) { setBad(error); return; } setBad(''); setGame(data); }, [token]);
  useEffect(() => { if (!token || !ready) return; const k = takeKey(token); setKey(k); void pull(k); }, [token, ready, pull]); // eslint-disable-line react-hooks/set-state-in-effect
  const seat = game?.seat ?? null;
  useEffect(() => { if (!token || !seat) return; const t = setInterval(() => { if (document.visibilityState === 'visible') void pull(key); }, 1500); const f = () => { if (document.visibilityState === 'visible') void pull(key); }; document.addEventListener('visibilitychange', f); return () => { clearInterval(t); document.removeEventListener('visibilitychange', f); }; }, [token, seat, key, pull]);
  const them = seat === 'host' ? game?.guest : game?.host, white = !!game && (seat === 'host') === (game.round % 2 === 1);
  const live = useRef({ game, key, pull }); useEffect(() => { live.current = { game, key, pull }; });

  const table = token ? (seat && game ? `l${game.round}` : '') : solo ? `s${solo}` : '', theirName = them?.name ?? '';
  useEffect(() => {
    const el = box.current; if (!table || !el) return; setWon(undefined); setAsked(false);
    const g = live.current.game, c = chess(el, { name: token ? theirName || 'Your friend' : 'Mylo', face: () => '', side: !token || white ? 'w' : 'b', live: !!token, line: token ? g?.line : undefined, bare: true }, {
      over: w => { setWon(w); setShot({ ...c.shot(), n: c.line.length }); if (!token) put(FREE, '1'); },
      sent: (m, n, over) => { if (!token) return; const now = live.current, round = now.game?.round ?? 1; const send = async (left: number): Promise<void> => { const { data, error } = await rpc<boolean>('play_move', { p_token: token, p_key: now.key, p_round: round, p_n: n - 1, p_from: m[0], p_to: m[1], p_promo: m[2] ?? null, p_over: !!over }); if (error && left) { setBad('Sending your move again'); await new Promise(r => setTimeout(r, 1500)); return send(left - 1); } if (error) { setBad(error); return; } setBad(''); if (data === false) void now.pull(now.key); }; void send(40); }
    }, () => {});
    ui.current = c; c.status(setStatus); setWon(ended(c.done)); setShot({ ...c.shot(), n: c.line.length }); return () => { c.destroy(); ui.current = null; el.innerHTML = ''; };
  }, [table, theirName, token, white]);
  /* Their move: one at a time, and checked against the rules here too. */
  useEffect(() => {
    const c = ui.current; if (!token || !c || !game?.seat) return; const n = c.line.length;
    if (game.line.length === n + 1) c.take(game.line[n]); else if (game.line.length > n + 1) { c.load(game.line); setWon(ended(c.done)); setShot({ ...c.shot(), n: c.line.length }); }
  }, [game, token]);

  const note4 = () => { if (name.trim()) put(NAME, name.trim()); };
  const invite = async () => { setBusy(true); setBad(''); note4(); const { data, error } = await rpc<{ token: string; key: string }>('play_open', { p_name: name || 'A friend', p_look: me }); setBusy(false); if (!data) { setBad(error || 'That did not work'); return; } put(keyOf(data.token), data.key); router.push(`/play/${data.token}`); };
  const join = async () => { setBusy(true); setBad(''); note4(); const { data, error } = await rpc<{ key: string }>('play_join', { p_token: token, p_name: name || 'A friend', p_look: me }); setBusy(false); if (error) { setBad(error); return; } if (data) { put(keyOf(token!), data.key); setKey(data.key); } void pull(data?.key ?? ''); };
  const again = useCallback(async () => { if (!token) { setSolo(s => s + 1); return; } setAsked(true); const { data, error } = await rpc<string>('play_again', { p_token: token, p_key: key, p_name: mine || null, p_look: state.look }); if (error || data === 'signin' || data === 'gone') { setAsked(false); setBad(error || (data === 'gone' ? 'This table has closed. Start a new game' : 'Sign in first')); } void pull(key); }, [token, key, mine, pull]);
  const url = token && ready ? `${window.location.origin}/play/${token}` : '';
  const share = async () => { const text = `${name || 'I'} saved you a seat. Play me at chess`; if (navigator.share) { try { await navigator.share({ text, url }); } catch { /* closed */ } return; } try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2200); } catch { setBad('Hold the link above to copy it'); } };
  const startSolo = () => { note4(); if (!user && get(FREE)) { setWon(null); setSolo(0); setGate(true); return; } setSolo(1); };
  const [gate, setGate] = useState(false);
  const over = won !== undefined && !!table, next = token ? `/play/${token}` : '/play';

  const who = <label className="pn"><span>Your name</span><input value={name} maxLength={18} autoComplete="given-name" placeholder="What do friends call you?" onChange={e => setTyped(e.target.value)} /></label>;
  const note = bad && <p className="perr" role="alert">{bad}</p>;
  const sign = inApp ? <Hop path={next} k={token ? key : ''} /> : <><GoogleButton className="btn" next={next} onError={setBad}>Continue with Google</GoogleButton><Link className="tx" href={`/signin?next=${encodeURIComponent(next)}`}>Use my email instead</Link></>;
  let body: React.ReactNode;
  if (table) body = (
    <section className="ptab">
      <header className="ph"><span className="av"><Face look={token ? L(them?.look) : L({ colour: 'cloud' })} face={over ? (won ? 'wow' : 'laugh') : 'smile'} size={28} /></span><div><b>{token ? theirName || 'Your friend' : 'Mylo'}</b><em role="status">{token && !them ? 'Not here yet' : status}</em></div><Link href="/play" className="m-rd" aria-label="Leave the table" onClick={() => { setSolo(0); setWon(undefined); }}>×</Link></header>
      <div ref={box} className="pbox" />
      {note}
      {token && !them && <div className="pask"><b>Send them the link</b><p>{white ? 'You can make your first move while you wait.' : 'They join by opening it.'}</p><code>{url.replace(/^https?:\/\//, '')}</code><button type="button" className="btn" onClick={() => void share()}>{copied ? 'Copied' : 'Send the link'}</button></div>}
      {over && <div className="pask" role="status"><Face look={me} face={won ? 'laugh' : 'happy'} size={92} /><b>{won ? 'You won.' : won === null ? 'A draw.' : 'Good game.'}</b>{shot && <ShowOff className="btn o" pic={{ game: 'chess', board: shot.board, last: shot.last, flip: !!token && !white, title: won ? `Checkmate in ${Math.ceil(shot.n / 2)} moves` : won === null ? 'Nobody blinked' : 'I want a rematch', line: won ? `I beat ${token ? theirName || 'a friend' : 'Mylo'}` : won === null ? `Me and ${token ? theirName || 'a friend' : 'Mylo'}, a draw` : `${token ? theirName || 'A friend' : 'Mylo'} beat me` }} />}
        {user ? <>{token && asked ? <p>Waiting for {theirName} to say yes.</p> : <button type="button" className="btn" onClick={() => void again()}>{token && them?.again ? `${theirName} wants another. Play` : 'Play again'}</button>}<Link className="tx" href="/today">Open Mylo</Link></>
          : loading ? null : <><p>{token && them?.again ? `${theirName} wants another round.` : 'The first round is on us.'} Join Mylo to keep playing{token ? ' at this table' : ''}.</p>{sign}</>}</div>}
    </section>);
  else if (gate && !user) body = <section className="phi"><Face look={me} face="happy" size={170} /><h1>You have had your free round</h1><p>Join Mylo and play as many as you like, with him or with your friends.</p>{sign}<button type="button" className="tx" onClick={() => setGate(false)}>Back</button>{note}</section>;
  else if (token && game === undefined) body = <section className="phi" aria-busy="true"><Face look={me} face="smile" size={150} />{note ? <>{note}<button type="button" className="btn" onClick={() => void pull(key)}>Try again</button></> : <p>Setting up the board</p>}</section>;
  else if (token && game && !game.guest) body = <section className="phi"><div className="pduo"><Face look={L(game.host.look)} face="happy" size={138} /><Face look={me} face="smile" size={138} /></div><h1>{game.host.name} saved you a seat</h1><p>One round of chess. No account needed.</p>{!user && who}<button type="button" className="btn" disabled={busy} onClick={() => void join()}>{busy ? 'Sitting down' : 'Play'}</button>{note}</section>;
  else if (!token && !pick) body = <Setup.Pick me={me} onPick={setPick} />;
  else if (!token && pick && pick !== 'chess') body = <Setup.Make game={pick} me={me} name={name} who={!user && who} onBack={() => setPick(null)} before={note4} />;
  else body = <section className="phi"><div className="pduo"><Face look={me} face="happy" size={150} />{token && <Face look={L({ colour: 'mint' })} face="sleep" size={120} />}</div><h1>{token ? (game ? 'This table is full' : 'This game is over') : 'Fancy a round of chess?'}</h1><p>{token ? 'Start one of your own and send it to someone.' : 'Play Mylo, or send a friend the link. They do not need an account.'}</p>{!user && who}<button type="button" className="btn" disabled={busy} onClick={() => void invite()}>{busy ? 'Setting the table' : 'Invite a friend'}</button>{token ? <Link className="btn o" href="/play">Play Mylo</Link> : <button type="button" className="btn o" onClick={startSolo}>Play Mylo</button>}{!token && <button type="button" className="tx" onClick={() => setPick(null)}>Another game</button>}{note}</section>;
  return <main className="mx is-play no-tabs"><Link href={user ? '/today' : 'https://staymylo.com'} className="plogo">Mylo</Link>{body}</main>;
}
