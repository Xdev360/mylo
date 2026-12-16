'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import '@/styles/visit-live.css';
import Mylo from './Mylo';
import { WorldPage, useBack } from './ui';
import { DEFAULT_LOOK, useHouse, useLook, type Look } from '@/lib/world';
import { supabase } from '@/lib/supabase';
import { useSession } from '@/lib/session';
import { faceOf } from '@/lib/rooms-remote';
import { useRooms } from '@/lib/rooms';
import { setVisit, useHouseVisit, type HouseVisit, type VisitRoom, type VisitState } from '@/lib/house-visits';

/* A live house visit: everyone in it is in the same room. Tap the floor and
   your Mylo walks there; tap the sofa, bed or bench to sit; the TV, the
   lamp and the bedroom's style are shared, so when anyone switches the TV
   on, the movie plays for everyone. Say something and it pops up over your
   Mylo for the others. The host can end it; then everyone is told. */

type Spot = { id: string; label: string; box: [number, number, number, number]; kind: 'seat' | 'tv' | 'lamp' | 'lift' | 'water'; at?: [number, number] };
type RoomDef = { art: string; ratio: number; floor: [number, number]; spots: Spot[] };
const ROOMS: Record<VisitRoom, RoomDef> = {
  living: { art: 'living-night', ratio: 393 / 640, floor: [0.7, 0.95], spots: [
    { id: 'sofa1', label: 'Sit on the sofa', kind: 'seat', box: [0.05, 0.5, 0.31, 0.17], at: [0.22, 0.665] },
    { id: 'sofa2', label: 'Sit on the sofa', kind: 'seat', box: [0.36, 0.5, 0.32, 0.17], at: [0.5, 0.665] },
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
    const start: Pos = { uid, x: v.host === uid ? 0.3 : 0.7, y: def.floor[0] + (def.floor[1] - def.floor[0]) * 0.55, flip: v.host !== uid, act: '', t: Date.now() };
    const c = supabase().channel(`visit:${v.id}`, { config: { presence: { key: uid }, broadcast: { self: false } } });
    c.on('presence', { event: 'sync' }, () => {
      const st = c.presenceState() as Record<string, Pos[]>;
      const next: Record<string, Pos> = {};
      for (const [k, arr] of Object.entries(st)) if (k !== uid && arr[0]) next[k] = arr[arr.length - 1];
      setOthers(next);
    })
      .on('broadcast', { event: 'say' }, ({ payload }) => { const p = payload as { uid: string; text: string }; pushLine(p.uid, p.text); })
      .on('broadcast', { event: 'react' }, ({ payload }) => { const p = payload as { uid: string; r: string }; pushPop(p.uid, p.r); })
      .on('broadcast', { event: 'room' }, ({ payload }) => { setV(cur => (cur ? { ...cur, state: { ...cur.state, ...(payload as VisitState) } } : cur)); })
      .subscribe(s => { if (s === 'SUBSCRIBED') { setMe(m => m ?? start); void c.track(start); } });
    ch.current = c;
    return () => { void c.untrack(); void supabase().removeChannel(c); ch.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uid, v?.id, v?.status === 'ended']);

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
  const tapSpot = (s: Spot) => {
    navigator.vibrate?.(8);
    if (s.kind === 'tv') { setRoom({ tv: !v?.state.tv, ...(v?.state.tv ? {} : { lamp: false }) }); return; }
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
  const people = [...(me ? [me] : []), ...Object.values(others)].sort((a, b) => a.y - b.y);
  const waiting = Object.keys(others).length === 0;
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
          <span className="w-live-sub"><span className={`w-live-dot${waiting ? ' is-wait' : ''}`} />{waiting ? (host ? `Waiting for ${v.guests.map(nameOf).join(', ')}` : `Waiting for ${nameOf(v.host)}`) : `${people.length} here at ${host ? 'your' : `${nameOf(v.host)}'s`} house`}</span>
        </span>
        <button type="button" className="w-live-end" onClick={() => void end()}>{host ? 'End' : 'Leave'}</button>
      </header>

      <div ref={box} className={`w-live-room${dark ? ' is-dark' : ''}${v.state.tv ? ' is-movie' : ''}`} style={{ aspectRatio: String(def.ratio) }}>
        <img className="w-live-art" src={`/figma/world/room/${art}.svg`} alt={`${host ? 'Your' : `${nameOf(v.host)}'s`} ${v.room === 'living' ? 'living room' : v.room}`} />
        {v.room === 'living' && <span className="w-live-screen" style={box4(ROOMS.living.spots[2].box)} aria-hidden />}
        <span className="w-live-shade" aria-hidden />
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

      <p className="w-live-hint">Tap the floor to walk. Tap the {v.room === 'living' ? 'sofa, TV or lamp' : v.room === 'bedroom' ? 'bed or lamp' : v.room === 'gym' ? 'rack or bench' : 'tree, flowers or lamp'}.</p>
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
