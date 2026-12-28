'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { streak, useStore, type Item } from './store';
import type { Tone } from './parse';
import { addDays, fromIso, iso, todayIso } from './dates';

/* The goals area's own saved state, next to lib/store.tsx. The store keeps
   what a person has (a goal, a system, a task); this keeps what the goals
   screens add on top: repeat rules, steps, check-ins, notes, the journal and
   which daily moments have been seen. Keyed by the store item's id. Every
   account starts with nothing here.

   Shared between every component on the page (one copy in memory, written
   through to localStorage), so a sheet and the screen under it never
   disagree. */
function shared<T>(key: string, initial: T) {
  let value: T = initial;
  let loaded = false;
  const subs = new Set<() => void>();
  const load = () => {
    if (loaded || typeof window === 'undefined') return;
    loaded = true;
    try { const raw = localStorage.getItem(key); if (raw) value = JSON.parse(raw) as T; } catch { /* blocked */ }
  };
  const subscribe = (fn: () => void) => {
    subs.add(fn);
    const onStorage = (e: StorageEvent) => { if (e.key === key) { loaded = false; load(); subs.forEach(s => s()); } };
    window.addEventListener('storage', onStorage);
    return () => { subs.delete(fn); window.removeEventListener('storage', onStorage); };
  };
  const get = () => { load(); return value; };
  const set = (next: T | ((prev: T) => T)) => {
    load();
    value = typeof next === 'function' ? (next as (p: T) => T)(value) : next;
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full or blocked */ }
    subs.forEach(s => s());
  };
  return function useShared() {
    const v = useSyncExternalStore(subscribe, get, () => initial);
    return [v, set] as const;
  };
}

/* ── Goal details ───────────────────────────────────────────────────────── */
export type Repeat = 'once' | 'daily' | 'days';
export type Step = { id: string; title: string; done: boolean };
export type Tag = { label: string; tone: Tone };
export type Meta = {
  title?: string; tag?: Tag; time?: string; minutes?: number; date?: string;
  repeat?: Repeat; days?: number[];            // 0 = Monday … 6 = Sunday
  room?: boolean; parent?: string; remind?: boolean;
  steps?: Step[]; log?: string[];               // days it was done, YYYY-MM-DD
  stepLog?: Record<string, string[]>;           // a routine's steps ticked each day: day -> step ids
  note?: string; hidden?: boolean;
  smaller?: { title: string; time?: string; minutes?: number; until: string };
};
const EMPTY_META: Record<string, Meta> = {};
export const useMetaStore = shared<Record<string, Meta>>('mylo.goals.meta.v1', EMPTY_META);

export function useMeta() {
  const [all, setAll] = useMetaStore();
  const patch = useCallback((id: string, p: Meta | ((m: Meta) => Meta)) =>
    setAll(a => ({ ...a, [id]: { ...a[id], ...(typeof p === 'function' ? p(a[id] ?? {}) : p) } })), [setAll]);
  return { all, patch };
}

export type Goal = Omit<Item, 'tag'> & Meta & { tag?: Tag; repeat: Repeat; days: number[]; steps: Step[]; log: string[] };
export function merge(item: Item, m: Meta = {}): Goal {
  const smaller = m.smaller && m.smaller.until >= todayIso() ? m.smaller : undefined;
  return {
    ...item, ...m,
    title: smaller?.title ?? m.title ?? item.title,
    time: smaller?.time ?? m.time ?? item.time,
    minutes: smaller?.minutes ?? m.minutes ?? item.minutes,
    tag: m.tag ?? item.tag,
    date: m.date ?? item.date,
    repeat: m.repeat ?? (item.kind === 'system' ? 'daily' : 'once'),
    days: m.days ?? [], steps: m.steps ?? [], log: m.log ?? []
  };
}

/* A routine's steps start fresh every day it is on; a one-off's stay ticked. */
export const stepsOn = (g: Goal, day: string): Step[] =>
  g.repeat === 'once' ? g.steps : g.steps.map(s => ({ ...s, done: g.log.includes(day) || !!g.stepLog?.[day]?.includes(s.id) }));
