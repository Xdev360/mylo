'use client';

import './hide.css';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { HideGame, Person, Skin, Snap, Start, Wire } from './engine';
import { MAPS, type HideMap } from './maps';

/* The hide and seek screen: the 3D room fills it, and everything you press
   sits on top. On your own the others are Mylos the game plays. With a room,
   `wire` carries where everybody is, and whoever opened it first starts. */
const TINT: Record<Skin, string> = { white: '#EDEEF7', pink: '#FF8FB4', blue: '#5B93FF', violet: '#9A7BFF', sunny: '#FFC24D', mint: '#57C99B', coral: '#FF7A62' };
const BOTS: Person[] = [{ id: 'b1', name: 'Pinky', skin: 'pink' }, { id: 'b2', name: 'Bluey', skin: 'blue' }, { id: 'b3', name: 'Violet', skin: 'violet' }, { id: 'b4', name: 'Sunny', skin: 'sunny' }, { id: 'b5', name: 'Minty', skin: 'mint' }];
export type RoomPlay = { wire: Wire; people: Person[]; host: string; name: string };

function Face({ p, out, size = 34 }: { p: { name: string; skin: Skin }; out?: boolean; size?: number }) {
  return (
    <span className={`hx-face${out ? ' is-out' : ''}`} style={{ width: size, height: size, ['--c' as string]: TINT[p.skin] }} title={p.name}>
      <svg viewBox="0 0 300 360" aria-hidden><path d="M40 205C40 120 110 58 199 50c14 1 6 22-2 34-6 10 6 15 14 21l28 21c10 0 17-9 21-3 1 8-4 17-6 25 22 44 20 100-14 140l-13 44c-6 16-26 14-42-4H137c-8 18-26 22-40-8-14 18-32 10-37-37-14-20-20-52-20-83Z" fill="var(--c)" /><path d="M113 205v26M188 205v26" stroke="#17171d" strokeWidth="17" strokeLinecap="round" /><path d="M113 214h75" stroke="#17171d" strokeWidth="4" /><path d="M138 250q13 13 26 0" stroke="#17171d" strokeWidth="8" fill="none" strokeLinecap="round" /><path d="M36 222c-18 34-18 64-4 66 12 0 16-24 14-48Z M266 222c18 34 16 68 2 70-12 0-16-26-12-50Z" fill="var(--c)" /></svg>
    </span>
  );
}
const Ic = ({ d, s = 24 }: { d: string; s?: number }) => <svg viewBox="0 0 24 24" width={s} height={s} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>;
const I = {
  x: 'M18 6 6 18M6 6l12 12', torch: 'M18 6c0 2-2 2-2 4v10a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V10c0-2-2-2-2-4V2h12zM6 6h12M12 12v.01', eye: 'M9.9 4.2A9.1 9.1 0 0 1 12 4c7 0 10 8 10 8a13 13 0 0 1-1.7 2.7M6.6 6.6A13.5 13.5 0 0 0 2 12s3 8 10 8a9.7 9.7 0 0 0 5.4-1.6M2 2l20 20M14.1 14.1a3 3 0 1 1-4.2-4.2',
  phone: 'M8 2h8a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2ZM3 9v6M21 9v6', sound: 'M11 5 6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14', mute: 'M11 5 6 9H2v6h4l5 4zM22 9l-6 6M16 9l6 6'
};

