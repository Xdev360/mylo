'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import '@/styles/visit-live.css';
import Mylo from '@/components/mylo/Mylo';
import { WorldPage, useBack } from './ui';
import { DEFAULT_LOOK, useHouse, useLook, type Look } from '@/lib/mylo';
import { supabase } from '@/lib/account/supabase';
import { useSession } from '@/lib/account/session';
import { faceOf } from '@/lib/rooms/remote';
import { Avatar } from '@/components/rooms/ui';
import '@/styles/rooms.css';
import { useRooms } from '@/lib/rooms';
import { insideNow, setVisit, useHouseVisit, useNow, type HouseVisit, type VisitRoom, type VisitState } from '@/lib/social/house-visits';

/* A live house visit: everyone in it is in the same room. Tap the floor and
   your Mylo walks there; tap the sofa, bed or bench to sit; the TV, the
   lamp and the bedroom's style are shared, so when anyone switches the TV
   on, the movie plays for everyone. Say something and it pops up over your
   Mylo for the others. The host can end it; then everyone is told. */

type Spot = { id: string; label: string; box: [number, number, number, number]; kind: 'seat' | 'tv' | 'lamp' | 'lift' | 'water'; at?: [number, number] };
type RoomDef = { art: string; ratio: number; floor: [number, number]; spots: Spot[] };
const ROOMS: Record<VisitRoom, RoomDef> = {
  living: { art: 'living-night', ratio: 393 / 640, floor: [0.7, 0.95], spots: [
    { id: 'sofa1', label: 'Sit', kind: 'seat', box: [0.05, 0.5, 0.31, 0.17], at: [0.22, 0.665] },
    { id: 'sofa2', label: 'Sit', kind: 'seat', box: [0.36, 0.5, 0.32, 0.17], at: [0.5, 0.665] },
    { id: 'tv', label: 'TV', kind: 'tv', box: [0.49, 0.09, 0.4, 0.16] },
    { id: 'lamp', label: 'Lamp', kind: 'lamp', box: [0.84, 0.33, 0.11, 0.33] }
  ] },
  bedroom: { art: 'bedroom', ratio: 353 / 400, floor: [0.74, 0.97], spots: [
    { id: 'bed', label: 'Sit on the bed', kind: 'seat', box: [0.38, 0.5, 0.58, 0.27], at: [0.62, 0.7] },
    { id: 'lamp', label: 'Lamp', kind: 'lamp', box: [0.2, 0.39, 0.13, 0.2] }
  ] },
  gym: { art: 'gym', ratio: 389 / 440, floor: [0.72, 0.97], spots: [
    { id: 'rack', label: 'Lift', kind: 'lift', box: [0.39, 0.37, 0.54, 0.3], at: [0.66, 0.8] },
    { id: 'bench', label: 'Sit on the bench', kind: 'seat', box: [0.1, 0.69, 0.45, 0.13], at: [0.3, 0.78] }
  ] },
  garden: { art: 'garden', ratio: 353 / 380, floor: [0.7, 0.97], spots: [
    { id: 'tree', label: 'Rest under the tree', kind: 'seat', box: [0.04, 0.02, 0.34, 0.66], at: [0.2, 0.76] },
    { id: 'flowers', label: 'Water the flowers', kind: 'water', box: [0.4, 0.66, 0.56, 0.11], at: [0.62, 0.8] },
    { id: 'lamp', label: 'Lamp', kind: 'lamp', box: [0.8, 0.45, 0.11, 0.22] }
  ] }
};
const STYLES = [{ id: 'bedroom', label: 'Classic' }, { id: 'cozy', label: 'Cozy pink' }, { id: 'gamer', label: 'Gamer' }];
const REACTS = ['heart', 'joy', 'party', 'fire', 'clap'];

type Pos = { uid: string; x: number; y: number; flip: boolean; act: '' | 'sit' | 'lift' | 'water'; t: number };
type Line = { k: number; uid: string; text: string };
type Pop = { k: number; uid: string; r: string };

export default function LiveVisit({ id }: { id: string }) {
  return <WorldPage className="w-live"><Body id={id} /></WorldPage>;
}