export function tickStep(m: Meta, g: Goal, stepId: string, day: string): Meta {
  if (g.repeat === 'once') return { steps: (m.steps ?? []).map(x => x.id === stepId ? { ...x, done: !x.done } : x) };
  const now = stepsOn(g, day).filter(s => s.done).map(s => s.id);
  const next = now.includes(stepId) ? now.filter(x => x !== stepId) : [...now, stepId];
  // Two weeks of step ticks is plenty; the days themselves stay in the log.
  const keep = Object.fromEntries(Object.entries(m.stepLog ?? {}).sort(([a], [b]) => b.localeCompare(a)).slice(0, 13));
  return { stepLog: { ...keep, [day]: next }, ...(next.length < g.steps.length ? { log: (m.log ?? []).filter(d => d !== day) } : {}) };
}
export const makeSteps = (titles: string[]): Step[] => titles.map(t => t.trim()).filter(Boolean).slice(0, 20).map(t => ({ id: uid(), title: t.slice(0, 80), done: false }));

/* Goals and systems a person has, merged with their details, minus hidden. */
export function goalsOf(items: Item[], all: Record<string, Meta>) {
  return items.filter(i => (i.kind === 'goal' || i.kind === 'system') && !all[i.id]?.hidden).map(i => merge(i, all[i.id]));
}

/* ── What is on a day ───────────────────────────────────────────────────────
   The one answer every screen gives: Today (C2, DT2), the tick toast, the
   moments (C1, C6, C10), the calendar (E3) and plan another day (N7). The
   store's tasks, to-dos and one-off goals dated that day, plus every system
   planned for it from the day it started. */
export type DayThing = { id: string; kind: Item['kind']; title: string; time?: string; minutes?: number; with?: string; tag?: Item['tag']; done: boolean; repeat: boolean; room?: boolean; steps?: Step[] };

export function dayThings(items: Item[], all: Record<string, Meta>, day: string): DayThing[] {
  const out: DayThing[] = [];
  for (const i of items) {
    const m = all[i.id];
    if (m?.hidden) continue;
    const g = merge(i, m);
    if (g.repeat === 'once') {
      if (g.date === day) out.push({ id: g.id, kind: g.kind, title: g.title, time: g.time, minutes: g.minutes, with: g.with, tag: g.tag, done: g.done, repeat: false, room: g.room, steps: g.steps.length ? g.steps : undefined });
    } else if (!g.done && g.date <= day && isPlanned(g, fromIso(day))) {
      out.push({ id: g.id, kind: g.kind, title: g.title, time: g.time, minutes: g.minutes, with: g.with, tag: g.tag, done: g.log.includes(day), repeat: true, room: g.room, steps: g.steps.length ? stepsOn(g, day) : undefined });
    }
  }
  return out.sort((a, b) => (a.time ?? '99').localeCompare(b.time ?? '99'));
}

/* Days a system was checked in on: they count toward the streak like ticks. */
export function checkinDays(all: Record<string, Meta>) {
  const days: string[] = [];
  for (const id in all) if (!all[id].hidden) days.push(...(all[id].log ?? []));
  return days;
}

/* The streak every screen shows: ticked days plus system check-ins. */
export function useStreak() {
  const { items } = useStore();
  const { all } = useMeta();
  return streak(items, checkinDays(all));
}

/* ── Weeks, repeats and progress ────────────────────────────────────────── */
export const weekday = (d: Date) => (d.getDay() + 6) % 7;
export function weekOf(d = new Date()) {
  const monday = addDays(d, -weekday(d));
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
}
export const DAY_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export const DAY_LONG = ['Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays', 'Sundays'];

export const plannedDays = (g: Goal) => g.repeat === 'daily' ? [0, 1, 2, 3, 4, 5, 6] : g.repeat === 'days' ? [...g.days].sort() : [];
export const isPlanned = (g: Goal, d: Date) => g.repeat === 'once' ? iso(d) === g.date : plannedDays(g).includes(weekday(d));
export const doneOn = (g: Goal, day: string) => g.repeat === 'once' ? g.done && (!g.doneAt || iso(new Date(g.doneAt)) === day) : g.log.includes(day);

