'use client';

import ShowOff from '../ShowOff';
import './hide.css';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { HideGame, Person, Skin, Snap, Start, Wire } from './engine';
import { MAPS, type HideMap } from './maps';

/* The hide and seek screen, always lying down like a proper game. If the phone
   is upright the whole stage is turned a quarter, so it works even with the
   rotation lock on: you just hold the phone sideways. On your own the others are Mylos the game plays. With a room,
   `wire` carries where everybody is, and whoever opened it first starts. */
const TINT: Record<Skin, string> = { white: '#EDEEF7', pink: '#FF8FB4', blue: '#5B93FF', violet: '#9A7BFF', sunny: '#FFC24D', mint: '#57C99B', coral: '#FF7A62' };
const BOTS: Person[] = [{ id: 'b1', name: 'Pinky', skin: 'pink' }, { id: 'b2', name: 'Bluey', skin: 'blue' }, { id: 'b3', name: 'Violet', skin: 'violet' }, { id: 'b4', name: 'Sunny', skin: 'sunny' }, { id: 'b5', name: 'Minty', skin: 'mint' }, { id: 'b6', name: 'Coral', skin: 'coral' }];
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
  play: 'M6 4l14 8-14 8z', people: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.900M16 3.100a4 4 0 0 1 0 7.800', sound: 'M11 5 6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14', mute: 'M11 5 6 9H2v6h4l5 4zM22 9l-6 6M16 9l6 6'
};

/* Is the stage turned a quarter? Only on a touch screen held upright. */
const upright = () => window.innerHeight > window.innerWidth && (window.matchMedia('(pointer:coarse)').matches || window.innerWidth < 700);
const useTurned = () => useSyncExternalStore(f => { window.addEventListener('resize', f); window.addEventListener('orientationchange', f); return () => { window.removeEventListener('resize', f); window.removeEventListener('orientationchange', f); }; }, upright, () => false);

const TIPS = ['Hold the light on someone for a moment to catch them', 'Hear a giggle? Somebody is close', 'Hiding? You can move when the torch looks away', 'The last one hiding wins', 'Look behind doors, under tables and inside things'];

/* The screen before the game: turn your phone, and wait for the map. */
function Loader({ part, art, title, turned }: { part: number; art: string; title: string; turned: boolean }) {
  const [tip, setTip] = useState(0);
  useEffect(() => { const t = setInterval(() => setTip(x => x + 1), 2600); return () => clearInterval(t); }, []);
  return (
    <div className="hx-load" role="status" aria-label={`Loading, ${Math.round(part * 100)} percent`}>
      <img src={art} alt="" />
      <div className="hx-load-in">
        <span className="hx-turn" data-turned={turned} aria-hidden><i /></span>
        <h1>{title}</h1>
        <p>{turned ? 'Turn your phone sideways' : TIPS[tip % TIPS.length]}</p>
        <div className="hx-track"><b style={{ transform: `scaleX(${Math.max(0.03, part)})` }} /></div>
        {turned && <small>{TIPS[tip % TIPS.length]}</small>}
      </div>
    </div>
  );
}

/* The little map in the corner: walls, you, and for hiders the free places. */
function Radar({ s, plan }: { s: Snap; plan: ReturnType<HideGame['plan']> }) {
  const c = useRef<HTMLCanvasElement>(null), [hx, hy] = plan.half, W = 148, H = Math.round((W * hy) / hx);
  useEffect(() => {
    const el = c.current, g = el?.getContext('2d'); if (!el || !g) return; const k = (W * 2) / (hx * 2);
    g.clearRect(0, 0, W * 2, H * 2); g.fillStyle = 'rgba(255,255,255,.34)';
    for (const [x, y, w, h, round] of plan.solids) { const a = (x + hx) * k, b = (hy - y) * k; g.beginPath(); if (round) g.arc(a, b, w * k, 0, 7); else g.rect(a - Math.max(1, w * k), b - Math.max(1, h * k), Math.max(2, w * k * 2), Math.max(2, h * k * 2)); g.fill(); }
    g.fillStyle = '#7CE0B4'; for (const [x, z] of [...s.free].sort((a, b) => Math.hypot(a[0] - s.x, a[1] - s.z) - Math.hypot(b[0] - s.x, b[1] - s.z)).slice(0, 14)) { g.beginPath(); g.arc((x + hx) * k, (z + hy) * k, 5.5, 0, 7); g.fill(); }
    const a = (s.x + hx) * k, b = (s.z + hy) * k; g.save(); g.translate(a, b); g.rotate(Math.PI - s.yaw); g.fillStyle = s.role === 'seek' ? '#FFC24D' : '#fff'; g.beginPath(); g.moveTo(0, -12); g.lineTo(8.5, 9); g.lineTo(0, 4); g.lineTo(-8.5, 9); g.closePath(); g.fill(); g.restore();
  }, [s, plan, hx, hy, H]);
  return <canvas ref={c} className="hx-radar" width={W * 2} height={H * 2} style={{ width: W, height: H }} aria-hidden />;
}