function Body({ id }: { id: string }) {
  const router = useRouter();
  const back = useBack('/visits');
  const { user } = useSession();
  const uid = user?.id ?? null;
  const [v, setV] = useHouseVisit(id);
  const [look] = useLook();
  const [, setHouse] = useHouse();
  const { rooms: myRooms, privates } = useRooms();
  const names = useMemo(() => {
    const m = new Map<string, string>();
    for (const r of [...privates, ...myRooms]) for (const p of r.members) m.set(p.id, p.name);
    return m;
  }, [myRooms, privates]);
  const nameOf = (u: string) => (u === uid ? 'You' : (names.get(u) ?? 'Friend').split(' ')[0]);

  const def = v ? ROOMS[v.room as VisitRoom] ?? ROOMS.living : ROOMS.living;
  const [me, setMe] = useState<Pos | null>(null);
  const [others, setOthers] = useState<Record<string, Pos>>({});
  const [lines, setLines] = useState<Line[]>([]);
  const [pops, setPops] = useState<Pop[]>([]);
  const [draft, setDraft] = useState('');
  const [walking, setWalking] = useState(0);
  const [news, setNews] = useState<{ k: number; text: string } | null>(null);
  const [link, setLink] = useState<'joining' | 'in' | 'lost'>('joining');
  const [tries, setTries] = useState(0);
  const [corn, setCorn] = useState<{ k: number; from: string; to: string }[]>([]);
  const [film, setFilm] = useState<string | null>(null);
  const now = useNow(1000);
  const vRef = useRef(v);
  useEffect(() => { vRef.current = v; }, [v]);
  const posRef = useRef<Pos | null>(null);
  useEffect(() => { posRef.current = me; }, [me]);
  const nameRef = useRef(nameOf);
  useEffect(() => { nameRef.current = nameOf; });
  const ch = useRef<ReturnType<ReturnType<typeof supabase>['channel']> | null>(null);
  const seq = useRef(0);
  const box = useRef<HTMLDivElement>(null);

  // Arrive: guests mark the visit live; everyone starts on the floor.
  useEffect(() => {
    if (!v || !uid || v.status === 'ended') return;
    if (v.host !== uid && v.status === 'invited') void setVisit(v.id, { status: 'live', started_at: new Date().toISOString() }).catch(() => {});
  }, [v, uid]);

  // The visit's live channel: where everyone is (presence), what they say and send.
  useEffect(() => {
    if (!uid || !v || v.status === 'ended') return;
    const start: Pos = posRef.current ?? { uid, x: v.host === uid ? 0.3 : 0.7, y: def.floor[0] + (def.floor[1] - def.floor[0]) * 0.55, flip: v.host !== uid, act: '', t: Date.now() };
    // You stand in the room from the first moment, connected or not.
    queueMicrotask(() => setMe(m => m ?? start));
    let again = 0;
    const c = supabase().channel(`visit:${v.id}`, { config: { presence: { key: uid }, broadcast: { self: false } } });
    c.on('presence', { event: 'sync' }, () => {
      const st = c.presenceState() as Record<string, Pos[]>;
      const next: Record<string, Pos> = {};
      for (const [k, arr] of Object.entries(st)) if (k !== uid && arr[0]) next[k] = arr[arr.length - 1];
      setOthers(next);
    })
      .on('presence', { event: 'join' }, ({ key, currentPresences }) => { if (key !== uid && !currentPresences.length) tell(`${nameRef.current(key)} came in`); })
      .on('presence', { event: 'leave' }, ({ key, currentPresences }) => { if (key !== uid && !currentPresences.length) tell(`${nameRef.current(key)} stepped out`); })
      .on('broadcast', { event: 'popcorn' }, ({ payload }) => { const p = payload as { from: string; to: string }; toss(p.from, p.to); })
      .on('broadcast', { event: 'say' }, ({ payload }) => { const p = payload as { uid: string; text: string }; pushLine(p.uid, p.text); })
      .on('broadcast', { event: 'react' }, ({ payload }) => { const p = payload as { uid: string; r: string }; pushPop(p.uid, p.r); })
      .on('broadcast', { event: 'room' }, ({ payload }) => { setV(cur => (cur ? { ...cur, state: { ...cur.state, ...(payload as VisitState) } } : cur)); })
      .subscribe(s => {
        if (s === 'SUBSCRIBED') {
          const at = posRef.current ?? start;
          setLink('in'); setMe(m => m ?? at); void c.track(at);
        } else if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT') {
          // Dropped: say so, and walk back in by itself.
          setLink('lost'); clearTimeout(again); again = window.setTimeout(() => setTries(t => t + 1), 2500);
        }
      });
    ch.current = c;
    // Back from another app: tell the others you are still here.
    const back = () => { if (document.visibilityState === 'visible' && posRef.current) void c.track(posRef.current); };
    document.addEventListener('visibilitychange', back);
    return () => { clearTimeout(again); document.removeEventListener('visibilitychange', back); void c.untrack(); void supabase().removeChannel(c); ch.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, v?.id, v?.status === 'ended', tries]);

  // Say on the visit itself that you are inside, for chats and phones outside the room.
  const vid = v?.id, open = !!v && v.status !== 'ended';
  useEffect(() => {
    if (!uid || !vid || !open) return;
    const mark = (inside: boolean) => {
      const cur = vRef.current; if (!cur || cur.status === 'ended') return;
      const here = { ...(cur.state.here ?? {}) };
      if (inside) here[uid] = Date.now(); else delete here[uid];
      void setVisit(vid, { state: { ...cur.state, here } }).catch(() => {});
    };
    mark(true);
    const t = setInterval(() => { if (document.visibilityState === 'visible') mark(true); }, 20_000);
    return () => { clearInterval(t); mark(false); };
  }, [uid, vid, open]);

  function tell(text: string) {
    const k = ++seq.current;
    setNews({ k, text }); navigator.vibrate?.(12);
    setTimeout(() => setNews(x => (x?.k === k ? null : x)), 3200);
  }
  function toss(from: string, to: string) {
    const k = ++seq.current;
    setCorn(c => [...c, { k, from, to }]);
    setTimeout(() => setCorn(c => c.filter(x => x.k !== k)), 1000);
  }
  function pushLine(u: string, text: string) {
    const k = ++seq.current;
    setLines(l => [...l.filter(x => x.uid !== u), { k, uid: u, text }]);
    setTimeout(() => setLines(l => l.filter(x => x.k !== k)), 5500);
  }
  function pushPop(u: string, r: string) {
    const k = ++seq.current;
    setPops(p => [...p, { k, uid: u, r }]);
    setTimeout(() => setPops(p => p.filter(x => x.k !== k)), 1400);
  }

  const moveTo = (x: number, y: number, act: Pos['act'] = '') => {
    if (!me || !uid) return;
    const dist = Math.hypot(x - me.x, (y - me.y) * 1.4);
    const next: Pos = { uid, x, y, act, flip: x < me.x ? true : x > me.x ? false : me.flip, t: Date.now() };
    setMe(next);
    setWalking(Math.round(380 + dist * 1500));
    void ch.current?.track(next);
  };
  const onFloor = (e: React.MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    moveTo(Math.min(0.94, Math.max(0.06, x)), Math.min(def.floor[1], Math.max(def.floor[0], y)));
  };
  const setRoom = (patch: VisitState) => {
    if (!v) return;
    const state = { ...v.state, ...patch };
    setV({ ...v, state });
    void ch.current?.send({ type: 'broadcast', event: 'room', payload: patch });
    void setVisit(v.id, { state }).catch(() => {});
    if (patch.style && v.host === uid) setHouse(h => ({ ...h, bedroom: patch.style === 'bedroom' ? 'classic' : patch.style!, owned: h.owned.includes(patch.style!) ? h.owned : [...h.owned, patch.style!] }));
  };
  /* Everyone gets the same three, two, one, so you all press play together. */
  const movie = (on: boolean) => setRoom(on ? { tv: true, lamp: false, movieAt: new Date(Date.now() + 4000).toISOString() } : { tv: false, lamp: true });
  const throwCorn = () => {
    if (!uid) return;
    const near = Object.keys(others);
    if (!near.length) { tell('Popcorn is for two. Wait for someone to come in'); return; }
    const to = near[Math.floor(Math.random() * near.length)];
    navigator.vibrate?.(8); toss(uid, to);
    void ch.current?.send({ type: 'broadcast', event: 'popcorn', payload: { from: uid, to } });
  };
  const tapSpot = (s: Spot) => {
    navigator.vibrate?.(8);
    if (s.kind === 'tv') { movie(!v?.state.tv); return; }
    if (s.kind === 'lamp') { setRoom({ lamp: v?.state.lamp === false }); return; }
    if (s.at) moveTo(s.at[0], s.at[1], s.kind === 'seat' ? 'sit' : s.kind === 'lift' ? 'lift' : 'water');
  };
  const say = (e: React.FormEvent) => {
    e.preventDefault();
    const t = draft.trim().slice(0, 120); if (!t || !uid) return;
    pushLine(uid, t); setDraft('');
    void ch.current?.send({ type: 'broadcast', event: 'say', payload: { uid, text: t } });
  };
  const react = (r: string) => {
    if (!uid) return;
    pushPop(uid, r); navigator.vibrate?.(8);
    void ch.current?.send({ type: 'broadcast', event: 'react', payload: { uid, r } });
  };
  const end = async () => {
    if (!v || !uid) return;
    if (v.host === uid) await setVisit(v.id, { status: 'ended', ended_at: new Date().toISOString(), ended_by: uid }).catch(() => {});
    else router.push('/chats');
  };

  if (v === undefined || !uid) return <div className="w-live-wait" aria-busy="true" />;
  if (v === null) return <Gone title="This visit isn't there" sub="It may have been for someone else, or it was removed." />;
  if (v.status === 'ended') return <Ended v={v} uid={uid} nameOf={nameOf} />;

  const host = v.host === uid;
  const art = v.room === 'bedroom' && v.state.style ? v.state.style : def.art;
  const everyone = [v.host, ...v.guests];
  // Anyone whose phone says they are inside stands in the room, even before their first step reaches us.
  const said = insideNow(v, now).filter(u => u !== uid && !others[u]);
  const extra: Pos[] = said.map((u, i) => ({ uid: u, x: (u === v.host ? 0.3 : 0.7) + i * 0.08, y: def.floor[0] + (def.floor[1] - def.floor[0]) * 0.5, flip: u !== v.host, act: '', t: 0 }));
  const people = [...(me ? [me] : []), ...Object.values(others), ...extra].sort((a, b) => a.y - b.y);
  const inHere = new Set(people.map(p => p.uid));
  const waiting = people.every(p => p.uid === uid);
  const place = v.room === 'living' ? 'living room' : v.room;
  const clock = v.state.tv && v.state.movieAt && now ? (now - Date.parse(v.state.movieAt)) / 1000 : 0;
  const count = clock < 0 ? Math.ceil(-clock) : 0;
  const played = Math.max(0, Math.floor(clock));
  const lookOf = (u: string): Look => (u === uid ? look : { ...DEFAULT_LOOK, ...((faceOf(u).look ?? {}) as Partial<Look>) });
  const dark = v.state.lamp === false || v.state.tv;

  return (
    <>
      <header className="w-live-top">
        <button type="button" className="back-btn" aria-label="Back" onClick={back}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
        </button>
        <span className="w-live-title">
          <span className="w-live-name">{v.activity}</span>
          <span className="w-live-sub"><span className={`w-live-dot${link !== 'in' ? ' is-wait' : ''}`} />{link === 'joining' ? 'Walking in\u2026' : link === 'lost' ? 'Lost the line. Getting you back in\u2026' : `You are inside ${host ? 'your' : `${nameOf(v.host)}\u2019s`} ${place}`}</span>
        </span>
        <button type="button" className="w-live-end" onClick={() => void end()}>{host ? 'End' : 'Leave'}</button>
      </header>

      {/* Everyone who was asked: lit when they are in the room, faded until they come. */}
      <ul className="w-live-who" aria-label="Who is here">
        {everyone.map(u => {
          const inside = inHere.has(u);
          return (
            <li key={u} className={inside ? 'is-in' : ''}>
              <span className="w-live-who-face"><Avatar name={u === uid ? 'You' : names.get(u) ?? 'Friend'} size={40} id={u === uid ? undefined : u} me={u === uid} /></span>
              <span>{nameOf(u)}</span><small>{inside ? 'In the room' : 'Not in yet'}</small>
            </li>
          );
        })}
      </ul>

      <div ref={box} className={`w-live-room${dark ? ' is-dark' : ''}${v.state.tv ? ' is-movie' : ''}`} style={{ aspectRatio: String(def.ratio), width: `min(100%, ${(52 * def.ratio).toFixed(2)}dvh)` }}>
        <img className="w-live-art" src={`/figma/world/room/${art}.svg`} alt={`${host ? 'Your' : `${nameOf(v.host)}'s`} ${v.room === 'living' ? 'living room' : v.room}`} />
        {v.room === 'living' && <span className="w-live-screen" style={box4(ROOMS.living.spots[2].box)} aria-hidden />}
        <span className="w-live-shade" aria-hidden />
        {v.room === 'living' && v.state.tv && !count && <span className="w-live-film" style={box4(ROOMS.living.spots[2].box)}><b>{v.state.film || 'Now playing'}</b><small>{Math.floor(played / 60)}:{String(played % 60).padStart(2, '0')}</small></span>}
        {count > 0 && <span key={count} className="w-live-count" aria-live="assertive">{Math.min(3, count)}</span>}
        {news && <span key={news.k} className="w-live-news" role="status">{news.text}</span>}
        {corn.map(c => {
          const a = people.find(p => p.uid === c.from), b = people.find(p => p.uid === c.to);
          return a && b ? <span key={c.k} className="w-live-corn" aria-hidden style={{ '--ax': `${a.x * 100}%`, '--ay': `${a.y * 100 - 14}%`, '--bx': `${b.x * 100}%`, '--by': `${b.y * 100 - 14}%` } as React.CSSProperties}><i /><i /><i /></span> : null;
        })}
        <div className="w-live-floor" style={{ top: `${def.floor[0] * 100 - 4}%`, bottom: 0 }} onClick={onFloor} role="button" tabIndex={-1} aria-label="Walk here" />
        {def.spots.map(s => (
          <button key={s.id} type="button" className={`w-live-spot is-${s.kind}${(s.kind === 'tv' && v.state.tv) || (s.kind === 'lamp' && v.state.lamp === false) ? ' is-on' : ''}`}
                  style={box4(s.box)} aria-label={s.kind === 'tv' ? (v.state.tv ? 'Stop the movie' : 'Play a movie') : s.kind === 'lamp' ? (v.state.lamp === false ? 'Lights on' : 'Lights off') : s.label}
                  onClick={() => tapSpot(s)}>
            <span className="w-live-spot-tag">{s.kind === 'tv' ? (v.state.tv ? 'Stop movie' : 'Play movie') : s.kind === 'lamp' ? (v.state.lamp === false ? 'Lights on' : 'Lights off') : s.label}</span>
          </button>
        ))}
        {people.map(p => {
          const depth = 0.82 + ((p.y - def.floor[0]) / Math.max(0.01, def.floor[1] - def.floor[0])) * 0.22;
          const mine = p.uid === uid;
          const line = lines.find(l => l.uid === p.uid);
          return (
            <span key={p.uid} className={`w-live-mylo is-${p.act || 'stand'}${mine && walking ? ' is-walking' : ''}`}
                  style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%`, '--d': `${mine ? walking : 700}ms`, '--s': depth, zIndex: Math.round(p.y * 100) } as React.CSSProperties}
                  onTransitionEnd={e => { if (mine && e.propertyName === 'left') setWalking(0); }}>
              <span className="w-live-body"><Mylo look={lookOf(p.uid)} flip={p.flip} /></span>
              <span className="w-live-tag">{nameOf(p.uid)}</span>
              {line && <span key={line.k} className="w-live-say">{line.text}</span>}
              {pops.filter(x => x.uid === p.uid).map(x => <img key={x.k} className="w-live-pop" src={`/figma/rooms/rx-${x.r}.png`} alt="" />)}
            </span>
          );
        })}
      </div>

      {v.room === 'bedroom' && (
        <div className="w-live-styles" role="radiogroup" aria-label="Bedroom style">
          {STYLES.map(s => (
            <button key={s.id} type="button" role="radio" aria-checked={(v.state.style ?? 'bedroom') === s.id} className={(v.state.style ?? 'bedroom') === s.id ? 'is-on' : ''} onClick={() => setRoom({ style: s.id })}>
              <img src={`/figma/world/room/${s.id}.svg`} alt="" />{s.label}
            </button>
          ))}
        </div>
      )}

      {v.room === 'living' && (
        <div className="w-live-movie">
          {film === null
            ? <button type="button" className="w-live-title-btn" onClick={() => setFilm(v.state.film ?? '')}><small>Watching</small><b>{v.state.film || 'Add what you are watching'}</b></button>
            : <form onSubmit={e => { e.preventDefault(); (document.activeElement as HTMLElement | null)?.blur(); }}><input autoFocus value={film} maxLength={40} onChange={e => setFilm(e.target.value)} onBlur={() => { setRoom({ film: film.trim().slice(0, 40) }); setFilm(null); }} placeholder="Name of the movie" aria-label="What are you watching" enterKeyHint="done" /></form>}
          <button type="button" className="w-live-corn-btn" onClick={throwCorn} aria-label="Throw popcorn"><svg width="24" height="24" viewBox="0 0 24 24" aria-hidden><circle cx="8" cy="7.5" r="3" fill="#F2D48A" /><circle cx="16" cy="7.5" r="3" fill="#F2D48A" /><circle cx="12" cy="5.8" r="3.4" fill="#FFE9B0" /><path d="M5 10h14l-1.6 11H6.6z" fill="#E5383B" /><path d="M9.4 10h1.6l.3 11H9.900zM13 10h1.6l-.500 11H12.700z" fill="#fff" /></svg></button>
          <button type="button" className={`w-live-play${v.state.tv ? ' is-on' : ''}`} onClick={() => movie(!v.state.tv)}>{v.state.tv ? 'Stop' : 'Start together'}</button>
        </div>
      )}
      <p className="w-live-hint">{v.room === 'living' && !waiting && !v.state.tv ? 'Open the movie on your own screens, then Start together and play on one.' : <>Tap the floor to walk. Tap the {v.room === 'living' ? 'sofa, TV or lamp' : v.room === 'bedroom' ? 'bed or lamp' : v.room === 'gym' ? 'rack or bench' : 'tree, flowers or lamp'}.</>}</p>
      <div className="w-live-reacts">
        {REACTS.map(r => <button key={r} type="button" aria-label={r} onClick={() => react(r)}><img src={`/figma/rooms/rx-${r}.png`} alt="" /></button>)}
      </div>
      <form className="w-live-say-box" onSubmit={say}>
        <input value={draft} onChange={e => setDraft(e.target.value)} placeholder="Say something" aria-label="Say something" maxLength={120} enterKeyHint="send" />
        <button type="submit" aria-label="Send" disabled={!draft.trim()}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
        </button>
      </form>
    </>
  );
}

const box4 = (b: [number, number, number, number]): React.CSSProperties => ({ left: `${b[0] * 100}%`, top: `${b[1] * 100}%`, width: `${b[2] * 100}%`, height: `${b[3] * 100}%` });

function Ended({ v, uid, nameOf }: { v: HouseVisit; uid: string; nameOf: (u: string) => string }) {
  const by = v.ended_by ?? v.host;
  const never = !v.started_at;
  const mins = v.started_at && v.ended_at ? Math.max(1, Math.round((Date.parse(v.ended_at) - Date.parse(v.started_at)) / 60000)) : 0;
  const title = never ? `${v.activity} is cancelled` : `${v.activity} has ended`;
  const sub = by === uid ? (never ? 'You cancelled it.' : `You ended it after ${mins} min.`) : `${nameOf(by)} ${never ? 'cancelled it' : `ended it after ${mins} min`}.`;
  return <Gone title={title} sub={sub} again={v.host === uid} />;
}

function Gone({ title, sub, again = false }: { title: string; sub: string; again?: boolean }) {
  return (
    <div className="w-live-gone">
      <span className="w-live-gone-art" aria-hidden><img src="/figma/world/room/door.svg" alt="" /></span>
      <h1 className="w-title-l w-center">{title}</h1>
      <p className="t-body c-2 w-center">{sub}</p>
      {again && <Link href="/visits/invite" className="btn-primary w-wide">Invite again</Link>}
      <Link href="/chats" className="w-grey-btn w-wide">Back to chats</Link>
    </div>
  );
}

/* Your own room when nobody is over: the same tap-to-walk, sit, TV and
   lamp, just for you. */
export function SoloStage({ room, art, look, label }: { room: VisitRoom; art?: string; look: Look; label: string }) {
  const def = ROOMS[room];
  const [me, setMe] = useState<Pos>({ uid: 'me', x: 0.42, y: def.floor[0] + (def.floor[1] - def.floor[0]) * 0.5, flip: false, act: '', t: 0 });
  const [walking, setWalking] = useState(0);
  const [state, setState] = useState<VisitState>({});
  const moveTo = (x: number, y: number, act: Pos['act'] = '') => {
    const dist = Math.hypot(x - me.x, (y - me.y) * 1.4);
    setMe({ ...me, x, y, act, flip: x < me.x ? true : x > me.x ? false : me.flip });
    setWalking(Math.round(380 + dist * 1500));
  };
  const tap = (s: Spot) => {
    navigator.vibrate?.(8);
    if (s.kind === 'tv') { setState(st => ({ ...st, tv: !st.tv, ...(st.tv ? {} : { lamp: false }) })); return; }
    if (s.kind === 'lamp') { setState(st => ({ ...st, lamp: st.lamp === false })); return; }
    if (s.at) moveTo(s.at[0], s.at[1], s.kind === 'seat' ? 'sit' : s.kind === 'lift' ? 'lift' : 'water');
  };
  const dark = state.lamp === false || state.tv;
  const depth = 0.82 + ((me.y - def.floor[0]) / Math.max(0.01, def.floor[1] - def.floor[0])) * 0.22;
  return (
    <div className={`w-live-room is-solo${dark ? ' is-dark' : ''}${state.tv ? ' is-movie' : ''}`} style={{ aspectRatio: String(def.ratio) }} aria-label={label}>
      <img className="w-live-art" src={`/figma/world/room/${art ?? def.art}.svg`} alt="" />
      {room === 'living' && <span className="w-live-screen" style={box4(ROOMS.living.spots[2].box)} aria-hidden />}
      <span className="w-live-shade" aria-hidden />
      <div className="w-live-floor" style={{ top: `${def.floor[0] * 100 - 4}%`, bottom: 0 }} role="button" tabIndex={-1} aria-label="Walk here"
           onClick={e => { const r = e.currentTarget.parentElement!.getBoundingClientRect(); moveTo(Math.min(0.94, Math.max(0.06, (e.clientX - r.left) / r.width)), Math.min(def.floor[1], Math.max(def.floor[0], (e.clientY - r.top) / r.height))); }} />
      {def.spots.map(s => (
        <button key={s.id} type="button" className={`w-live-spot is-${s.kind}${(s.kind === 'tv' && state.tv) || (s.kind === 'lamp' && state.lamp === false) ? ' is-on' : ''}`} style={box4(s.box)}
                aria-label={s.kind === 'tv' ? (state.tv ? 'Stop the movie' : 'Play a movie') : s.kind === 'lamp' ? (state.lamp === false ? 'Lights on' : 'Lights off') : s.label} onClick={() => tap(s)}>
          <span className="w-live-spot-tag">{s.kind === 'tv' ? (state.tv ? 'Stop movie' : 'Play movie') : s.kind === 'lamp' ? (state.lamp === false ? 'Lights on' : 'Lights off') : s.label}</span>
        </button>
      ))}
      <span className={`w-live-mylo is-${me.act || 'stand'}${walking ? ' is-walking' : ''}`}
            style={{ left: `${me.x * 100}%`, top: `${me.y * 100}%`, '--d': `${walking || 700}ms`, '--s': depth, zIndex: 50 } as React.CSSProperties}
            onTransitionEnd={e => { if (e.propertyName === 'left') setWalking(0); }}>
        <span className="w-live-body"><Mylo look={look} flip={me.flip} /></span>
      </span>
    </div>
  );
}
