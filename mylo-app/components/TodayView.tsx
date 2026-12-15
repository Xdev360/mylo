'use client';
import { TONE as GOAL_TONE } from '@/lib/goals';
import { useShared } from '@/lib/social';
import { REQ_KEY, type Request } from '@/lib/social-sync';
import { useDares } from '@/lib/dares';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import Icon from './Icon';
import LiveMylo from './LiveMylo';
import { InstallNudge } from './system/InstallGuide';
import { GREETING, POSE, SceneBack, SceneFront, slotOf } from './today/Scene';
import QuickTodo from './QuickTodo';
import Face from './today/Face';
import { ranked, useDayCircle } from '@/lib/day-circle';
import { useLook } from '@/lib/world';
import { useRouter } from 'next/navigation';
import ProofSheet, { useProofRoom } from './today/Proof';
import { confetti } from './today/Confetti';
import { DailyMoments } from './goals/Moments';
import { Roll, TICK_XP, XpPill, useBurst } from './goals/Tick';
import { useToggleThing } from './goals/DayItems';
import { Me } from './Sidebar';
import { useSession } from '@/lib/session';
import { MyloNoticed } from './ai/Noticed';
import { useStore } from '@/lib/store';
import { dayThings, useMeta, useStreak, type DayThing } from '@/lib/goals';
import { addDays, clock, dayLetter, greeting, iso, todayIso } from '@/lib/dates';

/* "Thursday, 22 October", with the comma C2 and DT2 write. */
const longDate = (d: Date) => `${d.toLocaleDateString('en-GB', { weekday: 'long' })}, ${d.getDate()} ${d.toLocaleDateString('en-GB', { month: 'long' })}`;

/* Today. On a phone: C2 (877:108572) once there is something on the day, and
   O17 (877:108446) before that. On a wide screen: DT2 (943:27301), with the
   same empty state in its list column. Everything shown is the person's own:
   no room yet means no room progress, and levels wait for the server. */
const TONE = Object.fromEntries(Object.entries(GOAL_TONE).map(([k, v]) => [k, [v.tint, v.ink] as const])) as Record<keyof typeof GOAL_TONE, readonly [string, string]>;
const STARTERS = ['10 min walk', 'Read 5 pages', 'Drink water'];

/* The day, counted once for both layouts: everything on it (tasks, to-dos,
   one-off goals dated today and today's systems, lib/goals dayThings), what
   is left, the next thing still ahead, and the week's dots. */
function useDay() {
  const { items, ready } = useStore();
  const { all } = useMeta();
  const streak = useStreak();
  return useMemo(() => {
    const now = new Date();
    const today = todayIso();
    const hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const mine = dayThings(items, all, today);
    const left = mine.filter(i => !i.done).length;
    // "Next" is the next thing still ahead today; times already gone don't count.
    const next = mine.find(i => !i.done && i.time && i.time >= hm);
    // Three weeks either side of today, for the strip you can scroll.
    const week = Array.from({ length: 43 }, (_, i) => addDays(now, i - 21)).map(d => {
      const day = dayThings(items, all, iso(d));
      // Today always carries its dot, as O17 draws it on an empty day.
      const dot = iso(d) === today ? 'today' : !day.length ? 'empty' : day.every(i => i.done) ? 'done' : 'part';
      return { date: d, today: iso(d) === today, future: iso(d) > today, dot };
    });
    return { ready, now, mine, left, done: mine.length - left, next, week, streak };
  }, [items, all, ready, streak]);
}

/* Rows that arrive after the screen opened slide in; the ones there from
   the start just sit. */
function useFresh(ids: string[]) {
  const [seen] = useState(() => new Set(ids));
  return (id: string) => !seen.has(id);
}

function EmptyDay({ big = false }: { big?: boolean }) {
  const { openCapture, add } = useStore();
  return (
    <section className={`empty-day${big ? ' is-big' : ''}`} aria-label="Nothing on today yet">
      <span className="empty-disc" />
      <img className="empty-mylo" src="/figma/mylo-empty.svg" alt="" width={96} height={115} />
      <p className="t-label c-3">Nothing on today yet</p>
      <h2 className="t-title-m">Give today one thing.</h2>
      <p className="t-body-s c-2">Start tiny. One task you can finish today.</p>
      <button type="button" className="btn-primary empty-btn" onClick={openCapture}>
        <Icon name="plus-20" size={20} />Add your first task
      </button>
      <div className="empty-chips">
        {STARTERS.map(s => (
          <button key={s} type="button" className="chip chip-plain" onClick={() => add({ kind: 'task', title: s, date: todayIso() })}>{s}</button>
        ))}
      </div>
    </section>
  );
}