/* "Mon, Wed, Fri 07:00", "Every day 06:30", "Once": how DT4 writes a rhythm. */
export function rhythm(g: Goal) {
  const when = g.repeat === 'daily' ? 'Every day' : g.repeat === 'days' ? plannedDays(g).map(d => DAY_SHORT[d]).join(', ') : null;
  return [when, g.time].filter(Boolean).join(' ');
}

export function progress(g: Goal, now = new Date()) {
  if (g.repeat !== 'once') {
    const week = weekOf(now).map(iso);
    const total = plannedDays(g).length || 7;
    const done = Math.min(total, g.log.filter(d => week.includes(d)).length);
    return { done, total, pct: Math.round((done / total) * 100) };
  }
  if (g.steps.length) {
    const done = g.steps.filter(s => s.done).length;
    return { done, total: g.steps.length, pct: Math.round((done / g.steps.length) * 100) };
  }
  return { done: g.done ? 1 : 0, total: 1, pct: g.done ? 100 : 0 };
}

/* E1's right-hand line: "Ahead of plan", "On track", "Due Nov 15" or a count. */
export function status(g: Goal, now = new Date()) {
  const p = progress(g, now);
  if (g.done) return 'Done';
  if (g.repeat !== 'once') {
    const soFar = weekOf(now).filter(d => d <= now && isPlanned(g, d)).length;
    if (p.done > soFar) return 'Ahead of plan';
    if (p.done === soFar) return 'On track';
    return `${p.done} of ${p.total}`;
  }
  if (g.date > todayIso()) return `Due ${fromIso(g.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`;
  return `${p.done} of ${p.total}`;
}

/* The next time it is on: "Sat 07:00", or the first open step. */
export function nextUp(g: Goal, now = new Date()) {
  const open = g.repeat === 'once' ? g.steps.find(s => !s.done) : undefined;
  if (open) return [open.title, g.time].filter(Boolean).join(', ');
  if (g.repeat === 'once') return g.done ? null : [g.date === todayIso() ? 'Today' : DAY_SHORT[weekday(fromIso(g.date))], g.time].filter(Boolean).join(' ');
  for (let i = 0; i < 8; i++) {
    const d = addDays(now, i);
    if (isPlanned(g, d) && !g.log.includes(iso(d))) return [i === 0 ? 'Today' : DAY_SHORT[weekday(d)], g.time].filter(Boolean).join(' ');
  }
  return null;
}

/* Weeks in a row with at least one check-in, and the last few weeks' counts. */
export function weeksInRow(g: Goal, now = new Date()) {
  let n = 0; let d = now;
  const has = (w: Date[]) => w.some(x => g.log.includes(iso(x)) || (g.done && g.doneAt && iso(new Date(g.doneAt)) === iso(x)));
  if (!has(weekOf(d))) d = addDays(d, -7);
  while (has(weekOf(d)) && n < 520) { n++; d = addDays(d, -7); }
  return n;
}
export function lastWeeks(g: Goal, count = 5, now = new Date()) {
  return Array.from({ length: count }, (_, i) => {
    const w = weekOf(addDays(now, -7 * (count - 1 - i))).map(iso);
    return g.log.filter(d => w.includes(d)).length;
  });
}

export const TONE = {
  green: { tint: 'var(--tint-green)', ink: 'var(--green)' },
  amber: { tint: 'var(--tint-amber)', ink: 'var(--amber)' },
  blue: { tint: 'var(--tint-blue)', ink: 'var(--blue)' },
  red: { tint: 'var(--tint-red)', ink: 'var(--red)' },
  purple: { tint: 'color-mix(in srgb, #7C5CFA 14%, var(--bg))', ink: '#7C5CFA' },
  pink: { tint: 'color-mix(in srgb, #E64980 14%, var(--bg))', ink: '#E64980' },
  teal: { tint: 'color-mix(in srgb, #12A594 14%, var(--bg))', ink: '#12A594' },
  orange: { tint: 'color-mix(in srgb, #F76707 14%, var(--bg))', ink: '#F76707' },
  grey: { tint: 'var(--surface-2)', ink: 'var(--text-2)' }
} as const;
export const TYPES: Tag[] = [
  { label: 'Health', tone: 'green' }, { label: 'Mind', tone: 'amber' },
  { label: 'Work', tone: 'blue' }, { label: 'Money', tone: 'red' }
];
/* Categories: the four Mylo starts with, plus any you make (name and colour).
   Kept on the device and on the account (app_state.prefs, see lib/social-sync). */
