'use client';

import '@/styles/soon3.css';
import '@/styles/breathe.css';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Sheet from '@/components/ui/Sheet';
import { Avatar } from '@/components/rooms/ui';
import { useSession } from '@/lib/account/session';
import { BREATHS, Hum, MINS, buzzHold, buzzIn, buzzOut, buzzStop, roundsOf, useBreaths, type Breath } from '@/lib/apps/breathe';
import { todayIso } from '@/lib/core/dates';
import { openHide, type Here } from '@/lib/games/hide-wire';
import { ME, errText, firstName, msgs, useRooms } from '@/lib/rooms';
import type { Sky3D } from './sky3d';

/* Breathe: hold your thumb down and Mylo breathes in with you, let go and he
   breathes out and floats higher. On your own it follows your thumb. With a
   room (?room=<id>) everyone follows the same count, and you see each other. */
type Phase = 'in' | 'hold' | 'out' | 'rest';
type Go = { id: string; mins: number };
const COLORS = [0xff9cc2, 0x8fb8ff, 0xb9a2ff, 0xffd66b, 0x8fe3bf, 0xff9d8a];
const colorOf = (id: string) => COLORS[[...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % COLORS.length];
const Ic = ({ d, s = 22 }: { d: string; s?: number }) => <svg viewBox="0 0 24 24" width={s} height={s} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>;
const I = { x: 'M18 6 6 18M6 6l12 12', on: 'M11 5 6 9H2v6h4l5 4zM15.500 8.500a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14', off: 'M11 5 6 9H2v6h4l5 4zM22 9l-6 6M16 9l6 6', people: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 21v-2a4 4 0 0 0-3-3.900M16 3.100a4 4 0 0 1 0 7.800' };
const SAY: Record<Phase, string> = { in: 'Breathe in', hold: 'Hold it', out: 'Let go', rest: 'Stay empty' };
const height = (k: number) => (k < 0.2 ? 'over the rooftops' : k < 0.5 ? 'in the clouds' : k < 0.85 ? 'above the clouds' : 'in the stars');

export default function Breathe() {
  const router = useRouter(), roomId = useSearchParams().get('room'), { user, name } = useSession(), { rooms, privates } = useRooms(), room = roomId ? [...rooms, ...privates].find(r => r.id === roomId) : undefined, uid = user?.id;
  const canvas = useRef<HTMLCanvasElement>(null), sky = useRef<Sky3D | null>(null), hum = useRef<Hum | null>(null), ring = useRef<SVGCircleElement>(null), spot = useRef<HTMLDivElement>(null), root = useRef<HTMLElement>(null);
  const [ready, setReady] = useState(false), [flat, setFlat] = useState(false), [pick, setPick] = useState<Breath>(BREATHS[0]), [mins, setMins] = useState(1), [state, setState] = useState<'pick' | 'soon' | 'on' | 'end'>('pick');
  const [ui, setUi] = useState<{ phase: Phase; left: number; round: number; waiting: boolean }>({ phase: 'in', left: 4, round: 0, waiting: true }), [mute, setMute] = useState(false), [count, setCount] = useState(3), [done, setDone] = useState({ rounds: 0, sync: 100 }), [ask, setAsk] = useState(false);
  const [log, setLog] = useBreaths(), [people, setPeople] = useState<Here[]>([]), [held, setHeld] = useState<Record<string, boolean>>({}), [at] = useState(() => Date.now()), line = useRef<ReturnType<typeof openHide> | null>(null);
  const run = useRef({ on: false, together: false, down: false, b: BREATHS[0], rounds: 6, round: 0, phase: 'in' as Phase, t: 0, fill: 0, from: 0, good: 0, all: 0, shown: '' }), quiet = useRef(false);
  useEffect(() => { quiet.current = mute; if (mute) hum.current?.quiet(); }, [mute]);

  useEffect(() => {
    let off = false; import('./sky3d').then(({ Sky3D: S }) => { if (off || !canvas.current) return; try { sky.current = new S(canvas.current, 0xeaebf6, () => setReady(true)); } catch { setFlat(true); setReady(true); } }).catch(() => { setFlat(true); setReady(true); });
    return () => { off = true; sky.current?.destroy(); sky.current = null; hum.current?.end(); buzzStop(); };
  }, []);

  const finish = useCallback(() => {
    const r = run.current; if (!r.on) return; r.on = false; r.down = false; buzzStop(); hum.current?.quiet(); if (sky.current) { sky.current.fill = 0; sky.current.out = false; }
    if (r.round < 1) { setState('pick'); if (sky.current) sky.current.up = 0; return; }
    setDone({ rounds: r.round, sync: r.all ? Math.round((r.good / r.all) * 100) : 100 }); setState('end');
    setLog(l => ({ rounds: l.rounds + r.round, days: l.days.includes(todayIso()) ? l.days : [...l.days, todayIso()].slice(-400) }));
  }, [setLog]);

  /* The clock. On your own a breath waits for your thumb; together it doesn't. */
  const enter = useCallback((p: Phase) => {
    const r = run.current; r.phase = p; r.t = 0; r.from = r.fill;
    if (p === 'in' && (r.down || r.together)) { if (r.down) buzzIn(r.b.in); } else if (p === 'hold') { if (r.down) buzzHold(r.b.hold); } else if (p === 'out') buzzOut();
  }, []);
  const next = useCallback(() => {
    const r = run.current, b = r.b;
    if (r.phase === 'in') enter(b.hold ? 'hold' : 'out'); else if (r.phase === 'hold') enter('out');
    else if (r.phase === 'out' && b.rest) enter('rest'); else { r.round++; if (sky.current) sky.current.up = r.round / r.rounds; if (r.round >= r.rounds) finish(); else enter('in'); }
  }, [enter, finish]);
  useEffect(() => {
    if (state !== 'on') return; let raf = 0, last = performance.now();
    const tick = (now: number) => {
      const r = run.current; raf = requestAnimationFrame(tick); if (!r.on) return; const dt = Math.min(r.together ? 5 : 0.1, (now - last) / 1000); last = now; const len = r.b[r.phase === 'in' ? 'in' : r.phase];
      const want = r.phase === 'in' || r.phase === 'hold', waiting = !r.together && ((r.phase === 'in' && !r.down) || (r.phase === 'hold' && !r.down));
      if (r.together) { r.all += dt; if (r.down === want) r.good += dt; }
      if (!waiting) r.t += dt; const k = Math.min(1, r.t / len), e = k * k * (3 - 2 * k);
      r.fill = r.phase === 'in' ? (waiting ? Math.max(0, r.fill - dt * 0.4) : r.from + (1 - r.from) * e) : r.phase === 'hold' ? 1 : r.phase === 'out' ? r.from * (1 - e) : 0; if (waiting && r.phase === 'in') { r.t = 0; r.from = r.fill; }
      const s = sky.current; if (s) { s.fill = r.fill; s.out = r.phase === 'out'; } if (!quiet.current) hum.current?.to(r.fill, r.phase === 'out');
      root.current?.style.setProperty('--f', r.fill.toFixed(3)); if (ring.current) ring.current.style.strokeDashoffset = String(1 - (r.phase === 'out' ? 1 - k : r.phase === 'rest' ? 0 : r.phase === 'hold' ? 1 : waiting ? 0 : k));
      const left = Math.max(1, Math.ceil(len - r.t)), key = `${r.phase}${left}${r.round}${waiting}`; if (key !== r.shown) { r.shown = key; setUi({ phase: r.phase, left, round: r.round, waiting }); }
      if (r.t >= len) next();
    };
    raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf);
  }, [state, next]);

  const begin = useCallback((g: Go, together: boolean) => {
    const b = BREATHS.find(x => x.id === g.id) ?? BREATHS[0]; setPick(b); setMins(g.mins); if (sky.current) { sky.current.up = 0; sky.current.fill = 0; }
    const start = () => { run.current = { on: true, together, down: run.current.down, b, rounds: roundsOf(b, g.mins), round: 0, phase: 'in', t: 0, fill: 0, from: 0, good: 0, all: 0, shown: '' }; setUi({ phase: 'in', left: b.in, round: 0, waiting: !together }); setState('on'); if (together) enter('in'); };
    if (!together) { start(); return; }
    setState('soon'); let n = 5; setCount(n); const t = setInterval(() => { n--; setCount(n); if (n <= 0) { clearInterval(t); start(); } }, 1000);
  }, [enter]);
  const wake = () => { hum.current ??= new Hum(); hum.current.start(); };

  /* The room's line: who is here, whose thumb is down, and the start. */
  const mine = !!room, who = useRef(name); useEffect(() => { who.current = name; }, [name]);
  useEffect(() => {
    if (!roomId || !mine || !uid) return;
    const l = openHide(roomId, { id: uid, name: firstName(who.current || 'Mylo'), skin: 'white', at }, setPeople, () => {}, 'breathe'); line.current = l;
    const stop = l.wire.on((t, d, f) => { if (t === 'go') begin(d as Go, true); if (t === 'd') setHeld(h => ({ ...h, [f]: !!(d as { on: number }).on })); });
    return () => { stop(); l.close(); line.current = null; };
  }, [roomId, mine, uid, at, begin]);
  const others = useMemo(() => people.filter(p => p.id !== uid), [people, uid]);
  useEffect(() => { void sky.current?.friends(others.map(p => ({ id: p.id, color: colorOf(p.id), on: !!held[p.id] }))); }, [others, held, ready]);

  const press = useCallback((on: boolean, x?: number, y?: number) => {
    const r = run.current; if (r.down === on) return; r.down = on; root.current?.classList.toggle('is-down', on); line.current?.wire.send('d', { on: on ? 1 : 0 });
    if (on && spot.current && x !== undefined) { spot.current.style.left = `${x}px`; spot.current.style.top = `${y}px`; }
    if (!r.on) return;
    if (on) { if (r.phase === 'in') buzzIn(Math.max(0.5, r.b.in - r.t)); else if (r.phase === 'hold') buzzHold(r.b.hold - r.t); else if (r.phase === 'rest' && !r.together) { next(); } }
    else { buzzStop(); if (!r.together && ((r.phase === 'in' && r.t > r.b.in * 0.55) || r.phase === 'hold')) enter('out'); }
  }, [enter, next]);
  useEffect(() => { const dn = (e: KeyboardEvent) => { if (e.code === 'Space' && !e.repeat && run.current.on) { e.preventDefault(); press(true); } if (e.key === 'Escape') finish(); }, up = (e: KeyboardEvent) => { if (e.code === 'Space') press(false); }, hide = () => { press(false); hum.current?.quiet(); }; window.addEventListener('keydown', dn); window.addEventListener('keyup', up); window.addEventListener('blur', hide); return () => { window.removeEventListener('keydown', dn); window.removeEventListener('keyup', up); window.removeEventListener('blur', hide); }; }, [press, finish]);

  const go = () => { wake(); if (room) { line.current?.wire.send('go', { id: pick.id, mins } satisfies Go); begin({ id: pick.id, mins }, true); } else begin({ id: pick.id, mins }, false); };
  const leave = () => { if (state === 'on' || state === 'soon') { run.current.on = true; finish(); return; } router.push(roomId ? `/chats/${roomId}` : '/apps'); };
  const say = ui.waiting ? (ui.phase === 'hold' ? 'Keep holding' : ui.round === 0 ? 'Hold your thumb here' : 'Hold again') : SAY[ui.phase], total = roundsOf(pick, mins);
  return (
    <main ref={root} className={`br is-${state}${flat ? ' is-flat' : ''}`} data-ready={ready}>
      <canvas ref={canvas} className="br-sky" aria-hidden />
      {state === 'on' && <div className="br-touch" role="button" tabIndex={0} aria-label="Hold to breathe in, let go to breathe out" onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); wake(); press(true, e.clientX, e.clientY); }} onPointerUp={() => press(false)} onPointerCancel={() => press(false)} onContextMenu={e => e.preventDefault()} />}
      <header className="br-top"><button type="button" className="br-round" aria-label={state === 'on' ? 'Stop' : 'Close'} onClick={leave}><Ic d={I.x} /></button>
        {state === 'on' ? <span className="br-steps" role="img" aria-label={`Breath ${Math.min(total, ui.round + 1)} of ${total}`}>{Array.from({ length: Math.min(total, 30) }, (_, i) => <i key={i} className={i < ui.round * Math.min(1, 30 / total) ? 'is-on' : ''} />)}</span> : <h1>Breathe</h1>}
        <button type="button" className="br-round" aria-pressed={mute} aria-label={mute ? 'Sound on' : 'Sound off'} onClick={() => setMute(m => !m)}><Ic d={mute ? I.off : I.on} /></button></header>

      {state === 'pick' && <section className="br-pick">
        <div className="br-what"><h2>{pick.name}</h2><p>{pick.for}. In {pick.in}{pick.hold ? `, hold ${pick.hold}` : ''}, out {pick.out}{pick.rest ? `, wait ${pick.rest}` : ''}</p></div>
        <div className="br-kinds" role="radiogroup" aria-label="Which breath">{BREATHS.map(b => <button key={b.id} type="button" role="radio" aria-checked={pick.id === b.id} onClick={() => setPick(b)}>{b.name}</button>)}</div>
        <div className="br-kinds is-mins" role="radiogroup" aria-label="How long">{MINS.map(m => <button key={m} type="button" role="radio" aria-checked={mins === m} onClick={() => setMins(m)}>{m} min</button>)}</div>
        {room && <div className="br-here" aria-label="Here now"><Avatar name={name || 'You'} size={36} id={uid} />{others.map(p => <Avatar key={p.id} name={p.name} size={36} id={p.id} />)}<span>{others.length ? `${others.map(p => p.name).slice(0, 2).join(' and ')}${others.length > 2 ? ` and ${others.length - 2} more` : ''} ${others.length === 1 ? 'is' : 'are'} here` : 'Nobody else is here yet'}</span></div>}
        <button type="button" className="br-go" disabled={!ready} onClick={go}>{room && others.length ? 'Start for everyone' : 'Start'}</button>
        <button type="button" className="br-soft" onClick={() => setAsk(true)}><Ic d={I.people} s={20} />{room ? `Ask ${room.privateWith ? firstName(room.name) : room.name}` : 'Do it with friends'}</button>
      </section>}
      {state === 'soon' && <section className="br-count" role="status"><b key={count}>{Math.max(1, count)}</b><p>Get your thumb ready</p></section>}
      {state === 'on' && <><div className="br-say" role="status"><h2 key={say}>{say}</h2>{!ui.waiting && <b>{ui.left}</b>}</div>
        <div ref={spot} className="br-spot" data-wait={ui.waiting} aria-hidden><i /><i /><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="46" /><circle ref={ring} cx="50" cy="50" r="46" pathLength="1" strokeDasharray="1" strokeDashoffset="1" /></svg><span /></div></>}
      {state === 'end' && <section className="br-pick is-end"><div className="br-what"><h2>You are {height(done.rounds / Math.max(1, total))}</h2><p>{done.rounds} {done.rounds === 1 ? 'breath' : 'breaths'}{room && others.length ? `, ${done.sync}% in time with the room` : ''}. {log.rounds} since you started{log.days.length > 1 ? `, on ${log.days.length} days` : ''}</p></div>
        <button type="button" className="br-go" onClick={go}>Go again</button><button type="button" className="br-soft" onClick={() => setAsk(true)}><Ic d={I.people} s={20} />Do it with friends</button><button type="button" className="br-link" onClick={() => { setState('pick'); if (sky.current) sky.current.up = 0; }}>Pick another breath</button></section>}
      <AskSheet open={ask} onClose={() => setAsk(false)} only={room?.id} onJoin={id => { setAsk(false); router.replace(`/breathe?room=${encodeURIComponent(id)}`); }} />
    </main>
  );
}

