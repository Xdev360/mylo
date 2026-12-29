'use client';

import '@/styles/world.css';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ME, errText, useRooms } from '@/lib/rooms';
import { strideShare } from '@/lib/apps/subs';
import { useLook } from '@/lib/mylo';
import Mylo from '@/components/mylo/Mylo';
import Sheet from '@/components/ui/Sheet';
import Sticker from '@/components/motion/Sticker';
import BadgeStage from '@/components/motion/BadgeStage';
import StandBoard from '@/components/motion/StandBoard';
import Count from '@/components/motion/Count';
import { tap } from '@/lib/core/spring';
import { between, clock, pace, route, useStride, useStrideBadges, weekStart, type Outing, type Pt } from '@/lib/apps/stride';
import { Btn, Dock, I, P, Ring, Row, Screen, Seg, Stats, Tile, Top, Round, useStack } from './kit';

/* Stride: go for a run or a walk and the phone keeps the distance, the pace
   and the line you took. Your Mylo runs with you. The board puts your room on
   bars to stand on, from the weekly total each person chooses to share, and
   the badges come from what you really did. */
type S = 'home' | 'live' | 'done' | 'one' | 'board' | 'badges';
const TABS: [string, string][] = [[P.run, 'Run'], [P.chart, 'Board'], [P.sparkle, 'Badges']];
const TAB_S: S[] = ['home', 'board', 'badges'];
const wkOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const one = (n: number) => n.toFixed(1), two = (n: number) => n.toFixed(2);

/* The road: hills, trees and ground slide past at their own speeds. */
function Road({ on, fast, small }: { on: boolean; fast?: boolean; small?: boolean }) {
  const [look] = useLook();
  const [night] = useState(() => { const h = new Date().getHours(); return h >= 19 || h < 6; });
  return (
    <div className={`rd${on ? ' is-on' : ''}${fast ? ' is-fast' : ''}${night ? ' is-night' : ''}${small ? ' is-small' : ''}`} aria-hidden>
      <span className="rd-orb" /><span className="rd-l rd-hills" /><span className="rd-l rd-trees" /><span className="rd-l rd-bush" /><span className="rd-l rd-way" />
      <span className="rd-shade" /><span className="rd-mylo"><Mylo look={{ ...look, face: on ? 'laugh' : look.face }} shadow={false} /></span>
      {on && <span className="rd-puffs"><i /><i /><i /></span>}
    </div>
  );
}
function Line({ pts, h = 190, live }: { pts: Pt[]; h?: number; live?: boolean }) {
  const r = useMemo(() => route(pts, 350, h), [pts, h]);
  return (
    <svg className="st-line" viewBox={`0 0 350 ${h}`} role="img" aria-label="The way you went">
      <defs><pattern id="st-dots" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.300" fill="currentColor" opacity=".16" /></pattern></defs>
      <rect width="350" height={h} fill="url(#st-dots)" />
      {pts.length > 1 && <><path d={r.d} className="st-line-b" /><path d={r.d} className={`st-line-a${live ? '' : ' is-draw'}`} pathLength={1} /><circle cx={r.start[0]} cy={r.start[1]} r="6" className="st-from" /></>}
      <g style={{ transform: `translate(${r.end[0]}px, ${r.end[1]}px)` }} className="st-to">{live && <circle r="16" className="st-ping" />}<circle r="8" /></g>
    </svg>
  );
}

