'use client';

import '@/styles/home3d.css';
import '@/styles/signin.css';
import '@/styles/world.css';
import '@/styles/apps.css';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import GoogleButton from '@/components/signin/GoogleButton';
import { Face } from '@/components/home3d/PlayFace';
import { GAMES, Hop, useInApp } from '@/components/home3d/PlaySetup';
import { L, sound } from '@/components/home3d/kit';
import { useSharedLook } from '@/components/home3d/useLook3d';
import { useSession } from '@/lib/account/session';
import { useHydrated } from '@/lib/core/local';
import { fromSeats, toSeats } from '@/lib/games/net';
import { atLink, dealRush, rushOver, rushPass, rushWithout, stillIn, type Party } from '@/lib/games/party';
import { hostOf, openHide, type Here } from '@/lib/games/hide-wire';
import { gameOfToken, keep, keyName, rpc, takeKey, useTable, type Seat } from '@/lib/games/table';
import { firstName, type GamePlay, type Room } from '@/lib/rooms';
import { setGuestFace } from '@/lib/rooms/remote';
import { ScrabblePlay, fresh, type Save } from './ScrabbleGame';
import PartyScreen from './PartyGames';
import type { Skin } from './hide/engine';

const HideSeek = dynamic(() => import('./hide/HideSeek'), { ssr: false, loading: () => <main className="screen" aria-busy="true" /> });
const SKIN: Skin[] = ['white', 'pink', 'blue', 'violet', 'sunny', 'mint', 'coral'];
const skinOf = (id: string) => SKIN[Number(id.slice(1)) % SKIN.length] ?? 'white';
const NAME = 'mylo.play.name.v1';

/* Mylo Cards, Scrabble or hide and seek with whoever has the link. One round
   is free; the next asks each person to continue with Google, and they come
   straight back to their seat. */