/* Send the room a link, then go in and wait for them. */
function AskSheet({ open, onClose, only, onJoin }: { open: boolean; onClose: () => void; only?: string; onJoin: (id: string) => void }) {
  const { rooms, privates } = useRooms(), [busy, setBusy] = useState(''), [bad, setBad] = useState(''), list = [...rooms, ...privates.filter(p => !rooms.some(r => r.id === p.id))].filter(r => !only || r.id === only).slice(0, 12);
  const send = async (id: string) => { setBusy(id); setBad(''); try { await msgs.send(id, { kind: 'text', text: `Come breathe with me for a minute. ${window.location.origin}/breathe?room=${id}` }); onJoin(id); } catch (e) { setBad(errText(e)); } finally { setBusy(''); } };
  return <Sheet open={open} onClose={onClose} title="Breathe together" sub="They get a link in the chat. You go in and wait for them."><div className="br-rooms">{list.map(r => { const o = r.privateWith ? r.members.find(m => m.id !== ME) : null; return <button key={r.id} type="button" disabled={!!busy} onClick={() => void send(r.id)}><Avatar name={o?.name ?? r.name} size={44} id={o?.id} /><span><b>{r.name}</b><small>{r.privateWith ? 'Private chat' : `${r.members.length} people`}</small></span><em>{busy === r.id ? 'Sending' : 'Ask'}</em></button>; })}{!list.length && <p>Make a room first and your friends show up here.</p>}</div>{bad && <p className="br-bad" role="alert">{bad}</p>}</Sheet>;
}