function TaskRow({ item, onTick, burst }: { item: DayThing; onTick: () => void; burst: boolean }) {
  const tone = item.tag ? TONE[item.tag.tone] : null;
  const when = [item.time ? clock(item.time) : null, item.minutes ? `${item.minutes} min` : null, item.with ? `with ${item.with}` : null, item.repeat ? 'Routine' : null].filter(Boolean).join(' · ');
  return (
    <button type="button" className={`task-row${item.done ? ' is-done' : ''}${burst ? ' is-burst' : ''}`} aria-pressed={item.done} onClick={onTick}>
      <span className="task-bar" style={{ background: tone ? tone[1] : 'var(--text-3)' }} />
      <span className="task-text"><span className="t-body task-title">{item.title}</span>{when && <span className="t-body-s c-2">{when}</span>}</span>
      {burst ? <XpPill on /> : item.tag && tone && <span className="tag" style={{ background: tone[0], color: tone[1] }}>{item.tag.label}</span>}
    </button>
  );
}

/* The days strip: scroll it left and right; it opens with today in the middle. */
function WeekStrip({ days }: { days: { date: Date; today: boolean; future: boolean; dot: string }[] }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    const t = el?.querySelector<HTMLElement>('.is-today');
    if (el && t) el.scrollLeft = t.offsetLeft - (el.clientWidth - t.offsetWidth) / 2;
  }, []);
  return (
    <nav ref={ref} className="week is-strip" aria-label="Days">
      {days.map(w => (
        <Link key={w.date.toISOString()} href={w.future ? `/plan?day=${iso(w.date)}` : `/calendar?day=${iso(w.date)}`}
              className={`day${w.today ? ' is-today' : ''}${w.future ? ' is-future' : ''}`} aria-current={w.today ? 'date' : undefined}
              aria-label={w.date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}>
          <span className="t-caption day-d">{dayLetter(w.date)}</span>
          <span className="day-n">{w.date.getDate()}</span>
          <span className={`day-dot dot-${w.dot}`} />
        </Link>
      ))}
    </nav>
  );
}

function Hero({ left, done, total, next, hour, desk = false }: { left: number; done: number; total: number; next?: DayThing; hour: number; day: number; desk?: boolean }) {
  // The living card: the text and everyone's faces on the left, the room on
  // the right. Tapping the card (not Mylo) opens the leaderboard.
  const router = useRouter();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = window.setInterval(() => setNow(new Date()), 30_000); return () => window.clearInterval(t); }, []);
  const slot = slotOf(hour);
  const time = now.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true }).replace(/\s?[ap]m$/i, '');
  const sub = left === 0 ? (total ? '' : 'Nothing planned yet') : next?.time ? `Next: ${next.title} at ${clock(next.time)}` : '';
  const open = (e: React.MouseEvent) => { if ((e.target as HTMLElement).closest('.sc')) return; router.push('/leaderboard'); };
  return (
    <section className={`hero-card is-living is-${slot}${desk ? ' is-desk' : ''} is-tappable`} aria-label="Today, live. Opens the leaderboard" onClick={open}>
      <div className="lv-text">
        <p className="lv-label">{GREETING[slot]} · {time}</p>
        <p className="lv-count">{left ? <><Roll value={left} /> {left === 1 ? 'task left' : 'tasks left'}</> : `${done} of ${total} done`}</p>
        {sub && <p className="lv-sub">{sub}</p>}
        <HeroFaces done={done} total={total} />
      </div>
      <div className={`sc is-${slot}`}>
        <SceneBack slot={slot} />
        <LiveMylo left={left} done={done} hour={hour} pose={POSE[slot]} />
        <SceneFront slot={slot} />
      </div>
    </section>
  );
}

/* Everyone's faces on the Today card, leader first. Yours moves the moment
   you tick; the rest catch up every few seconds. */
