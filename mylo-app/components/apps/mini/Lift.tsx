'use client';

import { useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ME, errText, msgs, useRooms } from '@/lib/rooms';
import { Avatar } from '@/components/rooms/ui';
import Sheet from '@/components/ui/Sheet';
import { tap } from '@/lib/core/spring';
import { PLANS, TAGS, minsOf, nameOf, planOf, stepsOf, useLiftSound, useSessions, type Plan, type Session } from '@/lib/apps/workouts';
import { Btn, Dock, I, P, Pill, Row, Screen, Seg, Top, Round, useStack } from './kit';
import Figure, { LIFTS, repTime, type Lift as Move } from './Figure';

/* Lift: pick a workout and follow the figure. The ring round it counts the move
   down, the rest starts by itself, then the next move. Beeps for the last three
   seconds so the phone can sit on the floor. What you finish is kept, and you
   can tell your room, or ask them to do the same one with you. */
type S = 'today' | 'plans' | 'preview' | 'live' | 'done' | 'progress';
const TABS: [string, string][] = [[P.home, 'Today'], [P.dumbbell, 'Workouts'], [P.chart, 'Progress']];
const TAB_S: S[] = ['today', 'plans', 'progress'];
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.max(0, Math.round(s)) % 60).padStart(2, '0')}`;
const dayKey = (t: number) => new Date(t).toDateString();
const linkTo = (p: Plan) => `${typeof window === 'undefined' ? 'https://app.staymylo.com' : window.location.origin}/apps/soon/lift?plan=${p.id}`;

/* Monday to Sunday of this week, as day strings. */
function thisWeek() { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return Array.from({ length: 7 }, (_, i) => { const x = new Date(d); x.setDate(d.getDate() + i); return x.toDateString(); }); }

export default function Lift({ preview = false, onLocked }: { preview?: boolean; onLocked?: () => void }) {
  const q = useSearchParams();
  const asked = planOf(q.get('plan'));
  const nav = useStack<S>(asked ? 'preview' : 'today');
  const [planId, setPlanId] = useState(asked?.id ?? 'full');
  const plan = planOf(planId)!;
  const [tag, setTag] = useState<(typeof TAGS)[number]>('All');
  const [sessions, setSessions] = useSessions();
  const [last, setLast] = useState<Session | null>(null);
  const [share, setShare] = useState<'invite' | 'done' | null>(null);
  const week = useMemo(thisWeek, []);
  const inWeek = sessions.filter(s => week.includes(dayKey(s.at)));
  const days = new Set(inWeek.map(s => dayKey(s.at)));
  const today = new Date().toDateString();
  // A different one each day, never the one you just did.
  const pick = useMemo(() => { const l = sessions[sessions.length - 1]?.plan; const list = PLANS.filter(p => p.id !== l); return list[Math.floor(Date.now() / 864e5) % list.length]; }, [sessions]);
  const open = (p: Plan) => { setPlanId(p.id); nav.go('preview'); };
  const start = () => { if (preview) { onLocked?.(); return; } tap(14); nav.go('live'); };
  const finish = useCallback((s: Session) => { setSessions(x => [...x, s].slice(-400)); setLast(s); nav.tab('done'); }, [setSessions]); // eslint-disable-line react-hooks/exhaustive-deps
  const dock = <Dock items={TABS} on={Math.max(0, TAB_S.indexOf(nav.top))} onTab={i => nav.tab(TAB_S[i])} />;
  const close = <Round d={P.x} label="Close Lift" href="/apps" />;

  if (nav.top === 'live') return <Live plan={plan} onQuit={nav.back} onDone={finish} />;

  if (nav.top === 'plans') return (
    <Screen tone="lift" dock={dock}>
      <Top big title="Workouts" right={close} />
      <div className="sv-chips" role="radiogroup" aria-label="Kind of workout">{TAGS.map(t => <button key={t} type="button" role="radio" aria-checked={t === tag} className={t === tag ? 'is-on' : ''} onClick={() => setTag(t)}>{t}</button>)}</div>
      <div className="lf-list">{PLANS.filter(p => tag === 'All' || p.tag === tag).map(p => <PlanRow key={p.id} p={p} onOpen={() => open(p)} />)}</div>
    </Screen>
  );

  if (nav.top === 'preview') return (
    <Screen tone="lift">
      <Top title="" onBack={nav.back} right={<Round d={P.users} label="Ask your room to join" onClick={() => setShare('invite')} />} />
      <div className="lf-stage"><Figure move={plan.move} size={250} /></div>
      <div className="sv-titleblock"><h1 className="sv-h1">{plan.title}</h1><p className="lf-about">{plan.about}</p>
        <div className="sv-pills"><Pill d={P.timer}>{minsOf(plan)} min</Pill><Pill>{plan.rounds === 1 ? '1 round' : `${plan.rounds} rounds`}</Pill><Pill kind="tone" d={P.flame}>{plan.level}</Pill><Pill>{plan.kit ?? 'No kit'}</Pill></div></div>
      <div className="sv-list">{plan.moves.map(m => <Row key={m.move} lead={<Thumb move={m.move} />} title={m.name} sub={LIFTS[m.move].works} right={<b className="lf-secs">{m.work}s</b>} />)}</div>
      <div className="lf-cta"><Btn d={P.play} onClick={start}>Start</Btn><Btn kind="soft" d={P.users} onClick={() => setShare('invite')}>Do it with your room</Btn></div>
      <ShareSheet open={share === 'invite'} onClose={() => setShare(null)} title="Do it together" sub="They get the same workout, ready to start." text={`Doing ${plan.title} now, ${minsOf(plan)} minutes. Do it with me: ${linkTo(plan)}`} />
    </Screen>
  );

  if (nav.top === 'done' && last) { const p = planOf(last.plan)!; return (
    <Screen tone="lift">
      <Top title="" close onBack={() => nav.tab('today')} />
      <div className="lf-stage"><Figure move={p.move} size={220} ghost={false} /></div>
      <div className="sv-titleblock is-c"><h1 className="sv-h1">Workout done</h1><p className="lf-about">{p.title}. That&rsquo;s {days.size} {days.size === 1 ? 'day' : 'days'} this week.</p></div>
      <div className="lf-three"><div><small>Time</small><b>{mmss(last.secs)}</b></div><div><small>Moves</small><b>{last.moves}</b></div><div><small>Reps, about</small><b>{last.reps}</b></div></div>
      <div className="lf-cta"><Btn onClick={() => setShare('done')} d={P.users}>Tell your room</Btn><Btn kind="soft" onClick={() => nav.tab('today')}>Done</Btn></div>
      <ShareSheet open={share === 'done'} onClose={() => setShare(null)} title="Tell your room" sub="Only this message is sent." text={`Just finished ${p.title}, ${mmss(last.secs)}. Your turn: ${linkTo(p)}`} />
    </Screen>
  ); }

  if (nav.top === 'progress') return <Progress sessions={sessions} week={week} dock={dock} close={close} onPick={() => nav.tab('plans')} />;

  return (
    <Screen tone="lift" dock={dock}>
      <Top big kicker={new Date().toLocaleDateString('en-GB', { weekday: 'long' })} title="Lift" right={close} />
      <button type="button" className="lf-hero" onClick={() => open(pick)}>
        <span className="lf-hero-t"><small>{days.has(today) ? 'One more?' : 'Today'}</small><b>{pick.title}</b><span>{minsOf(pick)} min, {pick.level.toLowerCase()}</span><i><I d={P.play} size={16} />Start</i></span>
        <Figure move={pick.move} size={178} ghost={false} />
      </button>
      <div className="sv-card">
        <div className="sv-rowsb"><b>This week</b><Pill kind="tone" d={P.flame}>{days.size} {days.size === 1 ? 'day' : 'days'}</Pill></div>
        <div className="sv-week lf-week">{week.map((d, i) => <span key={d} className={days.has(d) ? 'is-done' : d === today ? 'is-today' : ''}><i>{days.has(d) && <I d={P.check} size={15} />}</i><small>{'MTWTFSS'[i]}</small></span>)}</div>
      </div>
      <div className="sv-rowsb"><h2 className="sv-h3">Pick a workout</h2><button type="button" className="sv-link" onClick={() => nav.tab('plans')}>See all {PLANS.length}</button></div>
      <div className="lf-list">{PLANS.filter(p => p.id !== pick.id).slice(0, 4).map(p => <PlanRow key={p.id} p={p} onOpen={() => open(p)} />)}</div>
    </Screen>
  );
}

const Thumb = ({ move, size = 60 }: { move: Move; size?: number }) => <span className="fig-thumb" style={{ width: size, height: size }}><Figure move={move} size={size * 0.94} still ghost={false} /></span>;
const PlanRow = ({ p, onOpen }: { p: Plan; onOpen: () => void }) => (
  <button type="button" className="lf-plan" onClick={onOpen}><Thumb move={p.move} size={76} /><span><b>{p.title}</b><small>{p.about}</small><em>{minsOf(p)} min · {p.level}{p.kit ? ` · ${p.kit}` : ''}</em></span><I d={P.chev} size={20} /></button>
);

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

  const R = 150, C = 2 * Math.PI * R, part = Math.max(0, Math.min(1, left / s.secs));
  const hold = LIFTS[s.ex.move].hold, reps = s.kind === 'work' && !hold ? Math.floor((s.secs - left) / repTime(s.ex.move)) : 0;
  const word = s.kind === 'ready' ? 'Get ready' : s.kind === 'rest' ? 'Rest' : plan.rounds > 1 ? `Round ${s.round} of ${plan.rounds}` : `Move ${nth} of ${works}`;
  return (
    <main className={`screen on-desk sv no-tabs is-lift lf-live is-${s.kind}`}>
      <header className="sv-top">
        <button type="button" className="sv-round" aria-label="Stop the workout" onClick={() => setQuit(true)}><I d={P.x} /></button>
        <div className="sv-top-c"><p className="sv-top-title">{plan.title}</p><p className="sv-top-sub">{word}</p></div>
        <button type="button" className="sv-round" aria-label={on ? 'Sound on' : 'Sound off'} aria-pressed={on} onClick={toggle}><I d={on ? P.vol : P.bellOff} /></button>
      </header>
      <div className="lf-bar" aria-hidden>{steps.map((x, k) => x.kind === 'work' && <i key={k}><b style={{ transform: `scaleX(${k < i ? 1 : k === i ? 1 - part : 0})` }} /></i>)}</div>

      <div className="lf-ring">
        <svg viewBox="0 0 320 320" aria-hidden><circle cx="160" cy="160" r={R} className="lf-ring-t" /><circle cx="160" cy="160" r={R} className="lf-ring-f" strokeDasharray={`${part * C} ${C}`} transform="rotate(-90 160 160)" /></svg>
        <div key={s.ex.move + s.kind} className="lf-ring-in"><Figure move={s.ex.move} size={232} ghost={false} paused={stop} still={s.kind === 'ready'} /></div>
      </div>

      <div className="lf-now" role="timer" aria-live="off"><b>{left > 60 ? mmss(left) : Math.ceil(left)}</b><span>seconds</span></div>
      <div className="lf-name"><h2>{s.kind === 'rest' ? `Next: ${s.ex.name}` : s.ex.name}</h2><p>{s.kind === 'work' ? (hold ? 'Hold it, keep breathing' : `About ${reps} done. Follow the figure.`) : LIFTS[s.ex.move].cues[0]}</p></div>
      {s.kind === 'work' && <ol className="fig-cues lf-cues">{LIFTS[s.ex.move].cues.map((c, k) => <li key={c}><i>{k + 1}</i>{c}</li>)}</ol>}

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

/* ── Telling a room, only when you ask ─────────────────────────────────── */
function ShareSheet({ open, onClose, title, sub, text }: { open: boolean; onClose: () => void; title: string; sub: string; text: string }) {
  const { rooms } = useRooms();
  const [sent, setSent] = useState<string[]>([]);
  const [msg, setMsg] = useState('');
  const send = async (id: string) => { try { await msgs.send(id, { kind: 'text', text }); setSent(x => [...x, id]); tap(12); } catch (e) { setMsg(errText(e)); } };
  return (
    <Sheet open={open} onClose={onClose} title={title} sub={sub}>
      <p className="lf-quote">{text}</p>
      <div className="sv-list">{rooms.slice(0, 8).map(r => { const other = r.privateWith ? r.members.find(m => m.id !== ME) : null; return (
        <Row key={r.id} lead={<Avatar name={other?.name ?? r.name} size={42} id={other?.id} />} title={r.name} sub={r.privateWith ? 'Private chat' : `${r.members.length} people`}
             right={<button type="button" className={`sv-pill ${sent.includes(r.id) ? 'is-green' : 'is-solid'}`} disabled={sent.includes(r.id)} onClick={() => void send(r.id)}>{sent.includes(r.id) ? <><I d={P.check} size={13} />Sent</> : 'Send'}</button>} />); })}
        {!rooms.length && <p className="sv-note">Make a room and your friends show up here.</p>}</div>
      {msg && <p className="sv-note" role="status">{msg}</p>}
      <Btn kind="soft" d={P.share} onClick={() => { if (navigator.share) void navigator.share({ text }).catch(() => {}); else void navigator.clipboard?.writeText(text).then(() => setMsg('Copied')); }}>Share somewhere else</Btn>
    </Sheet>
  );
}

function Progress({ sessions, week, dock, close, onPick }: { sessions: Session[]; week: string[]; dock: React.ReactNode; close: React.ReactNode; onPick: () => void }) {
  const [span, setSpan] = useState(0);
  const now = new Date();
  const bars: [string, number, boolean][] = span === 0
    ? week.map((d, i) => ['MTWTFSS'[i], sessions.filter(s => dayKey(s.at) === d).reduce((a, s) => a + s.secs, 0) / 60, d === now.toDateString()])
    : Array.from({ length: 6 }, (_, k) => { const d = new Date(now.getFullYear(), now.getMonth() - 5 + k, 1); return [d.toLocaleDateString('en-GB', { month: 'short' }), sessions.filter(s => { const x = new Date(s.at); return x.getMonth() === d.getMonth() && x.getFullYear() === d.getFullYear(); }).reduce((a, s) => a + s.secs, 0) / 60, k === 5]; });
  const top = Math.max(1, ...bars.map(b => b[1])), total = bars.reduce((a, b) => a + b[1], 0);
  const byMove = new Map<Move, number>(); sessions.forEach(s => planOf(s.plan)?.moves.forEach(m => byMove.set(m.move, (byMove.get(m.move) ?? 0) + 1)));
  return (
    <Screen tone="lift" dock={dock}>
      <Top big title="Progress" right={close} />
      {sessions.length ? <>
        <Seg items={['Week', 'Six months']} on={span} onPick={setSpan} />
        <div className="sv-card"><small className="lf-lab">Minutes trained</small><p className="sv-num-l">{Math.round(total)}</p>
          <div className="lf-bars">{bars.map(([l, v, on], k) => <span key={k}><i className={on ? 'is-on' : ''} style={{ height: `${Math.max(4, (v / top) * 100)}%` }} /><small>{l}</small></span>)}</div></div>
        <h2 className="sv-h3">Moves you do most</h2>
        <div className="sv-list">{[...byMove].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([m, n]) => <Row key={m} lead={<Thumb move={m} />} title={nameOf(m)} sub={LIFTS[m].works} right={<b className="lf-secs">{n} {n === 1 ? 'time' : 'times'}</b>} />)}</div>
      </> : <div className="sv-empty"><Figure move="lunge" size={190} ghost={false} /><p>Finish a workout and it shows here.</p><Btn onClick={onPick}>Pick a workout</Btn></div>}
    </Screen>
  );
}