export const CATEGORIES_KEY = 'mylo.goals.categories.v1';
export const useCategoryStore = shared<Tag[]>(CATEGORIES_KEY, TYPES);
export function useCategories() {
  const [list, setList] = useCategoryStore();
  const add = useCallback((t: Tag) => {
    const label = t.label.trim().slice(0, 18);
    if (!label) return null;
    const tag = { label: label[0].toUpperCase() + label.slice(1), tone: t.tone };
    setList(l => l.some(x => x.label.toLowerCase() === tag.label.toLowerCase()) ? l : [...l, tag]);
    return tag;
  }, [setList]);
  const remove = useCallback((label: string) => setList(l => l.filter(x => x.label !== label)), [setList]);
  return { list: list.length ? list : TYPES, add, remove, set: setList };
}

/* Systems to start from: the routine, how often, and a sensible time. */
export type Template = { id: string; title: string; repeat: Repeat; days: number[]; time?: string; tag: string; note: string; steps: string[] };
export const TEMPLATES: Template[] = [
  { id: 'morning', title: 'Morning routine', repeat: 'daily', days: [], time: '07:00', tag: 'Health', note: 'Water, stretch, plan the day', steps: ['Make my bed', 'Drink a glass of water', 'Stretch for 5 minutes', 'Shower and get dressed', 'Pick my top 3 for today'] },
  { id: 'night', title: 'Night routine', repeat: 'daily', days: [], time: '22:00', tag: 'Health', note: 'Wind down and reset', steps: ['Tidy up for 5 minutes', 'Wash my face and brush my teeth', 'Plan tomorrow', 'Put my phone away'] },
  { id: 'study', title: 'Study routine', repeat: 'days', days: [0, 1, 2, 3, 4], time: '17:00', tag: 'Mind', note: 'Weekdays', steps: ['Clear my desk', 'Review the last lesson', 'Study for 45 minutes', 'Test myself', 'Plan the next one'] },
  { id: 'gym', title: 'Gym', repeat: 'days', days: [0, 2, 4], time: '18:00', tag: 'Health', note: 'Mon, Wed, Fri', steps: ['Pack my bag', 'Warm up for 5 minutes', 'Main workout', 'Cool down and stretch'] },
  { id: 'walk', title: 'Walk 8,000 steps', repeat: 'daily', days: [], tag: 'Health', note: 'Every day', steps: ['Put my shoes on', 'Morning walk', 'Evening walk', 'Check my step count'] },
  { id: 'water', title: 'Drink 2 litres of water', repeat: 'daily', days: [], tag: 'Health', note: 'Every day', steps: ['A glass when I wake up', 'A glass before lunch', 'A glass in the afternoon', 'A glass with dinner'] },
  { id: 'read', title: 'Read 20 pages', repeat: 'daily', days: [], time: '21:00', tag: 'Mind', note: 'Every night', steps: ['Put my phone away', 'Read 20 pages', 'Write down one idea'] },
  { id: 'journal', title: 'Write one line in my journal', repeat: 'daily', days: [], time: '22:00', tag: 'Mind', note: 'Before bed', steps: ['Open my journal', 'What went well', 'One thing for tomorrow'] },
  { id: 'sleep', title: 'In bed by 11', repeat: 'daily', days: [], time: '23:00', tag: 'Health', note: 'Every night', steps: ['Screens off', 'Set out tomorrow\u2019s clothes', 'Brush my teeth', 'Lights out'] },
  { id: 'deep', title: 'Two hours of deep work', repeat: 'days', days: [0, 1, 2, 3, 4], time: '09:00', tag: 'Work', note: 'Weekdays', steps: ['Pick one thing to finish', 'Silence my phone', 'First hour', 'Short break', 'Second hour'] },
  { id: 'inbox', title: 'Clear my inbox', repeat: 'days', days: [0, 1, 2, 3, 4], time: '16:30', tag: 'Work', note: 'Weekdays', steps: ['Delete what I don\u2019t need', 'Reply to quick ones', 'Turn the rest into tasks'] },
  { id: 'learn', title: 'Learn something new for 30 min', repeat: 'days', days: [1, 3, 5], tag: 'Mind', note: 'Tue, Thu, Sat', steps: ['Pick the lesson', 'Study for 25 minutes', 'Write what I learned'] },
  { id: 'spend', title: 'Log what I spent', repeat: 'daily', days: [], time: '21:30', tag: 'Money', note: 'Every night', steps: ['Check my bank app', 'Write down each spend', 'See what\u2019s left for the week'] },
  { id: 'save', title: 'Move money to savings', repeat: 'days', days: [4], tag: 'Money', note: 'Every Friday', steps: ['Check what came in', 'Move the money', 'Update my savings total'] },
  { id: 'review', title: 'Weekly review', repeat: 'days', days: [6], time: '18:00', tag: 'Work', note: 'Every Sunday', steps: ['Look at what I finished', 'See what slipped', 'Plan next week', 'Clear my list'] },
  { id: 'call', title: 'Call family', repeat: 'days', days: [5], tag: 'Mind', note: 'Every Saturday', steps: ['Pick who to call', 'Call them', 'Note anything to follow up'] }
];
export const templateOf = (id: string | null) => TEMPLATES.find(t => t.id === id);