function HeroFaces({ done, total }: { done: number; total: number }) {
  const circle = useDayCircle();
  const [look] = useLook();
  const { profile } = useSession();
  const me = { id: 'me', name: 'You', photo: profile?.avatar_url ?? null, look: look as unknown as Record<string, unknown>, done, total, me: true, username: '' };
  const all = ranked([...(circle ?? []).filter(p => !p.me && p.total > 0), me]).slice(0, 5);
  if (all.length < 2) return null;
  const lead = all[0];
  const line = lead.me ? 'You\u2019re leading today' : `${lead.name.split(' ')[0]} is leading with ${lead.done}`;
  return (
    <div className="lv-faces">
      <span className="lv-stack">{all.map((p, i) => <Face key={p.id} name={p.name} photo={p.photo} look={p.look} size={28} className={`${i === 0 ? 'is-lead' : ''}${p.me ? ' is-me' : ''}`} />)}</span>
      <span className="lv-lead">{line}</span>
    </div>
  );
}

const NO_REQS: Request[] = [];
/* How many things wait on an answer: friend requests and dares to you. */
function useAsks() {
  const [reqs] = useShared<Request[]>(REQ_KEY, NO_REQS);
  const { dares } = useDares();
  return reqs.filter(r => r.incoming).length + dares.filter(d => d.status === 'offered' && d.from).length;
}