export default function HideSeek({ base = '/hide', files, room, onLeave, link }: { base?: string; files?: Record<string, string>; room?: RoomPlay; onLeave?: () => void; link?: { ended: () => void; after: React.ReactNode | null } }) {
  const canvas = useRef<HTMLCanvasElement>(null), game = useRef<HideGame | null>(null), turned = useTurned();
  const [part, setPart] = useState(0), [loading, setLoading] = useState<HideMap['id'] | null>('house'), [broken, setBroken] = useState(false), [first, setFirst] = useState(true);
  const [map, setMap] = useState<HideMap['id']>('house'), [role, setRole] = useState<'seek' | 'hide'>('seek'), [many, setMany] = useState(5);
  const [s, setS] = useState<Snap | null>(null), [news, setNews] = useState<{ k: number; text: string } | null>(null), [mute, setMute] = useState(false), [plan, setPlan] = useState<ReturnType<HideGame['plan']> | null>(null);
  const turn = useRef(0), key = useRef(0), roomRef = useRef(room);
  useEffect(() => { roomRef.current = room; });
  const say = useCallback((text: string) => { const k = ++key.current; setNews({ k, text }); setTimeout(() => setNews(n => (n?.k === k ? null : n)), 2600); }, []);
  const file = (f: string) => files?.[f] ?? `${base}/${f}`;

  useEffect(() => {
    let off = false; const t0 = Date.now();
    void import('./engine').then(async ({ HideGame: G }) => {
      if (off || !canvas.current) return;
      try {
        const g = new G(canvas.current, base, { snap: setS, say, loaded: setPart }, files); game.current = g;
        (window as unknown as { hide?: HideGame }).hide = g;
        await g.load('house');
        // Long enough to read "turn your phone" when the map was already here.
        await new Promise(r => setTimeout(r, Math.max(0, 3200 - (Date.now() - t0)))); if (!off) setLoading(l => (l === 'house' ? null : l));
      } catch { if (!off) setBroken(true); }
    }).catch(() => setBroken(true));
    return () => { off = true; game.current?.destroy(); game.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const begin = useCallback(async (st: Start) => {
    const g = game.current; if (!g) return; setNews(null); setMap(st.map); setS(null); setPart(0); setFirst(false); setLoading(st.map); const t0 = Date.now();
    try { await g.load(st.map); await new Promise(r => setTimeout(r, Math.max(0, 1500 - (Date.now() - t0)))); if (game.current !== g) return; await g.start(st, roomRef.current?.wire.me ?? 'me', roomRef.current?.wire ?? null); setPlan(g.plan()); }
    catch { say('That map did not load. Try again'); } setLoading(null);
  }, [say]);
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

  /* One thumb walks, the other looks. On a turned stage the finger's across is
     the game's up and down, so every touch is turned back first. */
  const pad = useRef<HTMLDivElement>(null), knob = useRef<HTMLElement>(null), walk = useRef<{ id: number; x: number; y: number } | null>(null), see = useRef<{ id: number; x: number; y: number } | null>(null);
  const at = (e: React.PointerEvent) => (turned ? { x: e.clientY, y: window.innerWidth - e.clientX, w: window.innerHeight, h: window.innerWidth } : { x: e.clientX, y: e.clientY, w: window.innerWidth, h: window.innerHeight });
  const down = (e: React.PointerEvent) => {
    if (!s || s.phase === 'end') return; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); const q = at(e);
    const left = q.x < q.w * 0.42 && q.y > q.h * 0.25 && e.pointerType !== 'mouse';
    if (left && !walk.current) { walk.current = { id: e.pointerId, x: q.x, y: q.y }; if (pad.current) { pad.current.style.left = `${q.x}px`; pad.current.style.top = `${q.y}px`; pad.current.classList.add('is-on'); } }
    else if (!see.current) { see.current = { id: e.pointerId, x: q.x, y: q.y }; if (game.current) game.current.held = true; }
  };
  const drag = (e: React.PointerEvent) => {
    const w = walk.current, l = see.current, q = at(e);
    if (w?.id === e.pointerId) { let x = (q.x - w.x) / 50, y = (q.y - w.y) / 50; const n = Math.hypot(x, y); if (n > 1) { x /= n; y /= n; } game.current?.move(x, -y); if (knob.current) knob.current.style.translate = `${x * 34}px ${y * 34}px`; }
    else if (l?.id === e.pointerId) { game.current?.look(q.x - l.x, q.y - l.y); l.x = q.x; l.y = q.y; }
  };
  const up = (e: React.PointerEvent) => { if (walk.current?.id === e.pointerId) { walk.current = null; game.current?.move(0, 0); pad.current?.classList.remove('is-on'); if (knob.current) knob.current.style.translate = '0 0'; if (pad.current) pad.current.style.left = pad.current.style.top = ''; } if (see.current?.id === e.pointerId) { see.current = null; if (game.current) game.current.held = false; } };

  const ended = s?.phase === 'end', tell = link?.ended; useEffect(() => { if (ended) tell?.(); }, [ended]); // eslint-disable-line react-hooks/exhaustive-deps
  const hiders = s?.people.filter(p => p.id !== s.seeker) ?? [], me = s?.people.find(p => p.id === s.me), left = hiders.filter(p => !p.found).length;
  const dark = s?.phase === 'hide' && s.role === 'seek', mine = !room || room.host === room.wire.me;
  const seeker = s?.people.find(p => p.id === s.seeker), last = s?.phase === 'end' ? hiders.filter(p => !p.found) : [], short = !!room && room.people.length < 2;
  return (
    <main className={`hx${turned ? ' is-turned' : ''}`} data-playing={!!s}><div className="hx-stage">
      <canvas ref={canvas} className="hx-3d" aria-label="Hide and seek in 3D" onPointerDown={down} onPointerMove={drag} onPointerUp={up} onPointerCancel={up} />

      {!s && !loading && !broken && <div className="hx-lobby">
        <header><button type="button" className="hx-round" onClick={onLeave} aria-label="Close"><Ic d={I.x} /></button><div><h1>Hide and seek</h1><p>{room ? room.name : 'One holds the torch. Everyone else hides'}</p></div></header>
        <div className="hx-maps" role="radiogroup" aria-label="Where to play">{Object.values(MAPS).map(m => <button key={m.id} type="button" role="radio" aria-checked={map === m.id} disabled={!mine} onClick={() => setMap(m.id)}><img src={file(`${m.id}-shot.webp`)} alt="" /><span><b>{m.name}</b><small>{m.about}</small><em>{m.note}</em></span></button>)}</div>
        <footer>
          {room ? <div className="hx-here">{room.people.map(p => <span key={p.id}><Face p={p} size={44} /><small>{p.id === room.wire.me ? 'You' : p.name}</small></span>)}</div> : <>
            <div className="hx-seg" role="radiogroup" aria-label="You are"><button type="button" role="radio" aria-checked={role === 'seek'} onClick={() => setRole('seek')}><Ic d={I.torch} s={20} />Look</button><button type="button" role="radio" aria-checked={role === 'hide'} onClick={() => setRole('hide')}><Ic d={I.eye} s={20} />Hide</button></div>
            <div className="hx-many" role="group" aria-label="How many others"><button type="button" aria-label="Fewer" disabled={many <= 2} onClick={() => setMany(many - 1)}><Ic d="M5 12h14" s={20} /></button><span><b>{many}</b>others</span><button type="button" aria-label="More" disabled={many >= BOTS.length} onClick={() => setMany(many + 1)}><Ic d="M5 12h14M12 5v14" s={20} /></button></div></>}
          <button type="button" className="hx-go" disabled={!mine || short} onClick={go}>{!mine ? 'Waiting for them to start' : short ? 'Waiting for someone to join' : 'Play'}</button>
        </footer>
      </div>}
      {broken && <div className="hx-lobby is-sorry"><h1>This phone could not open the game</h1><p>Check your connection, or try it on another device.</p><button type="button" className="hx-go" onClick={onLeave}>Go back</button></div>}

      {s && s.phase !== 'end' && !loading && <>
        <div className="hx-tl"><button type="button" className="hx-round" onClick={menu} aria-label="Leave the round"><Ic d={I.x} /></button><div className="hx-row">{hiders.map(p => <Face key={p.id} p={p} out={p.found} size={30} />)}</div></div>
        <div className="hx-clock" data-hot={s.left < 11} role="timer"><b>{Math.floor(s.left / 60)}:{String(s.left % 60).padStart(2, '0')}</b><small>{s.phase === 'hide' ? 'to hide' : s.last ? 'last one' : `${left} still hiding`}</small></div>
        <div className="hx-tr">{plan && <Radar s={s} plan={plan} />}<button type="button" className="hx-round" aria-pressed={mute} aria-label={mute ? 'Sound on' : 'Sound off'} onClick={() => { game.current?.mute(!mute); setMute(!mute); }}><Ic d={mute ? I.mute : I.sound} /></button></div>
        {s.role === 'seek' && s.phase === 'seek' && <div className="hx-aim" data-on={s.beam > 0.03} style={{ ['--v' as string]: s.beam }}><svg viewBox="0 0 100 100" aria-hidden><circle cx="50" cy="50" r="44" /><circle cx="50" cy="50" r="44" pathLength="1" /></svg></div>}
        {s.role === 'seek' && s.hear && <p className="hx-hear" style={{ left: `${50 + s.hear.side * 40}%`, opacity: 0.45 + s.hear.k * 0.55 }}>He he</p>}
        {s.role === 'hide' && !me?.found && <div className="hx-danger" style={{ opacity: Math.min(1, s.seen * 1.3) }} aria-hidden />}
        <div className="hx-low">{s.watching ? <p className="hx-at">You are out. Watching {s.watching}</p> : s.role === 'hide' && (s.at ? <p className="hx-at">{s.at}</p> : s.near ? <p className="hx-at is-near">{s.near}</p> : <p className="hx-at">{s.phase === 'hide' ? 'Go to a green dot and hide' : 'Find a place, quick'}</p>)}</div>
        {s.role === 'hide' && !me?.found && (s.at || s.near) && <button type="button" className={`hx-act${s.at ? '' : ' is-main'}`} onClick={() => game.current?.act()}><Ic d={s.at ? 'M13 5l7 7-7 7M4 12h16' : I.eye} s={28} />{s.at ? 'Move' : 'Hide'}</button>}
        <div className="hx-pad" ref={pad} aria-hidden><i ref={knob} /></div>
        {dark && <div className="hx-dark"><b>{s.left}</b><p>Close your eyes. They are hiding</p></div>}
      </>}
      {s?.phase === 'end' && !loading && <div className="hx-end"><div className="hx-card">
        <div><h2>{s.won === 'seek' ? (s.role === 'seek' ? 'You found everyone' : `${seeker?.name} found everyone`) : last.length === 1 ? `${last[0].id === s.me ? 'You' : last[0].name} won` : s.role === 'seek' ? 'They got away' : 'The hiders won'}</h2>
          <p>{s.won === 'seek' ? 'Nobody was left hiding.' : last.length === 1 ? 'The last one hiding.' : 'Time ran out.'}</p>
          {link?.after ?? (mine ? <><button type="button" className="hx-go" onClick={go}>Play again</button><button type="button" className="hx-soft" onClick={menu}>Change the map</button></> : <button type="button" className="hx-go" disabled>Waiting for the next round</button>)}
          <ShowOff className="hx-soft" pic={{ game: 'hide', title: s.won === 'seek' ? (s.role === 'seek' ? 'Nobody can hide from me' : `${seeker?.name} found us all`) : last.length === 1 ? `Nobody found ${last[0].id === s.me ? 'me' : last[0].name}` : 'They never found us', line: `${last.length ? `${last.length} never found` : 'Everyone found'}`, sub: `${MAPS[map].name}, ${s.people.length} people` }} /></div>
        <ol>{[...hiders].sort((a, b) => (b.found ? b.out : 99) - (a.found ? a.out : 99)).map((p, i) => <li key={p.id}><span>{i + 1}</span><Face p={p} size={34} /><b>{p.id === s.me ? 'You' : p.name}</b><small>{p.found ? `Found ${['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh'][p.out - 1] ?? 'late'}` : 'Never found'}</small></li>)}</ol>
      </div></div>}
      {news && !loading && s?.phase !== 'end' && <p key={news.k} className="hx-news" role="status">{news.text}</p>}
      {loading && !broken && <Loader part={part} art={file(`${loading}-shot.webp`)} title={first ? 'Hide and seek' : MAPS[loading].name} turned={turned} />}
    </div></main>
  );
}
