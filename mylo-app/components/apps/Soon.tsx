'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import '@/styles/soon.css';
import { useRooms, ME, isAdmin, type Room } from '@/lib/rooms';
import { Avatar } from '../rooms/ui';
import { Head } from './ui';

/* Coming soon: Resub, Lift, Stride and Wake. Each screen works as a real
   preview with your own rooms and what you type, so you can feel how it
   will run. Nothing is saved, sent or charged until it opens. */

export type SoonId = 'resub' | 'lift' | 'stride' | 'wake';
export const SOON: { id: SoonId; title: string; sub: string; tone: string; icon: string }[] = [
  { id: 'resub', title: 'Resub', sub: 'Split a subscription with your room', tone: 'violet', icon: 'M3 7h18M3 12h18M7 17h10M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z' },
  { id: 'lift', title: 'Lift', sub: 'Gym sessions, sets and PRs', tone: 'orange', icon: 'M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11' },
  { id: 'stride', title: 'Stride', sub: 'Your runs, with Strava', tone: 'green', icon: 'M13 4a1.5 1.5 0 1 0 3 0 1.5 1.5 0 0 0-3 0M7 21l3-6 3 2v4M10 15l2-6 4 3 3-1M8 10l4-1' },
  { id: 'wake', title: 'Wake', sub: 'An alarm you can\u2019t snooze', tone: 'blue', icon: 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4l2 2M5 3L2 6M22 6l-3-3' }
];

export function SoonIcon({ id, size = 44 }: { id: SoonId; size?: number }) {
  const s = SOON.find(x => x.id === id)!;
  return (
    <span className={`sn-ico is-${s.tone}`} style={{ width: size, height: size }} aria-hidden>
      <svg width={size * 0.5} height={size * 0.5} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={s.icon} /></svg>
    </span>
  );
}

const I = ({ d, size = 20 }: { d: string; size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
);
const ICON = {
  check: 'M20 6L9 17l-5-5', copy: 'M9 9h10v10H9zM5 15V5h10', lock: 'M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14',
  bell: 'M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M13.7 21a2 2 0 0 1-3.4 0', camera: 'M3 7h4l2-3h6l2 3h4v13H3zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  steps: 'M4 16c0-3 2-4 2-7s2-4 4-4 2 2 1 5-2 4-2 6M14 20c0-2 1-3 1-5s2-3 3-3 2 2 1 4-1 3-1 4', type: 'M4 7V4h16v3M9 20h6M12 4v16', math: 'M5 8h6M8 5v6M14 7h5M14 16h5M14 19h5M5 16l5 5M10 16l-5 5',
  shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z', timer: 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4M9 2h6', trophy: 'M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0zM17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3'
};

function Soon({ id, children }: { id: SoonId; children: React.ReactNode }) {
  const s = SOON.find(x => x.id === id)!;
  return (
    <main className="screen on-desk sn">
      <Head title={s.title} fallback="/apps" />
      <section className={`sn-hero is-${s.tone}`}>
        <SoonIcon id={id} size={56} />
        <div><p className="sn-chip">Coming soon</p><h1 className="sn-h1">{s.sub}</h1></div>
      </section>
      {children}
      <p className="sn-foot">This is a preview. Try it out: nothing here is saved, sent or charged yet.</p>
    </main>
  );
}

const naira = (n: number) => `\u20a6${Math.round(n).toLocaleString('en-NG')}`;

/* ── Resub ──────────────────────────────────────────────────────────────── */
export function Resub() {
  const { rooms } = useRooms();
  const groups = rooms.filter(r => r.members.length > 1);
  const [roomId, setRoomId] = useState<string | null>(null);
  const room: Room | undefined = groups.find(r => r.id === roomId) ?? groups[0];
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [cycle, setCycle] = useState<'Monthly' | 'Every 3 months' | 'Yearly'>('Monthly');
  const [inSet, setIn] = useState<Set<string> | null>(null);
  const people = room?.members ?? [];
  const chosen = inSet ?? new Set(people.map(p => p.id));
  const total = Number(price.replace(/[^\d.]/g, '')) || 0;
  const share = chosen.size ? total / chosen.size : 0;
  const [bank, setBank] = useState(''); const [acct, setAcct] = useState(''); const [acctName, setAcctName] = useState('');
  const [view, setView] = useState<'admin' | 'member'>('admin');
  const [paid, setPaid] = useState<Set<string>>(new Set());
  const [copied, setCopied] = useState(false);
  const admin = room ? isAdmin(room) : false;
  const label = name.trim() || 'Your subscription';
  const due = useMemo(() => { const d = new Date(); d.setDate(d.getDate() + (cycle === 'Monthly' ? 30 : cycle === 'Yearly' ? 365 : 90)); return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }); }, [cycle]);
  const toggle = (id: string) => { const n = new Set(chosen); if (n.has(id)) n.delete(id); else n.add(id); setIn(n); };

  return (
    <Soon id="resub">
      <ol className="sn-how">
        <li><b>The room admin sets it up.</b> Pick the subscription, the price and who is in.</li>
        <li><b>Mylo splits it.</b> Everyone sees their share and the admin&apos;s account to pay into.</li>
        <li><b>Everyone pays, the admin subscribes.</b> Paid people get the shared login; Mylo reminds the rest before it renews.</li>
      </ol>

      <div className="sn-seg" role="tablist">
        <button type="button" role="tab" aria-selected={view === 'admin'} className={view === 'admin' ? 'is-on' : ''} onClick={() => setView('admin')}>Admin sets it up</button>
        <button type="button" role="tab" aria-selected={view === 'member'} className={view === 'member' ? 'is-on' : ''} onClick={() => setView('member')}>What members see</button>
      </div>

      {view === 'admin' ? (
        <>
          <section className="sn-card">
            <h2 className="sn-h2">Which room</h2>
            {groups.length ? (
              <div className="sn-chips">{groups.map(r => <button key={r.id} type="button" className={r.id === room?.id ? 'is-on' : ''} onClick={() => { setRoomId(r.id); setIn(null); }}>{r.name}</button>)}</div>
            ) : <p className="sn-muted">Join or make a room with friends first; Resub lives inside a room.</p>}
            {room && !admin && <p className="sn-muted">Only {room.name}&apos;s admin can set up a Resub there. You&apos;d see it as a member.</p>}
          </section>
          <section className="sn-card">
            <h2 className="sn-h2">The subscription</h2>
            <label className="sn-field"><span>Name</span><input value={name} onChange={e => setName(e.target.value)} placeholder="A streaming or music plan" maxLength={40} /></label>
            <div className="sn-row2">
              <label className="sn-field"><span>Total price</span><input inputMode="decimal" value={price} onChange={e => setPrice(e.target.value)} placeholder={'\u20a68,500'} /></label>
              <label className="sn-field"><span>Renews</span>
                <select value={cycle} onChange={e => setCycle(e.target.value as typeof cycle)}><option>Monthly</option><option>Every 3 months</option><option>Yearly</option></select>
              </label>
            </div>
          </section>
          <section className="sn-card">
            <div className="sn-h2row"><h2 className="sn-h2">Who&apos;s in</h2><span className="sn-pill">{chosen.size} people</span></div>
            <div className="sn-people">
              {people.map(p => (
                <button key={p.id} type="button" className={`sn-person${chosen.has(p.id) ? ' is-on' : ''}`} onClick={() => toggle(p.id)} aria-pressed={chosen.has(p.id)}>
                  <Avatar name={p.name} size={36} id={p.id === ME ? undefined : p.id} me={p.id === ME} />
                  <span className="sn-person-n">{p.id === ME ? 'You' : p.name.split(' ')[0]}</span>
                  <span className="sn-person-a">{chosen.has(p.id) ? naira(share) : 'Out'}</span>
                </button>
              ))}
            </div>
            <div className="sn-split">
              <span>Each person pays</span><b>{total ? naira(share) : '\u20a60'}</b>
              <small>{total ? `${naira(total)} \u00f7 ${chosen.size || 1}, ${cycle.toLowerCase()}` : 'Add a price to see the split'}</small>
            </div>
          </section>
          <section className="sn-card">
            <h2 className="sn-h2">Where they pay</h2>
            <p className="sn-muted">Members pay into your account; you pay for the subscription. Only people in the Resub see this.</p>
            <label className="sn-field"><span>Bank</span><input value={bank} onChange={e => setBank(e.target.value)} placeholder="Bank name" /></label>
            <label className="sn-field"><span>Account number</span><input inputMode="numeric" value={acct} onChange={e => setAcct(e.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="10 digits" /></label>
            <label className="sn-field"><span>Account name</span><input value={acctName} onChange={e => setAcctName(e.target.value)} placeholder="Name on the account" /></label>
          </section>
          <section className="sn-card">
            <h2 className="sn-h2">Shared login</h2>
            <p className="sn-muted">Add the login for the plan here. Members only see it after you confirm they paid, and it hides again if they don&apos;t pay next time. Check the plan allows sharing first.</p>
            <div className="sn-locked"><I d={ICON.lock} /> Email and password, hidden until paid</div>
          </section>
          <button type="button" className="sn-cta" disabled>Start the Resub · coming soon</button>
        </>
      ) : (
        <>
          <section className="sn-card sn-due">
            <p className="sn-k">{label}</p>
            <p className="sn-big">{total ? naira(share) : '\u20a60'}</p>
            <p className="sn-muted">Your share, due before it renews on {due}</p>
            <div className="sn-pay">
              <div><small>Pay to</small><b>{acctName || 'Admin\u2019s account name'}</b><span>{bank || 'Bank'} · {acct || '0000000000'}</span></div>
              <button type="button" onClick={() => { void navigator.clipboard?.writeText(acct).catch(() => {}); setCopied(true); setTimeout(() => setCopied(false), 1500); }} disabled={!acct}>
                <I d={copied ? ICON.check : ICON.copy} size={18} />{copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <button type="button" className="sn-cta" onClick={() => setPaid(p => new Set(p).add(ME))} disabled={paid.has(ME)}>{paid.has(ME) ? 'Sent. Waiting for the admin to confirm' : 'I\u2019ve paid my share'}</button>
          </section>
          <section className="sn-card">
            <div className="sn-h2row"><h2 className="sn-h2">Who&apos;s paid</h2><span className="sn-pill">{paid.size} of {chosen.size}</span></div>
            <div className="sn-bar"><span style={{ width: `${chosen.size ? (paid.size / chosen.size) * 100 : 0}%` }} /></div>
            {people.filter(p => chosen.has(p.id)).map(p => (
              <div key={p.id} className="sn-line">
                <Avatar name={p.name} size={32} id={p.id === ME ? undefined : p.id} me={p.id === ME} />
                <span className="sn-grow">{p.id === ME ? 'You' : p.name}</span>
                <span className={`sn-state${paid.has(p.id) ? ' is-paid' : ''}`}>{paid.has(p.id) ? 'Paid' : 'Not yet'}</span>
              </div>
            ))}
          </section>
          <section className="sn-card">
            <h2 className="sn-h2">Shared login</h2>
            <div className="sn-locked"><I d={ICON.lock} /> {paid.has(ME) ? 'Opens when the admin confirms your payment' : 'Pay your share to see the login'}</div>
          </section>
        </>
      )}
    </Soon>
  );
}

/* ── Lift ───────────────────────────────────────────────────────────────── */
const SPLITS = ['Push', 'Pull', 'Legs', 'Full body', 'Upper', 'Cardio'] as const;
const MOVES: Record<string, string[]> = {
  Push: ['Bench press', 'Overhead press', 'Incline dumbbell', 'Dips', 'Tricep pushdown'],
  Pull: ['Deadlift', 'Pull-up', 'Barbell row', 'Lat pulldown', 'Bicep curl'],
  Legs: ['Squat', 'Leg press', 'Romanian deadlift', 'Lunges', 'Calf raise'],
  'Full body': ['Squat', 'Bench press', 'Barbell row', 'Overhead press', 'Plank'],
  Upper: ['Bench press', 'Pull-up', 'Overhead press', 'Barbell row', 'Curl'],
  Cardio: ['Treadmill', 'Rowing', 'Bike', 'Stair climber', 'Jump rope']
};
type Set1 = { reps: number; kg: number; done: boolean };
export function Lift() {
  const [split, setSplit] = useState<typeof SPLITS[number]>('Push');
  const [moves, setMoves] = useState<{ name: string; sets: Set1[] }[]>([]);
  const [rest, setRest] = useState(0);
  const [checkIn, setCheckIn] = useState(false);
  useEffect(() => { if (rest <= 0) return; const t = setTimeout(() => setRest(r => r - 1), 1000); return () => clearTimeout(t); }, [rest]);
  const add = (n: string) => setMoves(m => (m.some(x => x.name === n) ? m : [...m, { name: n, sets: [{ reps: 10, kg: 20, done: false }] }]));
  const edit = (mi: number, si: number, p: Partial<Set1>) => setMoves(m => m.map((x, i) => (i !== mi ? x : { ...x, sets: x.sets.map((s, j) => (j !== si ? s : { ...s, ...p })) })));
  const volume = moves.reduce((a, m) => a + m.sets.filter(s => s.done).reduce((b, s) => b + s.reps * s.kg, 0), 0);
  const doneSets = moves.reduce((a, m) => a + m.sets.filter(s => s.done).length, 0);
  const days = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  const today = (new Date().getDay() + 6) % 7;

  return (
    <Soon id="lift">
      <section className="sn-card">
        <div className="sn-h2row"><h2 className="sn-h2">This week</h2><span className="sn-pill">{checkIn ? 1 : 0} gym day{checkIn ? '' : 's'}</span></div>
        <div className="sn-week">{days.map((d, i) => <span key={i} className={`${i === today ? 'is-today' : ''}${i === today && checkIn ? ' is-done' : ''}`}><small>{d}</small>{i === today && checkIn ? <I d={ICON.check} size={16} /> : null}</span>)}</div>
        <button type="button" className={`sn-cta${checkIn ? ' is-soft' : ''}`} onClick={() => setCheckIn(true)}>
          <I d={ICON.camera} size={18} />{checkIn ? 'Checked in. Your room sees it' : 'Check in at the gym'}
        </button>
        <p className="sn-muted">A quick photo at the gym counts as your check-in, like ticking a task. Gym friends in your room see who trained today.</p>
      </section>

      <section className="sn-card">
        <h2 className="sn-h2">Today&apos;s session</h2>
        <div className="sn-chips">{SPLITS.map(s => <button key={s} type="button" className={s === split ? 'is-on' : ''} onClick={() => setSplit(s)}>{s}</button>)}</div>
        <div className="sn-adds">{MOVES[split].map(n => <button key={n} type="button" onClick={() => add(n)} disabled={moves.some(x => x.name === n)}><I d={ICON.plus} size={14} />{n}</button>)}</div>
        {moves.length === 0 && <p className="sn-muted">Tap a move to add it. Log each set as you go.</p>}
        {moves.map((m, mi) => (
          <div key={m.name} className="sn-move">
            <div className="sn-h2row"><b>{m.name}</b><button type="button" className="sn-x" onClick={() => setMoves(x => x.filter((_, i) => i !== mi))} aria-label={`Remove ${m.name}`}><I d={ICON.minus} size={16} /></button></div>
            {m.sets.map((s, si) => (
              <div key={si} className={`sn-set${s.done ? ' is-done' : ''}`}>
                <span className="sn-set-n">{si + 1}</span>
                <Step v={s.kg} unit="kg" step={2.5} onChange={kg => edit(mi, si, { kg })} />
                <Step v={s.reps} unit="reps" step={1} onChange={reps => edit(mi, si, { reps })} />
                <button type="button" className="sn-tick" aria-pressed={s.done} aria-label="Set done" onClick={() => { edit(mi, si, { done: !s.done }); if (!s.done) setRest(90); }}><I d={ICON.check} size={16} /></button>
              </div>
            ))}
            <button type="button" className="sn-addset" onClick={() => setMoves(x => x.map((y, i) => (i !== mi ? y : { ...y, sets: [...y.sets, { ...y.sets[y.sets.length - 1], done: false }] })))}>Add set</button>
          </div>
        ))}
        {rest > 0 && <div className="sn-rest"><I d={ICON.timer} size={18} />Rest {Math.floor(rest / 60)}:{String(rest % 60).padStart(2, '0')}<button type="button" onClick={() => setRest(0)}>Skip</button></div>}
      </section>

      <section className="sn-stats">
        <div><b>{doneSets}</b><small>sets done</small></div>
        <div><b>{volume.toLocaleString()}</b><small>kg lifted</small></div>
        <div><b>{moves.length}</b><small>moves</small></div>
      </section>
      <section className="sn-card">
        <div className="sn-h2row"><h2 className="sn-h2">Personal records</h2><I d={ICON.trophy} /></div>
        <p className="sn-muted">Your best lift on each move shows here, and Mylo cheers when you beat it.</p>
      </section>
    </Soon>
  );
}
function Step({ v, unit, step, onChange }: { v: number; unit: string; step: number; onChange: (n: number) => void }) {
  return (
    <span className="sn-step">
      <button type="button" aria-label={`Less ${unit}`} onClick={() => onChange(Math.max(0, v - step))}><I d={ICON.minus} size={14} /></button>
      <b>{v}</b><small>{unit}</small>
      <button type="button" aria-label={`More ${unit}`} onClick={() => onChange(v + step)}><I d={ICON.plus} size={14} /></button>
    </span>
  );
}

/* ── Stride (runs from Strava) ──────────────────────────────────────────── */
export function Stride() {
  const [target, setTarget] = useState(15);
  const [share, setShare] = useState(true);
  return (
    <Soon id="stride">
      <section className="sn-card sn-strava">
        <h2 className="sn-h2">Run with Strava, see it in Mylo</h2>
        <p className="sn-muted">Record your runs in Strava like you already do. Connect once and every run shows up here: distance, pace and your week, in Mylo&apos;s own look.</p>
        <button type="button" className="sn-strava-btn" disabled aria-label="Connect with Strava, coming soon">
          Connect with Strava
        </button>
        <p className="sn-soon-line">Coming soon. You&apos;ll need a free Strava account.</p>
      </section>
      <section className="sn-card">
        <div className="sn-h2row"><h2 className="sn-h2">Your week</h2><span className="sn-pill">Goal {target} km</span></div>
        <div className="sn-ringrow">
          <svg viewBox="0 0 120 120" width="120" height="120" aria-hidden>
            <circle cx="60" cy="60" r="50" fill="none" stroke="var(--surface-2)" strokeWidth="12" />
            <circle cx="60" cy="60" r="50" fill="none" stroke="#1FA463" strokeWidth="12" strokeLinecap="round" strokeDasharray="0 400" transform="rotate(-90 60 60)" />
          </svg>
          <div className="sn-ring-text"><b>0</b><small>of {target} km</small></div>
        </div>
        <label className="sn-field"><span>Weekly goal: {target} km</span><input type="range" min={5} max={80} step={1} value={target} onChange={e => setTarget(Number(e.target.value))} /></label>
      </section>
      <section className="sn-stats">
        <div><b>--</b><small>avg pace</small></div>
        <div><b>--</b><small>longest run</small></div>
        <div><b>0</b><small>runs</small></div>
      </section>
      <section className="sn-card">
        <h2 className="sn-h2">Your runs</h2>
        <p className="sn-muted">Runs from Strava land here with a map, splits and how they count toward your goals.</p>
      </section>
      <section className="sn-card">
        <h2 className="sn-h2">What your room sees</h2>
        <p className="sn-muted">Strava&apos;s rules keep your run data just for you. Your room only sees a tick that you ran today, if you turn this on.</p>
        <label className="sn-toggle"><span>Tick &ldquo;Ran today&rdquo; in my rooms</span><input type="checkbox" checked={share} onChange={e => setShare(e.target.checked)} /></label>
      </section>
      <p className="sn-powered">Powered by Strava</p>
    </Soon>
  );
}

/* ── Wake ───────────────────────────────────────────────────────────────── */
const MISSIONS = [
  { id: 'photo', label: 'Photo of a spot', sub: 'Snap the same spot you set (sink, kettle) to stop it', icon: ICON.camera },
  { id: 'steps', label: 'Walk 40 steps', sub: 'Out of bed and moving before it stops', icon: ICON.steps },
  { id: 'type', label: 'Type a sentence', sub: 'Type a line exactly, no mistakes', icon: ICON.type },
  { id: 'math', label: 'Solve 3 sums', sub: 'Wakes your brain up', icon: ICON.math }
] as const;
export function Wake() {
  const [time, setTime] = useState('06:00');
  const [days, setDays] = useState<Set<number>>(new Set([0, 1, 2, 3, 4]));
  const [mission, setMission] = useState<typeof MISSIONS[number]['id']>('math');
  const [noSnooze, setNoSnooze] = useState(true);
  const [lockOff, setLockOff] = useState(true);
  const [tell, setTell] = useState(true);
  const [trying, setTrying] = useState(false);
  const D = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  const [h, m] = time.split(':').map(Number);
  const now = new Date(); const at = new Date(); at.setHours(h, m, 0, 0); if (at <= now) at.setDate(at.getDate() + 1);
  const mins = Math.round((at.getTime() - now.getTime()) / 60000);
  return (
    <Soon id="wake">
      <section className="sn-card sn-alarm">
        <label className="sn-time"><span className="sr-only">Alarm time</span><input type="time" value={time} onChange={e => setTime(e.target.value)} /></label>
        <p className="sn-muted">Rings in {Math.floor(mins / 60)} h {mins % 60} min</p>
        <div className="sn-days">{D.map((d, i) => <button key={i} type="button" aria-pressed={days.has(i)} className={days.has(i) ? 'is-on' : ''} onClick={() => setDays(s => { const n = new Set(s); if (n.has(i)) n.delete(i); else n.add(i); return n; })}>{d}</button>)}</div>
      </section>
      <section className="sn-card">
        <h2 className="sn-h2">To turn it off</h2>
        <div className="sn-missions">
          {MISSIONS.map(x => (
            <button key={x.id} type="button" className={`sn-mission${mission === x.id ? ' is-on' : ''}`} onClick={() => setMission(x.id)} aria-pressed={mission === x.id}>
              <span className="sn-mission-i"><I d={x.icon} /></span><span><b>{x.label}</b><small>{x.sub}</small></span>
            </button>
          ))}
        </div>
        <button type="button" className="sn-cta is-soft" onClick={() => setTrying(true)}>Try the mission</button>
      </section>
      <section className="sn-card">
        <h2 className="sn-h2">How strict</h2>
        <label className="sn-toggle"><span><b>No snooze</b><small>One alarm. Up means up.</small></span><input type="checkbox" checked={noSnooze} onChange={e => setNoSnooze(e.target.checked)} /></label>
        <label className="sn-toggle"><span><b>Can&apos;t turn it off the night before</b><small>Locked from 8 hours before it rings</small></span><input type="checkbox" checked={lockOff} onChange={e => setLockOff(e.target.checked)} /></label>
        <label className="sn-toggle"><span><b>Tell my room I woke up</b><small>They see a sunrise tick, or that you slept in</small></span><input type="checkbox" checked={tell} onChange={e => setTell(e.target.checked)} /></label>
      </section>
      <p className="sn-muted sn-center"><I d={ICON.bell} size={16} /> Wake rings in the Mylo app on your phone (App Store and Play Store), even when it&apos;s closed.</p>
      {trying && <Mission kind={mission} onDone={() => setTrying(false)} />}
    </Soon>
  );
}
function Mission({ kind, onDone }: { kind: string; onDone: () => void }) {
  const [sums] = useState(() => Array.from({ length: 3 }, () => { const a = 12 + Math.floor(Math.random() * 40), b = 6 + Math.floor(Math.random() * 30); return { a, b }; }));
  const [k, setK] = useState(0); const [v, setV] = useState('');
  const line = 'I am up and today is mine';
  const [steps, setSteps] = useState(0);
  const ok = kind === 'math' ? Number(v) === sums[k]?.a + sums[k]?.b : kind === 'type' ? v === line : kind === 'steps' ? steps >= 40 : true;
  const next = () => { if (kind === 'math' && k < 2) { setK(k + 1); setV(''); } else onDone(); };
  return (
    <div className="sn-ring-sheet" role="dialog" aria-modal="true" aria-label="Wake mission">
      <p className="sn-ring-time">{new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</p>
      <p className="sn-ring-sub">Good morning. Finish this to stop the alarm.</p>
      <div className="sn-ring-card">
        {kind === 'math' && <><p className="sn-k">Sum {k + 1} of 3</p><p className="sn-big">{sums[k].a} + {sums[k].b}</p><input inputMode="numeric" value={v} autoFocus onChange={e => setV(e.target.value.replace(/\D/g, ''))} placeholder="Answer" /></>}
        {kind === 'type' && <><p className="sn-k">Type this exactly</p><p className="sn-line-big">{line}</p><input value={v} autoFocus onChange={e => setV(e.target.value)} placeholder="Type it" /></>}
        {kind === 'steps' && <><p className="sn-k">Walk it off</p><p className="sn-big">{steps} / 40</p><button type="button" className="sn-cta is-soft" onClick={() => setSteps(s => Math.min(40, s + 8))}>Simulate 8 steps</button></>}
        {kind === 'photo' && <><p className="sn-k">Snap your spot</p><p className="sn-muted">In the phone app this opens the camera and checks it matches the spot you set.</p></>}
      </div>
      <button type="button" className="sn-cta" disabled={!ok} onClick={next}>{ok ? (kind === 'math' && k < 2 ? 'Next sum' : 'Stop alarm') : 'Not yet'}</button>
      <button type="button" className="sn-ring-close" onClick={onDone}>Close preview</button>
    </div>
  );
}

export function SoonApp({ id }: { id: string }) {
  if (id === 'resub') return <Resub />;
  if (id === 'lift') return <Lift />;
  if (id === 'stride') return <Stride />;
  if (id === 'wake') return <Wake />;
  return <main className="screen on-desk"><Head title="Coming soon" fallback="/apps" /><p className="sn-muted">This one isn&apos;t here.</p><Link href="/apps">Back to apps</Link></main>;
}