export default function HideSeek({ base = '/hide', files, room, onLeave }: { base?: string; files?: Record<string, string>; room?: RoomPlay; onLeave?: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null), game = useRef<HideGame | null>(null);
  const [part, setPart] = useState(0), [ready, setReady] = useState(false), [broken, setBroken] = useState(false);
  const [map, setMap] = useState<HideMap['id']>('bedroom'), [role, setRole] = useState<'seek' | 'hide'>('seek'), [many, setMany] = useState(4);
  const [s, setS] = useState<Snap | null>(null), [news, setNews] = useState<{ k: number; text: string } | null>(null), [mute, setMute] = useState(false), [busy, setBusy] = useState(false);
  const turn = useRef(0), key = useRef(0), roomRef = useRef(room);
  useEffect(() => { roomRef.current = room; });
  const say = useCallback((text: string) => { const k = ++key.current; setNews({ k, text }); setTimeout(() => setNews(n => (n?.k === k ? null : n)), 2600); }, []);

  useEffect(() => {
    let off = false;
    void import('./engine').then(async ({ HideGame: G }) => {
      if (off || !canvas.current) return;
      try {
        const g = new G(canvas.current, base, { snap: setS, say, loaded: setPart }, files); game.current = g;
        (window as unknown as { hide?: HideGame }).hide = g;
        await g.load('bedroom'); if (!off) setReady(true);
      } catch { if (!off) setBroken(true); }
    }).catch(() => setBroken(true));
    return () => { off = true; game.current?.destroy(); game.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const begin = useCallback(async (st: Start) => { setBusy(true); setNews(null); setMap(st.map); try { await game.current?.start(st, roomRef.current?.wire.me ?? 'me', roomRef.current?.wire ?? null); } catch { say('That map didn’t load. Try again'); } setBusy(false); }, [say]);
  // The room's starter sends the round to everyone.
  const wire = room?.wire;
  useEffect(() => wire?.on((t, d) => { if (t === 'go') void begin(d as Start); if (t === 'menu') { game.current?.clearRound(); setS(null); } }), [wire, begin]);
  const ids = room?.people.map(p => p.id).join() ?? '', had = useRef<string[]>([]);
  useEffect(() => { const now = ids.split(','); had.current.filter(x => x && !now.includes(x)).forEach(x => game.current?.leave(x)); had.current = now; }, [ids]);

  const go = () => {
    game.current?.wakeSound();
    const seed = Math.floor(Math.random() * 1e9);
    if (room) {
      const seeker = room.people[turn.current++ % room.people.length].id;
      const st: Start = { map, seeker, people: room.people, seed, bots: [] }; room.wire.send('go', st); void begin(st); return;
    }
    const me: Person = { id: 'me', name: 'You', skin: 'white' }, others = BOTS.slice(0, many);
    void begin({ map, seeker: role === 'seek' ? 'me' : others[0].id, people: [me, ...others], seed, bots: others.map(o => o.id) });
  };
  const menu = () => { room?.wire.send('menu', 1); game.current?.clearRound(); setS(null); };

  /* One thumb walks, the other looks. */
  const pad = useRef<HTMLDivElement>(null), knob = useRef<HTMLElement>(null), walk = useRef<{ id: number; x: number; y: number } | null>(null), see = useRef<{ id: number; x: number; y: number } | null>(null);
  const down = (e: React.PointerEvent) => {
    if (!s || s.phase === 'end') return; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const left = e.clientX < window.innerWidth * 0.45 && e.clientY > window.innerHeight * 0.4 && e.pointerType !== 'mouse';
    if (left && !walk.current) { walk.current = { id: e.pointerId, x: e.clientX, y: e.clientY }; if (pad.current) { pad.current.style.left = `${e.clientX}px`; pad.current.style.top = `${e.clientY}px`; pad.current.classList.add('is-on'); } }
    else if (!see.current) see.current = { id: e.pointerId, x: e.clientX, y: e.clientY };
  };
  const drag = (e: React.PointerEvent) => {
    const w = walk.current, l = see.current;
    if (w?.id === e.pointerId) { let x = (e.clientX - w.x) / 52, y = (e.clientY - w.y) / 52; const n = Math.hypot(x, y); if (n > 1) { x /= n; y /= n; } game.current?.move(x, -y); if (knob.current) knob.current.style.translate = `${x * 34}px ${y * 34}px`; }
    else if (l?.id === e.pointerId) { game.current?.look(e.clientX - l.x, e.clientY - l.y); l.x = e.clientX; l.y = e.clientY; }
  };
  const up = (e: React.PointerEvent) => { if (walk.current?.id === e.pointerId) { walk.current = null; game.current?.move(0, 0); pad.current?.classList.remove('is-on'); if (knob.current) knob.current.style.translate = '0 0'; } if (see.current?.id === e.pointerId) see.current = null; };

  const hiders = s?.people.filter(p => p.id !== s.seeker) ?? [], me = s?.people.find(p => p.id === s.me), left = hiders.filter(p => !p.found).length;
  const dark = s?.phase === 'hide' && s.role === 'seek', mine = !room || room.host === room.wire.me;
  const seeker = s?.people.find(p => p.id === s.seeker);
  const last = s?.phase === 'end' ? hiders.filter(p => !p.found) : [];
  return (
    <main className="hx" data-playing={!!s}>
      <canvas ref={canvas} className="hx-3d" aria-label="Hide and seek, 3D room" onPointerDown={down} onPointerMove={drag} onPointerUp={up} onPointerCancel={up} />
      {!s && !broken && <div className="hx-menu">
        <header><button type="button" className="hx-round" onClick={onLeave} aria-label="Close"><Ic d={I.x} /></button></header>
        <h1>Hide and seek</h1><p>{room ? `${room.name}. One of you holds the torch, everyone else hides.` : 'One of you holds the torch, everyone else hides.'}</p>
        <div className="hx-card">
          <span className="hx-lab">Where</span>
          <div className="hx-maps">{Object.values(MAPS).map(m => <button key={m.id} type="button" aria-pressed={map === m.id} disabled={!mine} onClick={() => { setMap(m.id); void game.current?.load(m.id).catch(() => {}); }}><img src={files?.[`${m.id}-shot.webp`] ?? `${base}/${m.id}-shot.webp`} alt="" /><b>{m.name}</b><small>{m.note}</small></button>)}</div>
          {room ? <><span className="hx-lab">Here now</span><div className="hx-here">{room.people.map(p => <span key={p.id}><Face p={p} size={46} /><small>{p.id === room.wire.me ? 'You' : p.name}</small></span>)}</div></> : <>
            <span className="hx-lab">You are</span>
            <div className="hx-seg"><button type="button" aria-pressed={role === 'seek'} onClick={() => setRole('seek')}><Ic d={I.torch} s={20} />Looking</button><button type="button" aria-pressed={role === 'hide'} onClick={() => setRole('hide')}><Ic d={I.eye} s={20} />Hiding</button></div>
            <span className="hx-lab">How many others</span>
            <div className="hx-seg">{[2, 3, 4, 5].map(n => <button key={n} type="button" aria-pressed={many === n} onClick={() => setMany(n)}>{n}</button>)}</div></>}
          <button type="button" className="hx-go" disabled={!ready || busy || !mine || (!!room && room.people.length < 2)} onClick={go}>{!ready ? `Building the room ${Math.round(part * 100)}%` : busy ? 'One moment' : !mine ? 'Waiting for them to start' : room && room.people.length < 2 ? 'Waiting for someone to join' : 'Start'}</button>
        </div>
      </div>}
      {broken && <div className="hx-menu"><h1>This phone can’t open the 3D room</h1><p>Update your browser, or try it on another device.</p><button type="button" className="hx-go" onClick={onLeave}>Go back</button></div>}

      {s && s.phase !== 'end' && <>
        <div className="hx-top">
          <button type="button" className="hx-round" onClick={menu} aria-label="Leave the round"><Ic d={I.x} /></button>
          <div className="hx-clock" data-hot={s.left < 11} role="timer"><b>{Math.floor(s.left / 60)}:{String(s.left % 60).padStart(2, '0')}</b><small>{s.phase === 'hide' ? 'to hide' : s.last ? 'last one' : `${left} still hiding`}</small></div>
          <button type="button" className="hx-round" aria-pressed={mute} aria-label={mute ? 'Sound on' : 'Sound off'} onClick={() => { game.current?.mute(!mute); setMute(!mute); }}><Ic d={mute ? I.mute : I.sound} /></button>
        </div>
        <div className="hx-row">{hiders.map(p => <Face key={p.id} p={p} out={p.found} />)}</div>
        {s.role === 'seek' && s.phase === 'seek' && <div className="hx-aim" data-on={s.beam > 0.03} style={{ ['--v' as string]: s.beam }}><svg viewBox="0 0 100 100" aria-hidden><circle cx="50" cy="50" r="44" /><circle cx="50" cy="50" r="44" pathLength="1" /></svg></div>}
        {s.role === 'hide' && !me?.found && <div className="hx-danger" style={{ opacity: Math.min(1, s.seen * 1.3) }} aria-hidden />}
        <div className="hx-low">
          {s.role === 'hide' && !me?.found && (s.at ? <><p className="hx-at">{s.at}</p><button type="button" className="hx-act" onClick={() => game.current?.act()}>Move somewhere else</button></> : s.near ? <button type="button" className="hx-act is-main" onClick={() => game.current?.act()}>Hide {s.near[0].toLowerCase() + s.near.slice(1)}</button> : <p className="hx-at">{s.phase === 'hide' ? 'Walk up to something and hide' : 'Find a place, quick'}</p>)}
          {me?.found && <p className="hx-at">You are out. Watch the rest</p>}
        </div>
        <button type="button" className="hx-tilt" aria-pressed={s.tilt} onClick={async () => { const on = await game.current?.tilt(!s.tilt); if (on) say('Turn and tilt your phone to look'); }}><Ic d={I.phone} /><span>Tilt</span></button>
        <div className="hx-pad" ref={pad} aria-hidden><i ref={knob} /></div>
        {dark && <div className="hx-dark"><b>{s.left}</b><p>Close your eyes. They are hiding</p></div>}
      </>}
      {s?.phase === 'end' && <div className="hx-end">
        <div className="hx-card">
          <h2>{s.won === 'seek' ? (s.role === 'seek' ? 'You found everyone' : `${seeker?.name} found everyone`) : last.length === 1 ? `${last[0].id === s.me ? 'You' : last[0].name} won` : s.role === 'seek' ? 'They got away' : 'The hiders won'}</h2>
          <p>{s.won === 'seek' ? 'Nobody was left hiding.' : last.length === 1 ? 'The last one hiding.' : 'Time ran out.'}</p>
          <ol>{[...hiders].sort((a, b) => (b.found ? b.out : 99) - (a.found ? a.out : 99)).map((p, i) => <li key={p.id}><span>{i + 1}</span><Face p={p} size={42} /><b>{p.id === s.me ? 'You' : p.name}</b><small>{p.found ? `Found ${['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh'][p.out - 1] ?? 'late'}` : 'Never found'}</small></li>)}</ol>
          {mine ? <><button type="button" className="hx-go" onClick={go}>Play again</button><button type="button" className="hx-soft" onClick={menu}>Change the map</button></> : <button type="button" className="hx-go" disabled>Waiting for the next round</button>}
        </div>
      </div>}
      {news && <p key={news.k} className="hx-news" role="status">{news.text}</p>}
    </main>
  );
}