export const BOARD: Record<Tone, string> = {
  green: '/figma/goals/board-gym.svg', amber: '/figma/goals/board-reading.svg',
  blue: '/figma/goals/board-shipping.svg', red: '/figma/goals/board-shipping.svg',
  purple: '/figma/goals/board-reading.svg', pink: '/figma/goals/board-reading.svg', teal: '/figma/goals/board-gym.svg',
  orange: '/figma/goals/board-gym.svg', grey: '/figma/goals/board-shipping.svg'
};

export const uid = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : String(Math.random()).slice(2));

/* ── Journal ────────────────────────────────────────────────────────────── */
export type Mood = 'rough' | 'tired' | 'okay' | 'good' | 'great';
export const MOODS: { id: Mood; label: string }[] = [
  { id: 'rough', label: 'Rough' }, { id: 'tired', label: 'Tired' }, { id: 'okay', label: 'Okay' },
  { id: 'good', label: 'Good' }, { id: 'great', label: 'Great' }
];
export const JOURNAL_TAGS = ['Gym', 'Friends', 'Work', 'Sleep', 'Food', 'Weather', 'Family'];
export type Entry = { mood?: Mood; tags: string[]; line: string; photo?: string; at: string };
const EMPTY_JOURNAL: Record<string, Entry> = {};
export const useJournal = shared<Record<string, Entry>>('mylo.goals.journal.v1', EMPTY_JOURNAL);

/* Nights in a row with an entry, up to today or yesterday. */
export function nightsInRow(j: Record<string, Entry>, now = new Date()) {
  let d = now; if (!j[iso(d)]) d = addDays(d, -1);
  let n = 0; while (j[iso(d)]) { n++; d = addDays(d, -1); }
  return n;
}

export type Lock = { on: boolean; pin?: string; cred?: string };
export const useLock = shared<Lock>('mylo.goals.lock.v1', { on: false });

/* ── Daily moments ──────────────────────────────────────────────────────── */
export type Moments = { lastOpen?: string; morning?: string; evening?: string; perfect?: string; back?: string };
export const useMoments = shared<Moments>('mylo.goals.moments.v1', {});
/* Set when a moment was opened over the screen you were on, so leaving it
   goes back there instead of stacking another Today on the history. */
const momentNav = { over: false };
export const momentOver = (over?: boolean) => { if (over !== undefined) momentNav.over = over; return momentNav.over; };

/* Quick to-dos added through N4 today, for its "2 of 5" line. */
export const QUICK_LIMIT = 5;