/* Listens to the phone's location while you are out. */
function useRecorder() {
  const [state, setState] = useState<'off' | 'on' | 'paused'>('off');
  const [err, setErr] = useState('');
  const [v, setV] = useState<{ km: number; secs: number; pts: Pt[]; splits: number[]; gps: boolean; now: number }>({ km: 0, secs: 0, pts: [], splits: [], gps: false, now: 0 });
  const r = useRef({ km: 0, base: 0, from: 0, pts: [] as Pt[], splits: [] as number[], last: null as Pt | null, now: 0, gps: false, at: '' });
  const secs = () => r.current.base + (r.current.from ? (Date.now() - r.current.from) / 1000 : 0);
  const push = useCallback(() => { const c = r.current; setV({ km: c.km, secs: c.base + (c.from ? (Date.now() - c.from) / 1000 : 0), pts: c.pts, splits: c.splits, gps: c.gps, now: c.now }); }, []);
  useEffect(() => {
    if (state !== 'on') return;
    const c = r.current; c.from = Date.now(); c.last = null;
    let lock: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } };
    const awake = () => { if (document.visibilityState === 'visible') nav.wakeLock?.request('screen').then(l => { lock = l; }).catch(() => {}); };
    awake(); document.addEventListener('visibilitychange', awake);
    const id = nav.geolocation.watchPosition(p => {
      if (p.coords.accuracy > 40) return;
      const t = secs(), pt: Pt = [p.coords.latitude, p.coords.longitude, Math.round(t)];
      c.gps = true; setErr('');
      if (!c.last) { c.last = pt; c.pts = [...c.pts, pt]; push(); return; }
      const d = between(c.last, pt), dt = Math.max(1, t - c.last[2]);
      // Too small to be a step, or too fast to be on foot: the signal wobbling.
      if (d * 1000 < Math.max(4, p.coords.accuracy * 0.25) || (d / dt) * 3600 > 36) return;
      const was = Math.floor(c.km); c.km += d; c.now = (d / dt) * 3600; c.last = pt; c.pts = [...c.pts, pt];
      if (Math.floor(c.km) > was) { c.splits = [...c.splits, Math.round(t - c.splits.reduce((a, b) => a + b, 0))]; tap(40); }
      push();
    }, e => setErr(e.code === 1 ? 'Mylo needs your location to measure this. Turn it on for this site, then try again.' : 'Looking for a signal. Step outside if you can.'), { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 });
    const tick = setInterval(push, 1000);
    return () => { nav.geolocation.clearWatch(id); clearInterval(tick); document.removeEventListener('visibilitychange', awake); void lock?.release().catch(() => {}); c.base = c.base + (Date.now() - c.from) / 1000; c.from = 0; push(); };
  }, [state, push]);
  return {
    state, err, ...v,
    start: () => { r.current = { km: 0, base: 0, from: 0, pts: [], splits: [], last: null, now: 0, gps: false, at: new Date().toISOString() }; setErr(typeof navigator !== 'undefined' && 'geolocation' in navigator ? '' : 'This phone can\u2019t share its location with Mylo.'); if ('geolocation' in navigator) setState('on'); push(); },
    pause: () => setState('paused'), resume: () => setState('on'),
    stop: () => { setState('off'); return r.current; }
  };
}