export default function LinkTable({ token }: { token: string }) {
  const router = useRouter(), ready = useHydrated(), { user, profile, name: full, loading } = useSession(), look = useSharedLook(), inApp = useInApp();
  const game = gameOfToken(token) as 'rush' | 'scrabble' | 'hide', about = GAMES.find(g => g.id === game)!, mine = firstName((profile?.display_name || full || '').trim()).slice(0, 18), mylo = L(look);
  const [key, setKey] = useState(''), [asked, setAsked] = useState(false), [typed, setTyped] = useState<string | null>(null), [note, setNote] = useState(''), [busy, setBusy] = useState(false), [copied, setCopied] = useState(false), [into, setInto] = useState(false), [once, setOnce] = useState(false);
  useEffect(() => { if (!ready) return; setKey(takeKey(token)); setOnce(keep.get(`mylo.play.once.${token}`) === '1'); setAsked(true); }, [ready, token]);
  const { t, bad, pull, put } = useTable(token, key, asked), name = typed ?? (mine || (ready ? keep.get(NAME) : ''));
  const meId = t?.me ?? null, seats = useMemo(() => t?.seats ?? [], [t?.seats]), mySeat = seats.find(s => s.id === meId), inside = seats.filter(s => s.in), host = meId === 's0';
  useEffect(() => { sound.warm(); return () => sound.hush(); }, []);
  seats.forEach(s => setGuestFace(s.id, s.look));

  /* Signed in, and my seat does not know it yet. */
  const signing = useRef(false);
  useEffect(() => { if (!user || !mySeat || mySeat.signed || signing.current || loading) return; signing.current = true; void rpc('table_sign', { p_token: token, p_key: key, p_name: mine || null, p_look: mylo }).then(() => pull()).finally(() => { signing.current = false; }); }, [user, mySeat, loading, token, key, mine, pull]); // eslint-disable-line react-hooks/exhaustive-deps

  const url = ready ? `${window.location.origin}/play/${token}` : '', wrong = note || bad;
  const share = async () => { const text = `${name || 'I'} saved you a seat. ${about.name}, no account needed`; if (navigator.share) { try { await navigator.share({ text, url }); } catch { /* closed */ } return; } try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 2200); } catch { setNote('Hold the link to copy it'); } };
  const knock = async () => {
    setBusy(true); setNote(''); if (name.trim()) keep.set(NAME, name.trim());
    const { data, error } = await rpc<{ key?: string; no?: string }>('table_knock', { p_token: token, p_name: name || 'A friend', p_look: mylo }); setBusy(false);
    if (error) { setNote(error); return; } if (data?.key) { keep.set(keyName(token), data.key); setKey(data.key); return; }
    setNote(data?.no === 'started' ? 'They have already started' : data?.no === 'full' ? 'Every seat is taken' : data?.no === 'busy' ? 'A lot of people are knocking. Try again in a minute' : 'This link is old'); void pull();
  };
  const let_ = async (s: Seat, yes: boolean) => { await rpc('table_let', { p_token: token, p_key: key, p_seat: s.id, p_yes: yes }); void pull(); };
  const leave = useCallback(() => router.push(user ? '/today' : '/play'), [router, user]);
  const sign = loading ? null : inApp ? <Hop path={`/play/${token}`} k={key} /> : <><GoogleButton className="ax-btn" next={`/play/${token}`} onError={setNote}>Continue with Google</GoogleButton><Link className="ltb-mail" href={`/signin?next=${encodeURIComponent(`/play/${token}`)}`}>Use my email instead</Link></>;
  const free = <div className="ltb-free"><b>The first round is on us</b><p>Join Mylo to play the next one. Your seat is kept.</p>{sign}</div>;

  /* ── Mylo Cards ── */
  const cards = game === 'rush' && t?.state ? t.state as unknown as Party : null, state = useRef({ cards, t, put }); useEffect(() => { state.current = { cards, t, put }; });
  if (meId && game === 'rush') atLink({ me: meId, send: (s: Party) => { const now = state.current, dealt = !!now.cards && s.round !== now.cards.round; return now.put(s as unknown as Record<string, unknown>, dealt ? (now.t?.round ?? 1) + 1 : undefined); } });
  useEffect(() => () => atLink(null), []);
  // Somebody put their phone away: after a minute the host's phone passes their turn.
  const v = t?.v; useEffect(() => { if (!host || !cards?.turn || cards.turn === meId) return; const w = setTimeout(() => { const c = state.current.cards; if (c?.turn) void state.current.put(rushPass(c) as unknown as Record<string, unknown>); }, 60_000); return () => clearTimeout(w); }, [v, host]); // eslint-disable-line react-hooks/exhaustive-deps

  const room = useMemo(() => ({ id: token, name: 'Table', members: seats.filter(s => s.id !== meId).map(s => ({ id: s.id, name: s.name, role: 'member', joinedAt: '' })) }) as unknown as Room, [seats, meId, token]);
  const who = (id: string) => seats.find(s => s.id === id)?.name ?? 'Someone', late = (ids: string[]) => ids.filter(id => id !== meId && !seats.find(s => s.id === id)?.signed);
  const waiting = (ids: string[], without: (() => void) | null) => { const gone = late(ids); return gone.length ? <div className="ltb-free"><b>Waiting for {gone.map(who).join(' and ')}</b><p>They are signing in to keep their seat.</p>{without && <button type="button" className="ax-btn ax-btn-soft" onClick={without}>Go on without them</button>}</div> : null; };
  const deal = (ids: string[], again = false) => { const s = dealRush({ party: true, max: t!.max, seats: ids, started: true, round: 0 }); if (again) s.round = 1; void put(s as unknown as Record<string, unknown>, again ? t!.round + 1 : 1); };

  /* ── Scrabble ── */
  const side = host ? 'h' as const : 'g' as const, other = inside.find(s => s.id !== meId);
  const save = useMemo(() => (game === 'scrabble' && t?.state ? fromSeats<Save>(t.state, side) : null), [game, t?.state, side]);

  /* ── Hide and seek: a live line between everyone in ── */
  const [people, setPeople] = useState<Here[]>([]), [line, setLine] = useState<ReturnType<typeof openHide> | null>(null), [at] = useState(() => Date.now());
  const isIn = !!mySeat?.in, live = game === 'hide' && isIn && into, myName = mySeat?.name ?? '';
  useEffect(() => { if (!live || !meId) return; const l = openHide(token, { id: meId, name: myName, skin: skinOf(meId), at: meId === 's0' ? 0 : at }, setPeople, () => {}, 'play'); setLine(l); return () => { l.close(); setLine(null); }; }, [live, token, meId, at, myName]);
  const signedIn = !!user, done = useRef(once); useEffect(() => { done.current = once; });
  const play = useMemo(() => {
    if (!line || !meId) return undefined; const ok = (id: string) => seats.some(s => s.id === id && s.in), list = people.filter(p => ok(p.id) && (!once || p.id === meId || seats.find(s => s.id === p.id)?.signed));
    // After the free round, a new one only reaches people who have signed in.
    const wire = { ...line.wire, on: (f: Parameters<typeof line.wire.on>[0]) => line.wire.on(((k: string, d: never, from: string) => { if (k === 'go' && done.current && !signedIn) return; (f as (k: string, d: never, from: string) => void)(k, d, from); }) as Parameters<typeof line.wire.on>[0]) };
    return { wire, people: list.length ? list : [{ id: meId, name: 'You', skin: skinOf(meId), at }], host: hostOf(people.length ? people : [{ id: meId, name: '', skin: 'white', at }]), name: 'From your link' };
  }, [line, meId, people, seats, once, signedIn, at]);
  const hideEnded = useCallback(() => { keep.set(`mylo.play.once.${token}`, '1'); setOnce(true); }, [token]);

  const shell = (body: React.ReactNode) => <main className="mx is-play no-tabs"><Link href={user ? '/today' : 'https://staymylo.com'} className="plogo">Mylo</Link>{body}</main>;
  const err = wrong && <p className="perr" role="alert">{wrong}</p>;
  if (t === undefined) return shell(<section className="phi" aria-busy="true"><Face look={mylo} face="smile" size={150} /><p>Finding your table</p>{err}</section>);
  if (t === null) return shell(<section className="phi"><Face look={mylo} face="sleepy" size={150} /><h1>This table has closed</h1><p>Links last a day. Start one of your own.</p><Link className="btn" href={`/play?game=${game}`}>Start a new one</Link></section>);

  // Not at the table yet.
  if (!mySeat) {
    const boss = inside[0], shut = (t.round > 0 && game !== 'hide') || inside.length >= t.max;
    return shell(<section className="phi"><div className="pduo">{boss && <Face look={L(boss.look)} face="happy" size={138} />}<Face look={mylo} face={shut ? 'sleepy' : 'smile'} size={138} /></div>
      <h1>{shut ? (inside.length >= t.max ? 'Every seat is taken' : 'They have started') : `${boss?.name ?? 'A friend'} saved you a seat`}</h1><p>{shut ? 'Start one of your own and send it to someone.' : `${about.name}. No account needed for the first round.`}</p>
      {shut ? <Link className="btn" href={`/play?game=${game}`}>Start a new one</Link> : <>{!user && <label className="pn"><span>Your name</span><input value={name} maxLength={18} autoComplete="given-name" placeholder="What do friends call you?" onChange={e => setTyped(e.target.value)} /></label>}<button type="button" className="btn" disabled={busy} onClick={() => void knock()}>{busy ? 'One second' : t.ask ? 'Ask to play' : 'Take a seat'}</button></>}{err}</section>);
  }

  const wrap = (body: React.ReactNode) => <div className="ltb">{body}{wrong && <p className="ltb-bad" role="alert">{wrong}</p>}</div>;
  if (isIn && game === 'rush' && cards) {
    const alive = stillIn(cards), over = rushOver(cards), play_: GamePlay = { game: 'rush', gameId: token, hostId: 's0', guestId: null };
    const signed = inside.filter(s => s.signed).map(s => s.id), gate = user ? null : free;
    return wrap(<PartyScreen g={play_} s={cards} room={room} roomId={token} pending={false} back="/play" link={{ leave,
      between: cards.roundWinner && !over && alive.includes(meId!) ? gate ?? waiting(alive, host ? () => { const gone = late(alive), rest = rushWithout(cards, gone), left = stillIn(rest); if (left.length > 1) void put(dealRush(rest, (cards.round ?? 1) + 1) as unknown as Record<string, unknown>, t.round + 1); else void put({ ...rest, winner: left[0], roundOut: gone[0] } as unknown as Record<string, unknown>); } : null) : null,
      after: <>{gate ?? (host ? signed.length > 1 ? <button type="button" className="ax-btn" onClick={() => deal(signed, true)}>Deal again</button> : waiting(inside.map(s => s.id), null) : <p className="ltb-wait">{who('s0')} can deal again</p>)}<button type="button" className="ax-btn ax-btn-soft" onClick={leave}>Leave the table</button></> }} />);
  }
  if (isIn && game === 'scrabble' && save) return wrap(<ScrabblePlay key={save.id} save={save} setSave={s => void put(toSeats(s as unknown as Record<string, unknown>, side))} net={{ vs: other?.name ?? 'Your friend', back: '/play',
    after: <>{user ? waiting(inside.map(s => s.id), null) ?? <button type="button" className="ax-btn" onClick={() => void put(toSeats(fresh() as unknown as Record<string, unknown>, side), t.round + 1)}>Play again</button> : free}<button type="button" className="ax-btn ax-btn-soft" onClick={leave}>Leave the table</button></> }} />);
  if (live && play) return wrap(<HideSeek room={play} onLeave={() => setInto(false)} link={{ ended: hideEnded, after: user ? null : once ? free : null }} />);

  /* The table before it starts: faces round it, and who is at the door. */
  const door = host ? seats.filter(s => !s.in) : [], left = t.max - inside.length, enough = inside.length > 1;
  return shell(<section className="ptable"><h1>{!isIn ? 'Knock knock' : left ? `${left} ${left === 1 ? 'seat' : 'seats'} left` : 'Everyone is here'}</h1><p>{!isIn ? `${who('s0')} has to let you in` : host ? (left ? 'They show up here as they open your link' : 'Start when you are ready') : game === 'hide' ? 'Go in when you are ready' : `${who('s0')} starts the game`}</p>
    <div className="pring" style={{ ['--n' as string]: t.max }}><img src={about.art} alt="" className={game === 'hide' ? 'is-photo' : ''} />{Array.from({ length: t.max }, (_, i) => { const s = inside[i]; return <span key={s?.id ?? i} style={{ ['--i' as string]: i }} className={s ? 'is-in' : ''}>{s ? <Face look={L(s.look)} face={s.id === meId ? 'happy' : 'smile'} size={62} /> : <i>+</i>}<b>{s ? (s.id === meId ? 'You' : s.name) : 'Empty'}</b></span>; })}</div>
    {door[0] && <div className="pask" role="status"><Face look={L(door[0].look)} face="smile" size={74} /><b>{door[0].name} wants to play</b><p>{door[0].signed ? 'On Mylo' : 'Guest, from your link'}{door.length > 1 ? `. ${door.length - 1} more waiting` : ''}</p><div className="pyes"><button type="button" className="btn o" onClick={() => void let_(door[0], false)}>No</button><button type="button" className="btn" disabled={!left} onClick={() => void let_(door[0], true)}>{left ? 'Let them in' : 'Table is full'}</button></div></div>}
    {isIn && <div className="pgo">
      {host && left > 0 && <><code>{url.replace(/^https?:\/\//, '')}</code><button type="button" className={`btn${enough ? ' o' : ''}`} onClick={() => void share()}>{copied ? 'Copied' : 'Send the link'}</button></>}
      {game === 'hide' ? <button type="button" className="btn" disabled={!enough} onClick={() => setInto(true)}>{enough ? 'Go in' : 'Waiting for someone'}</button>
        : host && enough && <button type="button" className="btn" onClick={() => (game === 'rush' ? deal(inside.map(s => s.id)) : void put(toSeats(fresh() as unknown as Record<string, unknown>, 'h'), 1))}>Start</button>}
    </div>}{err}</section>);
}