export default function TodayView() {
  const { openCapture } = useStore();
  const asks = useAsks();
  const [burst, fire] = useBurst();
  const toggleThing = useToggleThing(todayIso());
  // A tick plays C3's moment: the burst on the row and the toast.
  // A task shared with a room asks for a photo of it done before it ticks.
  const proofRoom = useProofRoom();
  const [proofFor, setProofFor] = useState<DayThing | null>(null);
  const land = (i: DayThing) => {
    toggleThing(i); if (!i.done) fire(i.id);
    // The last one of the day: confetti that falls like confetti.
    if (!i.done && d.mine.length > 1 && d.mine.filter(x => !x.done).length === 1) setTimeout(() => confetti(), 250);
  };
  const tick = (i: DayThing) => { if (!i.done && i.room && proofRoom) { setProofFor(i); return; } land(i); };
  const { likely, name, profile } = useSession();
  const d = useDay();
  const fresh = useFresh(d.mine.map(i => i.id));
  const [startedEmpty] = useState(() => d.mine.length === 0);
  const [q, setQ] = useState('');
  // Before the device has answered, the screen's own outline: the same boxes
  // in the same places, so Today is there at once and nothing jumps as it fills.
  if (!d.ready) return (
    <main className="screen today-wait" aria-busy="true">
      <div className="today-top"><span className="wait wait-me" /><span className="wait wait-pill" /></div>
      <div className="today-hello"><span className="wait wait-line" style={{ width: 150 }} /><span className="wait wait-title" /><span className="wait wait-line" style={{ width: 220 }} /></div>
      <div className="card week-card"><span className="wait wait-week" /></div>
      <div className="card wait-card" />
    </main>
  );

  const empty = d.mine.length === 0;
  // Up next is everything but the quick to-dos, which have their own card.
  // A ticked row stays for its burst, then folds away.
  const tasks = d.mine.filter(i => i.kind !== 'todo');
  const upNext = tasks.filter(i => !i.done || i.id === burst);
  const arrive = !d.ready || !startedEmpty ? '' : ' is-arriving';
  // The card below already counts what's left, so the line here doesn't repeat it.
  const line = empty ? 'Day one. Start with something small.' : d.left === 0 ? 'Nice work today.' : d.done === 0 ? 'Start with the easiest one.' : 'Keep it going.';
  const listed = d.mine
    .filter(i => !q || i.title.toLowerCase().includes(q.toLowerCase()))
    // In the day's own order, so a row stays where it is when it is ticked.
    .sort((a, b) => (a.time ?? '99').localeCompare(b.time ?? '99'));

  // Each day opens somewhere useful: a day to come opens its plan (N7), today
  // and the days gone open the calendar on that day (E3).
  const week = <WeekStrip days={d.week} />;

  return (
    <>
      {/* C1, C9 and C10 open themselves at their moment; AI9 when something slipped twice. */}
      <ProofSheet thing={proofFor} room={proofRoom} onClose={() => setProofFor(null)} onTicked={land} />
      <DailyMoments />
      <MyloNoticed />
      {/* ── Phone: C2, or O17 before anything is added ─────────────────── */}
      <main className="screen only-phone">
        <header className="today-top">
          {!likely
            ? <Link href="/welcome" className="today-signin">Sign in</Link>
            : <Link href="/profile" className="today-me" aria-label="Your profile">
                <Me photo={profile?.avatar_url ?? null} name={name} size={38} />
                <span className="today-online" />
              </Link>}
          <div className="today-top-right">
            <Link href="/streak" className="streak" aria-label={`${d.streak} day streak`}>
              <img src="/figma/flame.svg" alt="" width={18} height={18} />
              <Roll value={d.streak} className="t-title-s" />
            </Link>
            <Link href="/notifications" className="round-btn bell-btn" aria-label={asks ? `Notifications, ${asks} waiting on you` : 'Notifications'}><Icon name="bell" />{asks > 0 && <span className="bell-dot" aria-hidden />}</Link>
          </div>
        </header>
        <section className="today-hello">
          <h1 className="today-greeting">{greeting(d.now)}{name ? `, ${name}` : ''}</h1>
          <p className="t-body c-2">{line}</p>
        </section>
        <div className="card week-card">{week}</div>
        {empty ? <EmptyDay /> : <>
          <InstallNudge />
          <div className={`today-arrive${arrive}`}><Hero hour={d.now.getHours()} day={d.now.getDay()} left={d.left} done={d.done} total={d.mine.length} next={d.next} /></div>
          {upNext.length > 0 && <>
            <div className="section-head"><h2 className="t-title-m">Up next</h2><Link href="/calendar" className="t-body-s c-2">See all</Link></div>
            <div className="card list">
              {upNext.map(t => (
                <div key={t.id} className={`row-wrap${fresh(t.id) ? ' is-new' : ''}${t.done && burst === t.id ? ' is-out' : ''}`}>
                  <div><TaskRow item={t} burst={burst === t.id} onTick={() => tick(t)} /></div>
                </div>
              ))}
            </div>
          </>}
          <QuickTodo />
        </>}
      </main>

      {/* ── Desktop: DT2 ──────────────────────────────────────────────── */}
      <main className="desk only-desk">
        <header className="desk-head">
          <div className="desk-hello">
            <p className="desk-date">{longDate(d.now)}</p>
            <h1 className="desk-greeting">{greeting(d.now)}{name ? `, ${name}` : ''}</h1>
            <p className="desk-line">{line}</p>
          </div>
          <label className="desk-search">
            <Icon name="search" size={18} />
            <span className="sr-only">Search</span>
            <input type="search" placeholder="Search tasks, goals, rooms" value={q} onChange={e => setQ(e.target.value)} />
          </label>
          <Link href="/notifications" className="desk-bell bell-btn" aria-label={asks ? `Notifications, ${asks} waiting on you` : 'Notifications'}><Icon name="nav-bell" size={20} />{asks > 0 && <span className="bell-dot" aria-hidden />}</Link>
          <button type="button" className="desk-new" onClick={openCapture}><Icon name="plus-18" size={18} />New task</button>
        </header>
        <div className="desk-week">{week}</div>
        <div className="desk-cols">
          <section className="desk-tasks">
            {empty ? <EmptyDay big /> : <>
              <div className="desk-list-head"><h2 className="desk-list-title">Today</h2><span className="desk-list-count"><Roll value={d.done} /> of {d.mine.length} done</span></div>
              {listed.map(i => (
                <button key={i.id} type="button" className={`desk-task${i.done ? ' is-done' : ''}${fresh(i.id) ? ' is-new' : ''}${burst === i.id ? ' is-burst' : ''}`} aria-pressed={i.done} onClick={() => tick(i)}>
                  <span className="desk-check">{i.done && <Icon name="check-14" size={14} />}</span>
                  <span className="task-text">
                    <span className="desk-task-title">{i.title}</span>
                    <span className="desk-task-sub">{[i.time ?? (i.kind === 'todo' ? 'To-do' : 'Any time'), i.repeat ? 'Routine' : null, i.tag?.label].filter(Boolean).join(' · ')}</span>
                  </span>
                  {i.done
                    ? <span className="tag" style={{ background: i.tag ? TONE[i.tag.tone][0] : 'var(--tint-green)' }}>{TICK_XP}</span>
                    : i.tag && <span className="tag" style={{ background: TONE[i.tag.tone][0] }}>{i.tag.label}</span>}
                </button>
              ))}
              {q && listed.length === 0 && <p className="t-body c-2">Nothing on today matches &ldquo;{q}&rdquo;.</p>}
            </>}
          </section>
          {!empty && (
            <aside className="desk-rail">
              <Hero hour={d.now.getHours()} day={d.now.getDay()} left={d.left} done={d.done} total={d.mine.length} next={d.next} desk />
            </aside>
          )}
        </div>
      </main>
    </>
  );
}