export default function Stride() {
  const nav = useStack<S>('home');
  const [st, setSt] = useStride();
  const rec = useRecorder();
  const { rooms, snap, signedOut } = useRooms();
  const [kind, setKind] = useState<'run' | 'walk'>('run');
  const [last, setLast] = useState<Outing | null>(null);
  const [goal, setGoal] = useState(false); const [quit, setQuit] = useState(false); const [del, setDel] = useState(false);
  const [roomAt, setRoomAt] = useState<string | null>(null); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState('');
  const badges = useStrideBadges(st.outings);
  const [fresh, setFresh] = useState<string[]>([]);
  const mon = weekStart(), wk = wkOf(mon);
  const week = st.outings.filter(o => new Date(o.at) >= mon), weekKm = week.reduce((n, o) => n + o.km, 0);
  const dock = <Dock items={TABS} on={Math.max(0, TAB_S.indexOf(nav.top))} onTab={i => { tap(); nav.tab(TAB_S[i]); }} />;
  const close = <Round d={P.x} label="Close Stride" href="/apps" />;
  const say = (t: string) => { setMsg(t); setTimeout(() => setMsg(''), 2200); };

  const finish = () => {
    const c = rec.stop(); setQuit(false);
    const secs = Math.round(c.base + (c.from ? (Date.now() - c.from) / 1000 : 0));
    if (c.km < 0.05) { nav.tab('home'); say('Too short to keep'); return; }
    const o: Outing = { id: `o${Date.now().toString(36)}`, kind, at: c.at, secs, km: Math.round(c.km * 1000) / 1000, pts: c.pts.length > 400 ? c.pts.filter((_, i) => i % Math.ceil(c.pts.length / 400) === 0 || i === c.pts.length - 1) : c.pts, splits: c.splits };
    setFresh(badges.filter(b => !b.earned).map(b => b.id));
    setSt(s => ({ ...s, outings: [o, ...s.outings] })); setLast(o); nav.tab('done'); tap(30);
  };

  if (nav.top === 'live') return (
    <Screen tone="stride">
      <Road on={rec.state === 'on'} fast={kind === 'run'} />
      <div className="st-live">
        <p className="st-tag">{rec.state === 'paused' ? 'Paused' : rec.gps ? (kind === 'run' ? 'Running' : 'Walking') : 'Finding you'}</p>
        <p className="st-big"><Count to={rec.km} fmt={two} /><em>km</em></p>
        <div className="st-three"><span><b>{clock(rec.secs)}</b><small>Time</small></span><span><b>{pace(rec.secs, rec.km)}</b><small>Per km</small></span><span><b>{one(rec.state === 'on' ? rec.now : 0)}</b><small>km an hour</small></span></div>
        {rec.err ? <p className="st-err" role="alert">{rec.err}</p> : <Line pts={rec.pts} h={150} live />}
      </div>
      <div className="rsb-cta st-ctl">
        {rec.state === 'on' ? <button type="button" className="st-pause" aria-label="Pause" onClick={() => { tap(14); rec.pause(); }}><svg viewBox="0 0 24 24" width="30" height="30" fill="currentColor"><rect x="5" y="4" width="5" height="16" rx="2" /><rect x="14" y="4" width="5" height="16" rx="2" /></svg></button>
          : <><Btn kind="tone" d={P.play} onClick={rec.resume}>Keep going</Btn><Btn kind="soft" onClick={() => (rec.km < 0.05 ? setQuit(true) : finish())}>Finish</Btn></>}
      </div>
      <Sheet open={quit} onClose={() => setQuit(false)} title="Stop here?" sub="It is too short to keep, so nothing will be saved."><Btn onClick={finish}>Stop</Btn><Btn kind="soft" onClick={() => { setQuit(false); rec.resume(); }}>Keep going</Btn></Sheet>
    </Screen>
  );
  if ((nav.top === 'done' || nav.top === 'one') && last) {
    const won = nav.top === 'done' ? badges.filter(b => b.earned && fresh.includes(b.id)) : [];
    return (
      <Screen tone="stride">
        <Top title={last.kind === 'run' ? 'Run' : 'Walk'} sub={new Date(last.at).toLocaleString('en-GB', { weekday: 'long', hour: 'numeric', minute: '2-digit' })} onBack={() => nav.tab('home')} />
        <p className="st-big is-c"><Count to={last.km} fmt={two} /><em>km</em></p>
        <div className="sv-card is-flush"><Line pts={last.pts} /><div className="st-pad"><Stats items={[['Time', clock(last.secs)], ['Per km', pace(last.secs, last.km)], ['Speed', one(last.km / Math.max(1, last.secs) * 3600), 'km/h']]} /></div></div>
        {won.length > 0 && <div className="st-won">{won.map((b, i) => <div key={b.id} style={{ ['--i' as string]: i }}><Sticker id={b.id} /><b>{b.title}</b><small>{b.line}</small></div>)}</div>}
        {last.splits.length > 0 && <div className="sv-card"><b>Each kilometre</b><div className="st-splits">{last.splits.map((s, i) => <span key={i}><small>{i + 1}</small><i><em style={{ transform: `scaleX(${Math.min(...last.splits) / s})`, ['--i' as string]: i }} /></i><b>{clock(s)}</b></span>)}</div></div>}
        <div className="rsb-cta">{nav.top === 'done' ? <Btn onClick={() => nav.tab(won.length ? 'badges' : 'home')}>{won.length ? 'See my badges' : 'Done'}</Btn> : <button type="button" className="sv-link is-red" onClick={() => setDel(true)}>Delete this</button>}</div>
        <Sheet open={del} onClose={() => setDel(false)} title="Delete this one?" sub="It comes off your week and can't be brought back."><Btn onClick={() => { setDel(false); setSt(s => ({ ...s, outings: s.outings.filter(o => o.id !== last.id) })); nav.tab('home'); }}>Delete</Btn><Btn kind="soft" onClick={() => setDel(false)}>Keep it</Btn></Sheet>
      </Screen>
    );
  }
  if (nav.top === 'board') {
    const room = rooms.find(r => r.id === roomAt) ?? rooms.find(r => r.members.length > 1) ?? rooms[0];
    const rowsNow = (room ? snap.stride[room.id] ?? [] : []).filter(r => r.wk === wk);
    const shared = rowsNow.find(r => r.id === ME);
    const list = (room?.members ?? [{ id: ME, name: 'You' }]).map(m => { const r = rowsNow.find(x => x.id === m.id), km = m.id === ME ? weekKm : r?.km ?? 0; return { id: m.id, name: m.id === ME ? 'You' : m.name.split(' ')[0], value: km, label: m.id === ME || r ? `${one(km)} km` : 'Not shared', me: m.id === ME }; })
      .sort((a, b) => b.value - a.value || (a.label === 'Not shared' ? 1 : 0) - (b.label === 'Not shared' ? 1 : 0));
    const at = list.findIndex(x => x.me), up = at > 0 ? list[at - 1] : null;
    const stale = !shared || Math.abs(shared.km - weekKm) > 0.05;
    return (
      <Screen tone="stride" dock={dock}>
        <Top big title="Board" right={close} />
        <p className="st-sub">{up && up.value > weekKm ? `You're ${at + 1} of ${list.length}, ${one(up.value - weekKm)} km behind ${up.name}` : list.length > 1 && weekKm > 0 ? 'You are out in front' : 'This week, by distance'}</p>
        {rooms.length > 1 && <div className="sv-chips">{rooms.map(r => <button key={r.id} type="button" className={r.id === room?.id ? 'is-on' : ''} onClick={() => setRoomAt(r.id)}>{r.name}</button>)}</div>}
        <StandBoard list={list} />
        {room && !signedOut ? <div className="sv-card"><Row lead={<Tile d={P.users} kind="white" />} title={stale ? 'Put your week on the board' : 'Your week is on the board'} sub={`${room.name} sees ${one(weekKm)} km, never your route`} right={stale ? <button type="button" className="sv-pill is-solid" disabled={busy} onClick={async () => { setBusy(true); try { await strideShare(room.id, wk, weekKm, week.length); tap(14); say('You are on the board'); } catch (e) { say(errText(e)); } finally { setBusy(false); } }}>Share</button> : <I d={P.check} size={20} />} /></div>
          : <p className="sv-note is-c">Join a room and race the people in it.</p>}
        {msg && <p className="sv-toast" role="status">{msg}</p>}
      </Screen>
    );
  }
  if (nav.top === 'badges') return (
    <Screen tone="stride" dock={dock}>
      <span className="st-x">{close}</span>
      <BadgeStage badges={badges} worn={st.worn && badges.some(b => b.id === st.worn && b.earned) ? st.worn : null} onWear={id => setSt(s => ({ ...s, worn: id }))} />
    </Screen>
  );
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(mon); d.setDate(d.getDate() + i); const k = wkOf(d); return { l: 'MTWTFSS'[i], km: week.filter(o => wkOf(new Date(o.at)) === k).reduce((n, o) => n + o.km, 0), today: k === wkOf(new Date()) }; });
  const maxDay = Math.max(1, ...days.map(d => d.km));
  return (
    <Screen tone="stride" dock={dock}>
      <Top big title="Stride" right={close} />
      <div className="st-hero"><Road on={false} small /><div className="st-hero-t"><small>This week</small><b><Count to={weekKm} fmt={one} /><em>of {st.km} km</em></b></div><Ring pct={weekKm / Math.max(1, st.km)} size={60} stroke={8} track="rgba(255,255,255,.28)" /></div>
      <Seg items={['Run', 'Walk']} on={kind === 'run' ? 0 : 1} onPick={i => { tap(); setKind(i ? 'walk' : 'run'); }} />
      <button type="button" className="st-go" onClick={() => { tap(24); rec.start(); nav.go('live'); }}><I d={kind === 'run' ? P.run : P.walk} size={26} />Start {kind === 'run' ? 'running' : 'walking'}</button>
      <div className="sv-card"><div className="sv-rowsb"><b>Your week</b><button type="button" className="sv-pill" onClick={() => setGoal(true)}>Goal {st.km} km</button></div>
        <div className="st-days">{days.map((d, i) => <span key={i} className={d.today ? 'is-today' : ''}><i><em style={{ transform: `scaleY(${d.km ? Math.max(0.12, d.km / maxDay) : 0})`, ['--i' as string]: i }} /></i><small>{d.l}</small></span>)}</div></div>
      {st.outings.length > 0 ? <><h2 className="sv-h3">Times out</h2><div className="sv-card sv-list">{st.outings.slice(0, 12).map(o => <Row key={o.id} lead={<Tile d={o.kind === 'run' ? P.run : P.walk} />} title={`${two(o.km)} km`} sub={`${new Date(o.at).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })} · ${clock(o.secs)}`} right={<I d={P.chev} size={18} />} onClick={() => { setLast(o); nav.go('one'); }} />)}</div></>
        : <p className="sv-note is-c">Your runs and walks will show here.</p>}
      <Sheet open={goal} onClose={() => setGoal(false)} title="Weekly goal" sub="How far you want to go each week.">
        <div className="sv-stepper is-big"><button type="button" className="sv-round" aria-label="Less" onClick={() => { tap(); setSt(s => ({ ...s, km: Math.max(1, s.km - 1) })); }}><I d={P.minus} /></button><b className="sv-num-l"><Count to={st.km} /><em>km</em></b><button type="button" className="sv-round" aria-label="More" onClick={() => { tap(); setSt(s => ({ ...s, km: Math.min(200, s.km + 1) })); }}><I d={P.plus} /></button></div>
        <Btn onClick={() => setGoal(false)}>Done</Btn>
      </Sheet>
      {msg && <p className="sv-toast" role="status">{msg}</p>}
    </Screen>
  );
}
