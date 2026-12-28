'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRooms, ME } from '@/lib/rooms';
import { Avatar } from '@/components/rooms/ui';
import { Btn, Dock, Footer, I, P, Pill, Ring, Row, Screen, Seg, Soon, Stats, Toggle, Top, Round, stamp, useNow, useStack } from './kit';
import Figure, { LIFTS, type Lift as Move } from './Figure';

/* Lift (v3, 37:115): Today, workouts, a workout, the live set, rest, done,
   progress and the room. A figure shows each move and lights up what it works. Your sets are real while you
   try it; nothing is saved yet. */
type Ex = { name: string; move: Move; sets: number; reps: number; kg?: number; secs?: number };
const X = (move: Move, name: string, sets: number, reps: number, o: Partial<Ex> = {}): Ex => ({ move, name, sets, reps, ...o });
const PLANS: { id: string; title: string; move: Move; mins: number; tag: string; moves: Ex[] }[] = [
  { id: 'full', title: 'Full body', move: 'squat', mins: 40, tag: 'All', moves: [X('squat', 'Squats', 3, 15), X('push', 'Push-ups', 3, 12), X('row', 'Bent-over row', 3, 10, { kg: 10 }), X('press', 'Shoulder press', 3, 10, { kg: 8 }), X('plank', 'Plank', 3, 1, { secs: 45 })] },
  { id: 'push', title: 'Chest and shoulders', move: 'push', mins: 30, tag: 'Upper', moves: [X('push', 'Push-ups', 4, 12), X('press', 'Shoulder press', 4, 10, { kg: 8 }), X('plank', 'Plank', 3, 1, { secs: 40 })] },
  { id: 'arms', title: 'Back and arms', move: 'row', mins: 30, tag: 'Upper', moves: [X('row', 'Bent-over row', 4, 10, { kg: 10 }), X('curl', 'Curls', 4, 10, { kg: 8 }), X('push', 'Push-ups', 2, 10)] },
  { id: 'legs', title: 'Legs', move: 'lunge', mins: 35, tag: 'Lower', moves: [X('squat', 'Squats', 4, 15), X('lunge', 'Lunges', 3, 12, { kg: 6 }), X('bridge', 'Glute bridge', 3, 15)] },
  { id: 'core', title: 'Core', move: 'crunch', mins: 15, tag: 'Core', moves: [X('crunch', 'Crunches', 3, 15), X('plank', 'Plank', 3, 1, { secs: 45 }), X('bridge', 'Glute bridge', 3, 12)] }
];
type S = 'today' | 'plans' | 'preview' | 'live' | 'rest' | 'done' | 'progress' | 'room';
type Session = { plan: string; at: number; secs: number; reps: number; volume: number; sets: number };
const TABS: [string, string][] = [[P.home, 'Today'], [P.list, 'Plans'], [P.chart, 'Progress'], [P.users, 'Room']];
const TAB_S: S[] = ['today', 'plans', 'progress', 'room'];
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.max(0, s) % 60).padStart(2, '0')}`;

export default function Lift() {
  const nav = useStack<S>('today');
  const { rooms } = useRooms();
  const room = rooms.find(r => r.members.length > 1) ?? rooms[0];
  const [planId, setPlanId] = useState('full');
  const plan = PLANS.find(p => p.id === planId)!;
  const [filter, setFilter] = useState(0);
  const [sessions, setSessions] = useState<Session[]>([]);
  // Live workout state.
  const [startAt, setStartAt] = useState(0);
  const [mi, setMi] = useState(0);
  const [done, setDone] = useState<number[]>([]);   // sets done per move
  const [reps, setReps] = useState<number[]>([]);
  const [rest, setRest] = useState(45);
  const [tick, setTick] = useState(true);
  const now = useNow();
  const ex = plan.moves[mi];
  useEffect(() => {
    if (nav.top !== 'rest') return;
    if (rest <= 0) { nav.back(); return; }
    const t = setTimeout(() => setRest(r => r - 1), 1000);
    return () => clearTimeout(t);
  }, [nav.top, rest]); // eslint-disable-line react-hooks/exhaustive-deps

  const start = () => { setStartAt(stamp()); setMi(0); setDone(plan.moves.map(() => 0)); setReps(plan.moves.map(m => m.reps)); nav.go('live'); };
  const doneSets = done.reduce((a, b) => a + b, 0);
  const logSet = () => {
    const n = [...done]; n[mi] = Math.min(ex.sets, n[mi] + 1); setDone(n);
    if (n[mi] >= ex.sets && mi === plan.moves.length - 1) { finish(n); return; }
    if (n[mi] >= ex.sets) setMi(mi + 1);
    setRest(45); nav.go('rest');
  };
  const finish = (n = done) => {
    const secs = Math.round((stamp() - startAt) / 1000);
    const r = plan.moves.reduce((a, m, i) => a + n[i] * (m.secs ? 0 : reps[i] ?? m.reps), 0);
    const v = plan.moves.reduce((a, m, i) => a + n[i] * (reps[i] ?? m.reps) * (m.kg ?? 0), 0);
    setSessions(s => [...s, { plan: plan.id, at: stamp(), secs, reps: r, volume: v, sets: n.reduce((a, b) => a + b, 0) }]);
    nav.go('done');
  };
  const last = sessions[sessions.length - 1];
  const weekDone = useMemo(() => { const d = new Set<number>(); sessions.forEach(s => d.add((new Date(s.at).getDay() + 6) % 7)); return d; }, [sessions]);
  const today = (new Date().getDay() + 6) % 7;
  const dock = <Dock items={TABS} on={Math.max(0, TAB_S.indexOf(nav.top))} onTab={i => nav.tab(TAB_S[i])} />;

  if (nav.top === 'plans') {
    const shown = PLANS.filter(p => filter === 0 || p.tag === ['All', 'Upper', 'Lower', 'Core'][filter]);
    return (
      <Screen tone="lift" dock={dock}>
        <Top big title="Workouts" right={<Round d={P.x} label="Close Lift" onClick={nav.back} />} />
        <div className="sv-chips">{['All', 'Upper', 'Lower', 'Core'].map((c, i) => <button key={c} type="button" className={i === filter ? 'is-on' : ''} onClick={() => setFilter(i)}>{c}</button>)}</div>
        <div className="sv-grid2">
          {shown.map(p => (
            <button key={p.id} type="button" className="sv-cardbtn" onClick={() => { setPlanId(p.id); nav.go('preview'); }}>
              <span className="sv-illo is-sm"><Figure move={p.move} size={138} still ghost={false} /></span>
              <b>{p.title}</b><small>{p.mins} min</small>
            </button>
          ))}
        </div>
      </Screen>
    );
  }
  if (nav.top === 'preview') return (
    <Screen tone="lift">
      <Top title="" onBack={nav.back} right={<Round d={P.share} label="Share" />} />
      <div className="sv-illo"><Figure move={plan.move} size={250} /></div>
      <div className="sv-titleblock"><h1 className="sv-h1">{plan.title}</h1>
        <div className="sv-pills"><Pill d={P.timer}>{plan.mins} min</Pill><Pill d={P.dumbbell}>{plan.moves.length} moves</Pill><Pill kind="tone" d={P.flame}>Medium</Pill></div></div>
      <div className="sv-list">{plan.moves.map(m => <Row key={m.name} lead={<span className="fig-thumb"><Figure move={m.move} size={54} still ghost={false} /></span>} title={m.name} sub={`${m.sets} × ${m.secs ? `${m.secs}s` : m.reps} · ${LIFTS[m.move].works}`} />)}</div>
      <Footer><Btn kind="tone" d={P.play} onClick={start}>Start workout</Btn></Footer>
    </Screen>
  );
  if (nav.top === 'live') {
    const setNo = Math.min(ex.sets, done[mi] + 1);
    return (
      <Screen tone="lift">
        <Top title={plan.title} sub={mmss(Math.round((now - startAt) / 1000))} close onBack={nav.back} />
        <div className="sv-segbar">{plan.moves.map((m, i) => <i key={i}><b style={{ width: `${(done[i] / m.sets) * 100}%` }} /></i>)}</div>
        <div className="sv-illo is-live"><Figure key={ex.move} move={ex.move} size={270} /><Pill kind="dark">Set {setNo} of {ex.sets}</Pill></div>
        <div className="sv-namerow"><div><h2 className="sv-h2">{ex.name}</h2><small className="c-3">{LIFTS[ex.move].works}{ex.kg ? ` · ${ex.kg} kg each hand` : ''}</small></div>
          {!ex.secs && <span className="sv-step"><button type="button" aria-label="Fewer reps" onClick={() => setReps(r => r.map((x, i) => i === mi ? Math.max(1, x - 1) : x))}><I d={P.minus} size={16} /></button><b>{reps[mi]}</b><small>reps</small><button type="button" aria-label="More reps" onClick={() => setReps(r => r.map((x, i) => i === mi ? x + 1 : x))}><I d={P.plus} size={16} /></button></span>}
        </div>
        <ol className="fig-cues">{LIFTS[ex.move].cues.map((c, i) => <li key={c}><i>{i + 1}</i>{c}</li>)}</ol>
        <div className="sv-sets">{Array.from({ length: ex.sets }, (_, i) => {
          const st = i < done[mi] ? 'done' : i === done[mi] ? 'now' : '';
          return <div key={i} className={`sv-set is-${st || 'next'}`}><span>{i + 1}</span><b>{ex.secs ? `${ex.secs} sec` : `${reps[mi]} reps`}</b>{st === 'done' ? <span className="sv-tick"><I d={P.check} size={15} /></span> : st === 'now' ? <Pill kind="tone">Now</Pill> : null}</div>;
        })}</div>
        <Footer><Btn kind="tone" d={P.check} onClick={logSet}>{ex.secs ? 'Held it' : 'Log set'}</Btn></Footer>
      </Screen>
    );
  }
  if (nav.top === 'rest') {
    const next = done[mi] >= ex.sets ? plan.moves[mi + 1] : ex;
    return (
      <Screen tone="lift">
        <Top title="Rest" close onBack={nav.back} />
        <div className="sv-center"><Ring pct={rest / 45} size={250} stroke={14}><b className="sv-num-xl">{mmss(rest)}</b><small className="c-3">Breathe</small></Ring></div>
        <div className="sv-grid2"><Btn kind="soft" onClick={() => setRest(r => Math.max(5, r - 15))}>- 15s</Btn><Btn kind="soft" onClick={() => setRest(r => r + 15)}>+ 15s</Btn></div>
        {next && <div className="sv-card is-white"><Row lead={<span className="fig-thumb"><Figure move={next.move} size={54} still ghost={false} /></span>} title={`Next: ${next.name}`} sub={`${next.sets} × ${next.secs ? `${next.secs}s` : next.reps}`} /></div>}
        <Footer><Btn onClick={nav.back}>Skip rest</Btn></Footer>
      </Screen>
    );
  }
  if (nav.top === 'done' && last) return (
    <Screen tone="lift">
      <Top title="" close onBack={() => nav.tab('today')} right={<Round d={P.share} label="Share" />} />
      <div className="sv-illo"><Figure move={plan.move} size={220} ghost={false} /><Pill kind="solid" d={P.flame}>{weekDone.size} day{weekDone.size === 1 ? '' : 's'} this week</Pill></div>
      <div className="sv-titleblock is-c"><h1 className="sv-h1">Workout done</h1><p className="c-3">{PLANS.find(p => p.id === last.plan)?.title} · Today</p></div>
      <div className="sv-grid2">
        <div className="sv-cell"><small>Time</small><b>{mmss(last.secs)}</b></div><div className="sv-cell"><small>Sets</small><b>{last.sets}</b></div>
        <div className="sv-cell"><small>Reps</small><b>{last.reps}</b></div><div className="sv-cell"><small>Volume</small><b>{last.volume.toLocaleString()} kg</b></div>
      </div>
      {room && <div className="sv-card"><Row lead={<span className="sv-tile is-white"><I d={P.users} size={20} /></span>} title={`Tick ${room.name}`} right={<Toggle on={tick} onChange={setTick} label="Tick my room" />} /></div>}
      <Footer><Btn onClick={() => nav.tab('today')}>Done</Btn></Footer>
    </Screen>
  );
  if (nav.top === 'progress') {
    const vol = sessions.reduce((a, s) => a + s.volume, 0);
    const days = [0, 1, 2, 3, 4, 5, 6].map(d => sessions.filter(s => (new Date(s.at).getDay() + 6) % 7 === d).reduce((a, s) => a + s.sets, 0));
    const top = Math.max(1, ...days);
    return (
      <Screen tone="lift" dock={dock}>
        <Top big title="Progress" right={<Round d={P.x} label="Close Lift" onClick={nav.back} />} />
        <Seg items={['Week', 'Month', 'Year']} on={0} onPick={() => {}} />
        <div className="sv-dark">
          <small>Sets this week</small><p className="sv-num-l">{doneSets || sessions.reduce((a, s) => a + s.sets, 0)}<em>{vol ? ` · ${vol.toLocaleString()} kg` : ''}</em></p>
          <div className="sv-bars">{days.map((v, i) => <span key={i}><i className={i === today ? 'is-on' : ''} style={{ height: `${Math.max(6, (v / top) * 90)}px` }} /><small>{'MTWTFSS'[i]}</small></span>)}</div>
        </div>
        <h2 className="sv-h3">Best sets</h2>
        {sessions.length ? (
          <div className="sv-card is-white sv-list">{[...new Map(sessions.flatMap(x => PLANS.find(p => p.id === x.plan)?.moves ?? []).map(m => [m.name, m] as const)).values()].map(m => <Row key={m.name} lead={<span className="fig-thumb"><Figure move={m.move} size={54} still ghost={false} /></span>} title={m.name} right={<b className="sv-tone-t">{m.secs ? `${m.secs}s` : `${m.reps} reps`}</b>} />)}</div>
        ) : <div className="sv-empty"><Figure move="lunge" size={170} still ghost={false} /><p>Finish a workout and your best sets show here.</p><Btn kind="tone" onClick={() => nav.tab('plans')}>Pick a workout</Btn></div>}
      </Screen>
    );
  }
  if (nav.top === 'room') {
    const people = room?.members ?? [];
    const trained = (id: string) => id === ME && weekDone.has(today) && tick;
    return (
      <Screen tone="lift" dock={dock}>
        <Top big kicker="Room" title={room?.name ?? 'Your room'} right={<Round d={P.x} label="Close Lift" onClick={nav.back} />} />
        {people.length ? <>
          <div className="sv-dark is-row"><Ring pct={people.filter(p => trained(p.id)).length / people.length} size={76} stroke={8} track="#2E2E36"><b className="c-w">{people.filter(p => trained(p.id)).length}/{people.length}</b></Ring><div><b className="c-w">Trained today</b><small>Only ticks are shared</small></div></div>
          <h2 className="sv-h3">Today</h2>
          <div className="sv-card is-white sv-list">{people.map(p => <Row key={p.id} lead={<Avatar name={p.name} size={40} id={p.id === ME ? undefined : p.id} me={p.id === ME} />} title={p.id === ME ? 'You' : p.name} right={trained(p.id) ? <Pill kind="tone" d={P.check}>Trained</Pill> : <Pill>Not yet</Pill>} />)}</div>
        </> : <div className="sv-empty"><p>Join a room with friends and you&apos;ll see who trained today.</p></div>}
      </Screen>
    );
  }
  // Today
  return (
    <Screen tone="lift" dock={dock}>
      <Top big kicker={new Date().toLocaleDateString('en-GB', { weekday: 'long' })} title="Lift" right={<Round d={P.x} label="Close Lift" onClick={nav.back} />} />
      <div className="sv-dark">
        <div className="sv-hero-row"><div><Pill kind="dark">Today</Pill><h2 className="sv-h2 c-w">{plan.title}</h2><small>{plan.moves.length} moves · {plan.mins} min</small></div><Figure move={plan.move} size={150} ghost={false} /></div>
        <Btn kind="tone" d={P.play} onClick={() => nav.go('preview')}>Start workout</Btn>
      </div>
      <div className="sv-card is-white">
        <div className="sv-rowsb"><b>This week</b><Pill kind="tone" d={P.flame}>{weekDone.size} of 4 days</Pill></div>
        <div className="sv-week">{'MTWTFSS'.split('').map((d, i) => <span key={i} className={weekDone.has(i) ? 'is-done' : i === today ? 'is-today' : ''}><i>{weekDone.has(i) && <I d={P.check} size={14} />}</i><small>{d}</small></span>)}</div>
      </div>
      <h2 className="sv-h3">This week</h2>
      <div className="sv-card"><Stats items={[['Workouts', String(sessions.length)], ['Volume', sessions.reduce((a, s) => a + s.volume, 0).toLocaleString(), 'kg'], ['Time', mmss(sessions.reduce((a, s) => a + s.secs, 0))]]} /></div>
      <Soon />
    </Screen>
  );
}
