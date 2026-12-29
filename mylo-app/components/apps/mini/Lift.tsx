'use client';

import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ShareSheet from './ShareSheet';
import Sheet from '@/components/ui/Sheet';
import { tap } from '@/lib/core/spring';
import { BodyPic, BodyPicker } from '@/components/apps/lift/Body';
import { todayIso } from '@/lib/core/dates';
import { useLocal } from '@/lib/core/local';
import { useCelebrate } from '@/components/goals/Tick';
import { useStore } from '@/lib/goals/store';
import { EASIER, PART_NAME, askId, movesFor, partsOf, partsTitle, readAsk, type Kit, type Level, type Part } from '@/lib/apps/body';
import { PLANS, minsOf, nameOf, planOf, stepsOf, useLiftSound, useLiftWeek, useSessions, type Plan, type PlanDay, type Session } from '@/lib/apps/workouts';
import { Btn, I, P, Row, Screen, Seg, Top, Round, useStack } from './kit';
import Figure, { LIFTS, repTime, type Lift as Move } from './Figure';

/* Lift: tap what you want to train and press Start. Time, level and weights are
   remembered and change in one sheet. You follow the figure; the rest starts by itself, then the next move. Beeps for the last three
   seconds so the phone can sit on the floor. What you finish is kept, and you
   can tell your room, or ask them to do the same one with you. */
type S = 'pick' | 'body' | 'plan' | 'move' | 'live' | 'done' | 'week';
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.max(0, Math.round(s)) % 60).padStart(2, '0')}`;
const dayKey = (t: number) => new Date(t).toDateString();
const linkTo = (p: Plan) => `${typeof window === 'undefined' ? 'https://app.staymylo.com' : window.location.origin}/apps/soon/lift?plan=${p.id}`;
const FULL: Part[] = ['shoulders', 'chest', 'arms', 'abs', 'legs', 'hams', 'glutes', 'back'];
const LEVELS: [string, Level][] = [['Easy', 'Easy'], ['Steady', 'Medium'], ['Hard', 'Hard']], KITS: [string, Kit][] = [['Nothing', 'none'], ['Dumbbells', 'bells'], ['A bar', 'bar']];
const levelName = (l: Level) => (l === 'Medium' ? 'Steady' : l);
const TURN = 'M17 2l4 4-4 4M3 11V9a4 4 0 0 1 4-4h14M7 22l-4-4 4-4M21 13v2a4 4 0 0 1-4 4H3', CAL = 'M8 2v4M16 2v4M3 10h18M5 4h14a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z', SHUFFLE = 'M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5';
/* The parts a workout trains, whether you built it or picked a ready-made one. */
export const partsIn = (p: Plan): Part[] => { const a = readAsk(p.id); if (a) return a.parts; const n = new Map<Part, number>(); p.moves.forEach(m => partsOf(m.move).forEach(x => n.set(x, (n.get(x) ?? 0) + 1))); return [...n].sort((x, y) => y[1] - x[1]).slice(0, 4).map(x => x[0]); };
const workLine = (x: { work: number; move: Move }) => (LIFTS[x.move].hold ? `Hold for ${x.work} seconds` : `${x.work} seconds`);

const TILES: [string, Part[]][] = [['Whole body', FULL], ['Abs', ['abs']], ['Legs', ['legs', 'hams']], ['Chest and arms', ['chest', 'arms']], ['Back', ['back', 'traps']], ['Shoulders', ['shoulders']], ['Glutes', ['glutes']], ['Arms', ['arms']]];
const behind = (l: Part[]) => l.every(p => ['hams', 'calves', 'glutes', 'back', 'traps'].includes(p));
/* Monday to Sunday of this week, as day strings. */
function thisWeek() { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return Array.from({ length: 7 }, (_, i) => { const x = new Date(d); x.setDate(d.getDate() + i); return x.toDateString(); }); }

const newSeed = () => 1 + Math.floor(Math.random() * 9998);

export default function Lift() {
  const q = useSearchParams(), asked = planOf(q.get('plan'));
  const nav = useStack<S>(asked ? 'plan' : 'pick');
  const [picked, setPicked] = useState<Part[]>(() => (asked ? readAsk(asked.id)?.parts ?? [] : [])), [back, setBack] = useState(false);
  const [set, setSet] = useLocal<{ mins: number; level: Level; kit: Kit }>('mylo.lift.setup.v1', { mins: 12, level: 'Medium', kit: 'none' });
  const [planId, setPlanId] = useState(asked?.id ?? 'full'), [move, setMove] = useState<Move>('plank'), plan = planOf(planId) ?? PLANS[1];
  const [sessions, setSessions] = useSessions(), [last, setLast] = useState<Session | null>(null), [share, setShare] = useState<'invite' | 'done' | null>(null);
  const week = useMemo(() => thisWeek(), []), inWeek = sessions.filter(s => week.includes(dayKey(s.at)));
  const toggle = (p: Part) => { tap(10); setPicked(l => (l.includes(p) ? l.filter(x => x !== p) : [...l, p])); };
  const build = (parts: Part[], over: Partial<{ mins: number; level: Level; kit: Kit }> = {}, seed = newSeed()) => { const o = { ...set, ...over }; setPicked(parts); setPlanId(askId({ parts, ...o, seed })); };
  const finish = useCallback((s: Session) => { setSessions(x => [...x, s].slice(-400)); setLast(s); nav.tab('done'); }, [setSessions]); // eslint-disable-line react-hooks/exhaustive-deps
  const start = () => { tap(14); nav.go('live'); };
  /* One tap on a part is a workout. If it needs weights, say so instead of an empty list. */
  const open = (p: Part[], over: Partial<{ mins: number; level: Level; kit: Kit }> = {}) => { const kit = over.kit ?? set.kit; build(p, { ...over, kit: movesFor(p, kit).length > 2 ? kit : 'bells' }); nav.go('plan'); };
  const [lifts] = useLiftWeek(), [tune, setTune] = useState(false);
  const parts = partsIn(plan), lastPlan = planOf(sessions[sessions.length - 1]?.plan);

  if (nav.top === 'live') return <Live plan={plan} onQuit={nav.back} onDone={finish} />;
  if (nav.top === 'week') return <Week sessions={sessions} week={week} onBack={nav.back} onStart={(p, mins) => { build(p, { mins }); nav.go('plan'); }} />;

  if (nav.top === 'plan') { const mine = readAsk(plan.id); return (
    <Screen tone="lift">
      <Top title="Your workout" onBack={() => (nav.depth > 1 ? nav.back() : nav.tab('pick'))} right={<Round d={P.users} label="Ask your room to join" onClick={() => setShare('invite')} />} />
      <section className="lb-hero"><span><h1>{plan.title}</h1><p>{minsOf(plan)} minutes, {plan.moves.length + (plan.warm ? 1 : 0) + (plan.cool ? 1 : 0)} moves</p></span><BodyPic parts={parts} back={behind(parts)} /></section>
      {mine && <button type="button" className="lb-tune" onClick={() => setTune(true)}><span>{mine.mins} min</span><span>{levelName(mine.level)}</span><span>{mine.kit === 'none' ? 'No weights' : mine.kit === 'bells' ? 'Dumbbells' : 'A bar'}</span><b>Change</b></button>}
      {plan.warm && <><h2 className="sv-h3">Warm up</h2><Moves list={[plan.warm]} onOpen={m => { setMove(m); nav.go('move'); }} /></>}
      <h2 className="sv-h3">{plan.rounds > 1 ? `The work, ${plan.rounds} rounds` : 'The work'}</h2><Moves list={plan.moves} onOpen={m => { setMove(m); nav.go('move'); }} />
      {plan.cool && <><h2 className="sv-h3">Cool down</h2><Moves list={[plan.cool]} onOpen={m => { setMove(m); nav.go('move'); }} /></>}
      <div className="lb-go"><Btn onClick={start}>Start</Btn></div>
      {mine && <Sheet open={tune} onClose={() => setTune(false)} title="Change it" sub="Mylo remembers this for next time"><div className="lb-tuner">
        <Pick label="How long" items={[8, 12, 20, 30].map(m => [`${m} min`, m])} on={mine.mins} onPick={mins => { setSet({ ...set, mins }); build(mine.parts, { ...mine, mins }, mine.seed); }} />
        <Pick label="How hard" items={LEVELS} on={mine.level} onPick={level => { setSet({ ...set, level }); build(mine.parts, { ...mine, level }, mine.seed); }} />
        <Pick label="What you have" items={KITS.filter(([, k]) => movesFor(mine.parts, k).length > 1)} on={mine.kit} onPick={kit => { setSet({ ...set, kit }); build(mine.parts, { ...mine, kit }, mine.seed); }} />
        <Btn onClick={() => setTune(false)}>Done</Btn><Btn kind="soft" d={SHUFFLE} onClick={() => { tap(10); build(mine.parts, mine); setTune(false); }}>Give me other moves</Btn></div></Sheet>}
      <ShareSheet open={share === 'invite'} onClose={() => setShare(null)} title="Do it together" sub="They get the same workout, ready to start." text={`Doing ${plan.title.toLowerCase()} now, ${minsOf(plan)} minutes. Do it with me: ${linkTo(plan)}`} />
    </Screen>
  ); }

  if (nav.top === 'move') { const g = LIFTS[move], some = partsOf(move, 'soft'); return (
    <Screen tone="lift">
      <Top title={nameOf(move)} onBack={nav.back} />
      <div className="lb-film"><Figure move={move} size={270} /></div>
      <h2 className="sv-h3">How to do it</h2>
      <ol className="lb-how">{g.cues.map((c, i) => <li key={c}><i>{i + 1}</i>{c}</li>)}</ol>
      <h2 className="sv-h3">What it works</h2>
      <section className="lb-works"><BodyPic parts={partsOf(move)} /><BodyPic parts={partsOf(move)} back /><ul><li className="is-on">{partsTitle(partsOf(move))}</li>{some.length > 0 && <li>{partsTitle(some)}, a little</li>}</ul></section>
      <section className="lb-easy"><b>Too hard today?</b><p>{EASIER[move]}</p></section>
      <Btn kind="soft" onClick={nav.back}>Back to my workout</Btn>
    </Screen>
  ); }

  if (nav.top === 'done' && last) return <Done last={last} inWeek={inWeek} onShare={() => setShare('done')} onClose={() => { setPicked([]); nav.tab('pick'); }} sheet={<ShareSheet open={share === 'done'} onClose={() => setShare(null)} title="Share with my room" sub="Only this message is sent." text={`Just finished ${(planOf(last.plan) ?? plan).title.toLowerCase()}, ${mmss(last.secs)}. Your turn: ${linkTo(planOf(last.plan) ?? plan)}`} />} />;

  if (nav.top === 'body') return (
    <Screen tone="lift">
      <Top title="Pick on the body" onBack={nav.back} />
      <BodyPicker picked={picked} back={back} onPick={toggle} onSide={setBack} />
      <div className="lb-side"><button type="button" className="lb-turn" aria-label="Turn it round" onClick={() => setBack(b => !b)}><I d={TURN} size={22} /></button><Seg items={['Front', 'Back']} on={back ? 1 : 0} onPick={i => setBack(i === 1)} /></div>
      <div className="lb-go"><Btn disabled={!picked.length} onClick={() => open(picked)}>{picked.length ? `Train ${partsTitle(picked).toLowerCase()}` : 'Tap one or more parts'}</Btn></div>
    </Screen>
  );

  const day = lifts[week.indexOf(new Date().toDateString())], todo = day && day !== 'rest' && !inWeek.some(x => dayKey(x.at) === new Date().toDateString()) ? day : null;
  return (
    <Screen tone="lift">
      <header className="sv-top"><Round d={P.back} label="Back to apps" href="/apps" /><span className="sv-top-c" /><Round d={CAL} label="My week" onClick={() => nav.go('week')} /></header>
      <h1 className="lb-h1">What are you training?</h1>
      {todo ? <button type="button" className="lb-next" onClick={() => open(todo.parts, { mins: todo.mins })}><BodyPic parts={todo.parts} back={behind(todo.parts)} /><span><small>Today on your plan</small><b>{partsTitle(todo.parts)}</b><em>{todo.mins} min</em></span><I d={P.chev} size={22} /></button>
        : lastPlan && <button type="button" className="lb-next" onClick={() => { setPlanId(lastPlan.id); nav.go('plan'); }}><BodyPic parts={partsIn(lastPlan)} back={behind(partsIn(lastPlan))} /><span><small>Same as last time</small><b>{lastPlan.title}</b><em>{minsOf(lastPlan)} min</em></span><I d={P.chev} size={22} /></button>}
      <div className="lb-grid">{TILES.map(([name, parts]) => <button key={name} type="button" onClick={() => open(parts)}><BodyPic parts={parts} back={behind(parts)} /><b>{name}</b></button>)}</div>
      <button type="button" className="lb-more" onClick={() => { setPicked([]); nav.go('body'); }}><b>Pick on the body instead</b><I d={P.chev} size={20} /></button>
    </Screen>
  );
}

function Pick<V extends string | number | boolean>({ label, items, on, onPick }: { label: string; items: [string, V][]; on: V; onPick: (v: V) => void }) {
  return <section className="lb-pick" role="radiogroup" aria-label={label}><h2>{label}</h2><div>{items.map(([n, v]) => <button key={n} type="button" role="radio" aria-checked={v === on} className={v === on ? 'is-on' : ''} onClick={() => { tap(8); onPick(v); }}>{n}</button>)}</div></section>;
}
const Thumb = ({ move, size = 60 }: { move: Move; size?: number }) => <span className="fig-thumb" style={{ width: size, height: size }}><Figure move={move} size={size * 0.94} still ghost={false} /></span>;
const Moves = ({ list, onOpen }: { list: Plan['moves']; onOpen: (m: Move) => void }) => <div className="lb-moves">{list.map((m, i) => <button key={m.move + i} type="button" onClick={() => onOpen(m.move)}><Thumb move={m.move} size={56} /><span><b>{m.name}</b><small>{workLine(m)}</small></span><I d={P.chev} size={19} /></button>)}</div>;

/* ── Done: what you trained, this week so far, and today's task ────────── */
const TRAIN = /\b(gym|train|training|work ?out|exercise|lift|strength|push.?ups?|abs|legs?)\b/i;
function Done({ last, inWeek, onShare, onClose, sheet }: { last: Session; inWeek: Session[]; onShare: () => void; onClose: () => void; sheet: React.ReactNode }) {
  const p = planOf(last.plan) ?? PLANS[1], parts = partsIn(p), { items, toggle } = useStore(), [ticked, setTicked] = useState(false), cheer = useCelebrate();
  const task = items.find(i => (i.kind === 'task' || i.kind === 'todo') && i.date === todayIso() && TRAIN.test(i.title) && (!i.done || ticked));
  const n = new Map<Part, number>(); inWeek.forEach(s => { const q = planOf(s.plan); if (q) partsIn(q).filter(x => x !== 'traps').forEach(x => n.set(x, (n.get(x) ?? 0) + 1)); });
  const top = [...n].sort((a, b) => b[1] - a[1] || Number(parts.includes(b[0])) - Number(parts.includes(a[0]))).slice(0, 5), most = Math.max(1, ...top.map(t => t[1]));
  const rest = (['legs', 'back', 'abs', 'chest', 'arms', 'shoulders', 'glutes'] as Part[]).filter(x => !parts.includes(x)).sort((a, b) => (n.get(a) ?? 0) - (n.get(b) ?? 0)).slice(0, 2);
  return (
    <Screen tone="lift">
      <header className="lb-donehead"><h1>That is your {parts.length > 3 ? 'workout' : partsTitle(parts).toLowerCase()} done</h1><p>{mmss(last.secs)} of work, {last.moves} {last.moves === 1 ? 'set' : 'sets'}</p></header>
      <div className="lb-two"><BodyPic parts={parts} /><BodyPic parts={parts} back /></div>
      <section className="sv-card is-white lb-weekbars"><b>Your body this week</b>{top.map(([x, k]) => <div key={x}><span>{x === 'back' ? 'Back' : PART_NAME[x]}</span><i><em style={{ width: `${(k / most) * 100}%` }} /></i><small>{k === 1 ? 'Once' : `${k} times`}</small></div>)}</section>
      {task && <button type="button" className="lb-task" disabled={ticked} onClick={() => { tap(14); toggle(task.id); setTicked(true); cheer({}); }}><b>{ticked ? `${task.title}, ticked` : `Tick off ${task.title}`}</b><span>{ticked ? <I d={P.check} size={16} /> : 'Tick it'}</span></button>}
      <div className="lf-cta"><Btn onClick={onShare}>Share with my room</Btn><Btn kind="soft" onClick={onClose}>Done</Btn></div>
      {rest.length > 0 && <p className="lb-tip">Tomorrow: {rest.map(r => (r === 'back' ? 'back' : PART_NAME[r].toLowerCase())).join(' or ')}. Give {parts.length > 2 ? 'the rest' : `your ${partsTitle(parts).toLowerCase()}`} a day off.</p>}
      {sheet}
    </Screen>
  );
}

/* ── My week: what you plan to train, and what you did ─────────────────── */
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], SPLIT: PlanDay[] = [{ parts: ['legs', 'glutes'], mins: 20 }, 'rest', { parts: ['abs'], mins: 12 }, { parts: ['chest', 'arms'], mins: 20 }, 'rest', { parts: ['back', 'traps'], mins: 12 }, 'rest'];
const CHOICES: Part[][] = [['legs', 'glutes'], ['abs'], ['chest', 'arms'], ['back', 'traps'], ['shoulders', 'arms'], FULL];
function Week({ sessions, week, onBack, onStart }: { sessions: Session[]; week: string[]; onBack: () => void; onStart: (p: Part[], mins: number) => void }) {
  const [tab, setTab] = useState(0), [plan, setPlan] = useLiftWeek(), [edit, setEdit] = useState<number | null>(null), today = week.indexOf(new Date().toDateString()), cur = edit === null ? null : plan[edit];
  const put = (d: PlanDay) => { if (edit === null) return; setPlan(Array.from({ length: 7 }, (_, i) => (i === edit ? d : plan[i] ?? null))); setEdit(null); };
  return (
    <Screen tone="lift">
      <Top title="My week" onBack={onBack} />
      <Seg items={['Plan', 'History']} on={tab} onPick={setTab} />
      {tab === 1 ? <History sessions={sessions} week={week} onPick={onBack} /> : <>
        {!plan.some(Boolean) && <section className="lb-easy"><b>No plan yet</b><p>Tap a day to choose what you train, or start with four days on and three off.</p><Btn onClick={() => setPlan(SPLIT)}>Plan it for me</Btn></section>}
        <div className="lb-days">{DAYS.map((d, i) => { const x = plan[i] ?? null, did = sessions.some(s => dayKey(s.at) === week[i]), on = i === today; return (
          <div key={d} className={on ? 'is-today' : ''}><button type="button" onClick={() => setEdit(i)} aria-label={`${d}, ${x === 'rest' ? 'rest' : x ? partsTitle(x.parts) : 'nothing planned'}. Change it`}><span>{d}</span>{x && x !== 'rest' ? <BodyPic parts={x.parts} back={x.parts.includes('back')} /> : <i><I d={x === 'rest' ? P.moon : P.plus} size={19} /></i>}<b>{x === 'rest' ? 'Rest' : x ? partsTitle(x.parts) : <em>Choose</em>}{x && x !== 'rest' && <small>{x.mins} min</small>}</b></button>
            {did ? <span className="lb-did" role="img" aria-label="Done"><I d={P.check} size={16} /></span> : on && x && x !== 'rest' ? <button type="button" className="lb-start" onClick={() => onStart(x.parts, x.mins)}>Start</button> : null}</div>); })}</div>
      </>}
      <Sheet open={edit !== null} onClose={() => setEdit(null)} title={edit === null ? '' : ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][edit]} sub="What do you want to train?">
        <div className="lb-choose">{CHOICES.map(c => <button key={c.join()} type="button" aria-pressed={!!cur && cur !== 'rest' && cur.parts.join() === c.join()} onClick={() => put({ parts: c, mins: cur && cur !== 'rest' ? cur.mins : 12 })}><BodyPic parts={c} back={c.includes('back') && c.length < 4} />{partsTitle(c)}</button>)}</div>
        {cur && cur !== 'rest' && edit !== null && <Pick label="How long" items={[8, 12, 20, 30].map(m => [`${m} min`, m])} on={cur.mins} onPick={mins => put({ ...cur, mins })} />}
        <Btn kind="soft" d={P.moon} onClick={() => put('rest')}>Rest day</Btn>{cur && <Btn kind="soft" onClick={() => put(null)}>Clear it</Btn>}
      </Sheet>
    </Screen>
  );
}

/* ── The session ───────────────────────────────────────────────────────── */
function useBeep() {
  const [on, setOn] = useLiftSound();
  const ctx = useRef<AudioContext | null>(null);
  useEffect(() => () => { void ctx.current?.close().catch(() => {}); }, []);
  const beep = useCallback((hz: number, ms = 120) => {
    if (!on) return;
    try {
      const c = (ctx.current ??= new AudioContext()); void c.resume();
      const o = c.createOscillator(), g = c.createGain(), t = c.currentTime;
      o.type = 'sine'; o.frequency.value = hz; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
      o.connect(g).connect(c.destination); o.start(t); o.stop(t + ms / 1000 + 0.02);
    } catch { /* no sound here */ }
  }, [on]);
  return { beep, on, toggle: () => setOn(!on) };
}

function Live({ plan, onQuit, onDone }: { plan: Plan; onQuit: () => void; onDone: (s: Session) => void }) {
  const steps = useMemo(() => stepsOf(plan), [plan]);
  const [i, setI] = useState(0);
  const [left, setLeft] = useState(steps[0].secs);      // seconds, with fractions so the ring glides
  const [paused, setPaused] = useState(false);
  const [quit, setQuit] = useState(false);
  const done = useRef({ secs: 0, moves: 0, reps: 0 });  // only what was really worked
  const heard = useRef(-1), more = useRef(0);
  const { beep, on, toggle } = useBeep();
  const s = steps[i], stop = paused || quit;
  const works = steps.filter(x => x.kind === 'work').length, nth = steps.slice(0, i + 1).filter(x => x.kind === 'work').length;

  const go = useCallback((to: number, credit = 0) => {
    const cur = steps[i];
    if (cur.kind === 'work' && credit > 2) { done.current.moves += 1; done.current.reps += LIFTS[cur.ex.move].hold ? 0 : Math.round(credit / repTime(cur.ex.move)); }
    heard.current = -1;
    if (to >= steps.length) {
      if (!done.current.moves) { onQuit(); return; }   // skipped it all: nothing to keep
      beep(880, 420); onDone({ plan: plan.id, at: Date.now(), secs: Math.round(done.current.secs), moves: done.current.moves, reps: done.current.reps }); return;
    }
    const n = Math.max(0, to);
    beep(steps[n].kind === 'work' ? 880 : 520, 260); if (navigator.vibrate) navigator.vibrate(steps[n].kind === 'work' ? [40, 40, 40] : 60);
    setI(n); setLeft(steps[n].secs);
  }, [i, steps, beep, onDone, onQuit, plan.id]);

  useEffect(() => {
    if (stop) return;
    const from = performance.now(), had = left, before = done.current.secs; let raf = 0; more.current = 0;
    const tick = (now: number) => {
      const gone = (now - from) / 1000, l = had + more.current - gone;
      done.current.secs = before + Math.min(gone, had);
      const c = Math.ceil(l);
      if (c <= 3 && c >= 1 && c !== heard.current) { heard.current = c; beep(660, 110); }
      if (l <= 0) { setLeft(0); go(i + 1, s.secs); return; }
      setLeft(l); raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [i, stop]); // eslint-disable-line react-hooks/exhaustive-deps

  // Keep the screen on while you train.
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null, off = false;
    const ask = () => { void (navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request('screen').then(l => { if (off) void l.release(); else lock = l; }).catch(() => {}); };
    ask();
    const back = () => { if (document.visibilityState === 'visible') ask(); else setPaused(true); };
    document.addEventListener('visibilitychange', back);
    return () => { off = true; document.removeEventListener('visibilitychange', back); void lock?.release().catch(() => {}); };
  }, []);

  const part = Math.max(0, Math.min(1, left / s.secs)), hold = LIFTS[s.ex.move].hold;
  const word = s.part === 'warm' ? 'Warm up' : s.part === 'cool' ? 'Cool down' : plan.rounds > 1 ? `Round ${s.round} of ${plan.rounds}` : `Move ${nth} of ${works}`;
  return (
    <main className={`screen on-desk sv no-tabs is-lift lf-live lb-live is-${s.kind}`}>
      <header className="lb-livehead">
        <button type="button" className="sv-round" aria-label="Stop the workout" onClick={() => setQuit(true)}><I d={P.x} /></button>
        <div className="lf-bar" aria-hidden>{steps.map((x, k) => x.kind === 'work' && <i key={k}><b style={{ transform: `scaleX(${k < i ? 1 : k === i ? 1 - part : 0})` }} /></i>)}</div>
        <button type="button" className="sv-round" aria-label={on ? 'Sound on' : 'Sound off'} aria-pressed={on} onClick={toggle}><I d={on ? P.vol : P.bellOff} /></button>
      </header>
      <div className="lb-film is-live"><BodyPic parts={partsOf(s.ex.move)} back={partsOf(s.ex.move).every(p => ['hams', 'calves', 'glutes', 'back', 'traps'].includes(p))} /><div key={s.ex.move + s.kind} className="lb-filmin"><Figure move={s.ex.move} size={300} ghost={false} paused={stop} still={s.kind === 'ready'} /></div></div>
      <div className="lf-name"><h2>{s.kind === 'work' ? s.ex.name : s.kind === 'ready' ? 'Get ready' : 'Rest'}</h2><p>{s.kind === 'work' ? word : s.kind === 'ready' ? `First up: ${s.ex.name}` : `Next: ${s.ex.name}`}</p></div>
      <div className="lb-clock" role="timer" aria-live="off">{s.kind === 'ready' ? Math.ceil(left) : mmss(Math.ceil(left))}</div>
      <div className="lb-left" aria-hidden><i style={{ transform: `scaleX(${part})` }} /></div>
      <p className="lb-cue">{s.kind === 'rest' ? 'Breathe in for four, out for four' : LIFTS[s.ex.move].cues[s.kind === 'work' && !hold ? Math.min(2, Math.floor((1 - part) * 3)) : hold && s.kind === 'work' ? 2 : 0]}</p>
      <div className="lf-ctl">
        <button type="button" className="lf-side" aria-label="Go back a move" disabled={i === 0} onClick={() => { let k = i - 1; while (k > 0 && steps[k].kind !== 'work') k--; go(k); }}><I d="M19 20 9 12l10-8zM5 19V5" size={24} /></button>
        <button type="button" className="lf-main" aria-label={paused ? 'Carry on' : 'Pause'} onClick={() => { tap(12); setPaused(p => !p); }}><I d={paused ? P.play : 'M9 5v14M15 5v14'} size={30} /></button>
        {s.kind === 'rest' ? <button type="button" className="lf-side is-text" onClick={() => { if (stop) setLeft(l => l + 15); else more.current += 15; heard.current = -1; }} aria-label="15 more seconds of rest">+15</button> : null}
        <button type="button" className="lf-side" aria-label={s.kind === 'work' ? 'Skip this move' : 'Start now'} onClick={() => go(i + 1, s.secs - left)}><I d="m5 4 10 8-10 8zM19 5v14" size={24} /></button>
      </div>
      <Sheet open={quit} onClose={() => setQuit(false)} title="Stop here?" sub={done.current.moves ? 'What you did so far is kept.' : 'You can start again any time.'}>
        <Btn onClick={() => { setQuit(false); if (done.current.moves) onDone({ plan: plan.id, at: Date.now(), secs: Math.round(done.current.secs), moves: done.current.moves, reps: done.current.reps }); else onQuit(); }}>Stop</Btn>
        <Btn kind="soft" onClick={() => setQuit(false)}>Keep going</Btn>
      </Sheet>
    </main>
  );
}

function History({ sessions, week, onPick }: { sessions: Session[]; week: string[]; onPick: () => void }) {
  const [span, setSpan] = useState(0);
  const now = new Date();
  const bars: [string, number, boolean][] = span === 0
    ? week.map((d, i) => ['MTWTFSS'[i], sessions.filter(s => dayKey(s.at) === d).reduce((a, s) => a + s.secs, 0) / 60, d === now.toDateString()])
    : Array.from({ length: 6 }, (_, k) => { const d = new Date(now.getFullYear(), now.getMonth() - 5 + k, 1); return [d.toLocaleDateString('en-GB', { month: 'short' }), sessions.filter(s => { const x = new Date(s.at); return x.getMonth() === d.getMonth() && x.getFullYear() === d.getFullYear(); }).reduce((a, s) => a + s.secs, 0) / 60, k === 5]; });
  const top = Math.max(1, ...bars.map(b => b[1])), total = bars.reduce((a, b) => a + b[1], 0);
  const byMove = new Map<Move, number>(); sessions.forEach(x => planOf(x.plan)?.moves.forEach(m => byMove.set(m.move, (byMove.get(m.move) ?? 0) + 1)));
  return (
    <>
      {sessions.length ? <>
        <Seg items={['Week', 'Six months']} on={span} onPick={setSpan} />
        <div className="sv-card"><small className="lf-lab">Minutes trained</small><p className="sv-num-l">{Math.round(total)}</p>
          <div className="lf-bars">{bars.map(([l, v, on], k) => <span key={k}><i className={on ? 'is-on' : ''} style={{ height: `${Math.max(4, (v / top) * 100)}%` }} /><small>{l}</small></span>)}</div></div>
        <h2 className="sv-h3">Moves you do most</h2>
        <div className="sv-list">{[...byMove].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([m, n]) => <Row key={m} lead={<Thumb move={m} />} title={nameOf(m)} sub={LIFTS[m].works} right={<b className="lf-secs">{n} {n === 1 ? 'time' : 'times'}</b>} />)}</div>
      </> : <div className="sv-empty"><Figure move="lunge" size={190} ghost={false} /><p>Finish a workout and it shows here.</p><Btn onClick={onPick}>Pick a workout</Btn></div>}
    </>
  );
}
