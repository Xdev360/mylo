'use client';

import { useMemo } from 'react';
import { addDays, fromIso, iso, todayIso } from './dates';
import { checkinDays, dayThings, merge, useJournal, useMeta, type Entry, type Meta } from './goals';
import { levelOf, runs, xpLedger, type Ledger } from './rewards';
import { streakInfo, useStore, type Item } from './store';

/* Receipts (Figma "Mylo · Receipts (day to year)"): what a person really did,
   worked out from their own ticks, routines and journal days by the same XP
   rules as the rest of the app. Journal words are never read, only counted. */
export type Kind = 'day' | 'week' | 'month' | 'quarter' | 'year';
export type Line = { label: string; value: string; sub?: string; task?: boolean; good?: boolean };
export type Cell = { n?: string; s: 0 | 1 | 2 | -1 };              // rest, some, all done, not a day here yet
export type Receipt = {
  kind: Kind; key: string; no: string; title: string; sub: string;
  week?: { letter: string; done: number; of: number }[];
  month?: { lead: number; cells: Cell[] };
  bars?: { label: string; n: number; max: number }[]; tone: string;
  lines: Line[]; sums: Line[]; total: number;
  foot: { big: string; small: string }; stamp?: { big: string; small: string }; mylo: boolean;
  days: number; ticks: number; name: string;
};
export type YearStory = { year: number; days: number; of: number; dots: Set<string>; months: number[]; best: number; goals: string[]; together: number; hour: number | null; top: { title: string; n: number }[]; ticks: number };

const M = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const D = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
export const num = (n: number) => n.toLocaleString('en-GB');
const s = (n: number, one: string) => `${num(n)} ${n === 1 ? one : `${one}s`}`;
const monday = (d: Date) => addDays(d, -((d.getDay() + 6) % 7));
const Q = ['one', 'two', 'three', 'four'];
const weekNo = (d: Date) => { const t = addDays(monday(d), 3), a = new Date(t.getFullYear(), 0, 4); return 1 + Math.round((+monday(t) - +monday(a)) / 6048e5); };

export function keyFor(kind: Kind, d = new Date()) {
  const y = d.getFullYear(), m = d.getMonth();
  return kind === 'day' ? iso(d) : kind === 'week' ? iso(monday(d)) : kind === 'month' ? `${y}-${String(m + 1).padStart(2, '0')}` : kind === 'quarter' ? `${y}-Q${Math.floor(m / 3) + 1}` : String(y);
}
/* First and last day of a receipt, or null when the address makes no sense. */
export function spanOf(kind: Kind, key: string): [string, string] | null {
  const day = /^\d{4}-\d\d-\d\d$/.test(key) && !Number.isNaN(+fromIso(key)) && iso(fromIso(key)) === key;
  if (kind === 'day') return day ? [key, key] : null;
  if (kind === 'week') { if (!day) return null; const a = monday(fromIso(key)); return [iso(a), iso(addDays(a, 6))]; }
  const q = key.match(/^(\d{4})(?:-(Q?)(\d{1,2}))?$/); if (!q) return null;
  const y = +q[1], n = +(q[3] ?? 0);
  if (kind === 'month' && !q[2] && n >= 1 && n <= 12) return [iso(new Date(y, n - 1, 1)), iso(new Date(y, n, 0))];
  if (kind === 'quarter' && q[2] && n >= 1 && n <= 4) return [iso(new Date(y, n * 3 - 3, 1)), iso(new Date(y, n * 3, 0))];
  if (kind === 'year' && !q[3]) return [`${y}-01-01`, `${y}-12-31`];
  return null;
}
const range = (a: string, b: string) => { const out: string[] = []; for (let d = fromIso(a); iso(d) <= b; d = addDays(d, 1)) out.push(iso(d)); return out; };

type Tick = { id: string; day: string; title: string; at?: string; together: boolean };
export type Data = { items: Item[]; all: Record<string, Meta>; journal: Record<string, Entry>; ledger: Ledger; ticks: Tick[]; active: Set<string>; first: string | null };

export function gather(items: Item[], all: Record<string, Meta>, journal: Record<string, Entry>): Data {
  const ticks: Tick[] = [];
  for (const i of items) {
    const m = all[i.id]; if (m?.hidden) continue;
    const g = merge(i, m), base = { title: g.title.trim() || 'Something', together: !!(g.room || g.with) };
    if (i.done && i.doneAt) ticks.push({ id: `t-${i.id}`, day: iso(new Date(i.doneAt)), at: i.doneAt, ...base });
    for (const day of m?.log ?? []) ticks.push({ id: `s-${i.id}-${day}`, day, ...base });
  }
  ticks.sort((a, b) => a.day.localeCompare(b.day) || (a.at ?? '~').localeCompare(b.at ?? '~'));
  const active = new Set(ticks.map(t => t.day));
  return { items, all, journal, ledger: xpLedger(items, all, journal), ticks, active, first: ticks[0]?.day ?? null };
}
export function useReceiptData() {
  const { items, ready } = useStore();
  const { all } = useMeta();
  const [journal] = useJournal();
  return useMemo(() => (ready ? gather(items, all, journal) : null), [ready, items, all, journal]);
}

const hhmm = (at: string) => new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
/* The same thing done many times, counted by its name. */
export function most(ticks: Tick[]) {
  const by = new Map<string, { title: string; n: number }>();
  for (const t of ticks) { const k = t.title.toLowerCase(), h = by.get(k); if (h) h.n++; else by.set(k, { title: t.title, n: 1 }); }
  return [...by.values()].sort((a, b) => b.n - a.n);
}
const part = (h: number) => (h < 5 ? 'Late nights' : h < 12 ? 'Mornings' : h < 17 ? 'Afternoons' : 'Evenings');

export function receiptOf(d: Data, kind: Kind, key: string): Receipt | null {
  const span = spanOf(kind, key); if (!span) return null;
  const [a, b] = span, today = todayIso(); if (a > today) return null;
  const end = b < today ? b : today, a0 = fromIso(a);
  const ticks = d.ticks.filter(t => t.day >= a && t.day <= b);
  const lines = Object.keys(d.journal).filter(x => x >= a && x <= b).length;
  const total = Object.entries(d.ledger.byDay).reduce((n, [day, xp]) => n + (day >= a && day <= b ? xp : 0), 0);
  if (!ticks.length && !lines) return null;
  const act = new Set([...d.active].filter(x => x >= a && x <= b)), days = act.size;
  const gains = d.ledger.gains.filter(g => g.day >= a && g.day <= b);
  const sumOf = (f: (id: string) => boolean) => gains.filter(g => f(g.id)).reduce((n, g) => n + g.xp, 0);
  const perfect = gains.filter(g => g.id.startsWith('p-'));
  const base = { kind, key, days, ticks: ticks.length, total, name: `mylo-receipt-${key}` };
  const over = b >= today;
  const goals = d.items.filter(i => i.kind === 'goal' && i.done && i.doneAt && !d.all[i.id]?.hidden && iso(new Date(i.doneAt)) >= a && iso(new Date(i.doneAt)) <= b);
  const top = most(ticks);

  if (kind === 'day') {
    const xpOf = new Map(gains.map(g => [g.id, g.xp]));
    const things = dayThings(d.items, d.all, a), done = things.filter(t => t.done).length, all = things.length > 0 && done === things.length;
    const list: Line[] = ticks.slice(0, 8).map(t => ({ label: t.title, value: String(xpOf.get(t.id) ?? 0), sub: t.at ? hhmm(t.at) : 'Routine', task: true }));
    if (ticks.length > 8) list.push({ label: `And ${ticks.length - 8} more`, value: String(ticks.slice(8).reduce((n, t) => n + (xpOf.get(t.id) ?? 0), 0)) });
    if (lines) list.push({ label: 'Journal', value: String(sumOf(i => i.startsWith('j-'))), sub: 'One entry' });
    const streak = streakInfo(d.items, checkinDays(d.all), fromIso(a)).count;
    const sums: Line[] = things.length ? [{ label: 'Tasks', value: `${done} of ${things.length}` }] : [];
    if (perfect.length) sums.push({ label: 'Perfect day', value: String(perfect[0].xp) });
    const back = gains.find(g => g.id.startsWith('c-')); if (back) sums.push({ label: 'Back after a miss', value: String(back.xp) });
    const dayOfYear = Math.round((+a0 - +new Date(a0.getFullYear(), 0, 0)) / 864e5);
    return { ...base, no: String(dayOfYear).padStart(4, '0'), title: a === today ? 'Today’s receipt' : `${D[(a0.getDay() + 6) % 7]}’s receipt`, sub: `${D[(a0.getDay() + 6) % 7]} ${a0.getDate()} ${M[a0.getMonth()]}${a === today ? `, ${hhmm(new Date().toISOString())}` : ''}`,
      tone: '#2FA56B', lines: list, sums, foot: streak > 0 ? { big: s(streak, 'day'), small: 'in a row' } : { big: s(ticks.length, 'thing'), small: 'done' }, stamp: all ? { big: 'DONE', small: 'All of it' } : undefined, mylo: !all };
  }

  const planned = range(a, end).reduce((n, day) => n + dayThings(d.items, d.all, day).length, 0);
  const perMonth = (y: number, m: number) => { const k = `${y}-${String(m + 1).padStart(2, '0')}`; return [...act].filter(x => x.startsWith(k)).length; };
  const run = runs(act).best;
  const showed: Line = { label: 'Days you showed up', value: `${days} of ${range(a, over ? end : b).length}` };
  const goalLine: Line[] = goals.length ? [{ label: 'Goals finished', value: String(goals.length), sub: goals.length === 1 ? goals[0].title : undefined, task: goals.length === 1 }] : [];
  const hours = ticks.filter(t => t.at).map(t => new Date(t.at!).getHours());
  const partTop = most(hours.map(h => ({ id: '', day: '', title: part(h), together: false })))[0];

  if (kind === 'week') {
    const last = fromIso(b);
    const by = D.map((_, i) => ticks.filter(t => t.day === iso(addDays(a0, i))).length), hi = Math.max(...by);
    return { ...base, no: `W${String(weekNo(a0)).padStart(2, '0')}`, title: over ? 'This week' : 'Your week', sub: `${a0.getDate()}${a0.getMonth() !== last.getMonth() ? ` ${M[a0.getMonth()]}` : ''} to ${last.getDate()} ${M[last.getMonth()]}`, tone: '#3A7BFF',
      week: D.map((x, i) => { const day = iso(addDays(a0, i)), t = day > today ? [] : dayThings(d.items, d.all, day); return { letter: x[0], done: Math.max(by[i], t.filter(z => z.done).length), of: Math.max(t.length, by[i]) }; }),
      lines: [{ label: 'Tasks done', value: planned >= ticks.length ? `${ticks.length} of ${planned}` : String(ticks.length) }, showed, ...(lines ? [{ label: 'Journal entries', value: String(lines) }] : []), ...(hi ? [{ label: 'Best day', value: D[by.indexOf(hi)] }] : []), ...goalLine],
      sums: [{ label: 'Tasks', value: num(sumOf(i => /^[ts]-/.test(i))) }, ...(perfect.length ? [{ label: `Perfect days x${perfect.length}`, value: num(sumOf(i => i.startsWith('p-'))) }] : []), ...(lines ? [{ label: 'Journal', value: num(sumOf(i => i.startsWith('j-'))) }] : [])],
      foot: top.length && top[0].n > 1 ? { big: top[0].title, small: 'is what you did most' } : { big: s(ticks.length, 'thing'), small: 'done this week' }, mylo: true };
  }
  if (kind === 'month') {
    const lead = (a0.getDay() + 6) % 7, weeks = new Set([...act].map(x => iso(monday(fromIso(x))))).size;
    return { ...base, no: `M${String(a0.getMonth() + 1).padStart(2, '0')}`, title: M[a0.getMonth()], sub: over ? 'So far, on one receipt' : `${range(a, b).length} days, one receipt`, tone: '#2FA56B',
      month: { lead, cells: range(a, b).map((day, i) => { const t = dayThings(d.items, d.all, day); return { n: String(i + 1), s: day > today ? -1 : !act.has(day) ? 0 : t.length > 0 && t.every(x => x.done) ? 2 : 1 }; }) },
      lines: [showed, { label: 'Tasks done', value: num(ticks.length) }, ...(run > 1 ? [{ label: 'Longest streak', value: s(run, 'day') }] : []), ...goalLine], sums: [],
      foot: partTop ? { big: partTop.title, small: partTop.title === 'Late nights' ? 'are when you get it done' : 'are when you get it done' } : { big: s(ticks.length, 'thing'), small: 'done this month' }, stamp: weeks >= 4 ? { big: 'KEPT IT UP', small: `${weeks} weeks` } : undefined, mylo: weeks < 4 };
  }
  if (kind === 'quarter') {
    const m0 = a0.getMonth(), y = a0.getFullYear(), q = m0 / 3;
    const pa = iso(new Date(y, m0 - 3, 1)), pb = iso(new Date(y, m0, 0)), before = [...d.active].filter(x => x >= pa && x <= pb).length;
    return { ...base, no: `Q${q + 1}`, title: `Quarter ${Q[q]}`, sub: `${M[m0]} to ${M[m0 + 2]}`, tone: '#8A5CF6',
      bars: [0, 1, 2].map(i => ({ label: M[m0 + i], n: perMonth(y, m0 + i), max: new Date(y, m0 + i + 1, 0).getDate() })),
      lines: [showed, { label: 'Tasks done', value: num(ticks.length) }, ...goalLine, ...(lines ? [{ label: 'Journal entries', value: String(lines) }] : [])],
      sums: before && days > before && !over ? [{ label: 'Up on last quarter', value: `+${s(days - before, 'day')}`, good: true }] : [],
      foot: { big: levelOf(d.ledger.total).level.name, small: 'is your level now' }, mylo: true };
  }
  const y = a0.getFullYear(), together = ticks.filter(t => t.together).length;
  return { ...base, no: String(y), title: 'The long receipt', sub: `All of ${y}`, tone: '#111114',
    bars: M.map((x, i) => ({ label: x, n: perMonth(y, i), max: new Date(y, i + 1, 0).getDate() })),
    lines: [showed, { label: 'Tasks done', value: num(ticks.length) }, ...goalLine, ...(together ? [{ label: 'Done with your people', value: num(together) }] : []), ...(run > 1 ? [{ label: 'Longest streak', value: s(run, 'day') }] : [])],
    sums: [], foot: { big: `See you in ${y + 1}`, small: 'Same shelf, new goals' }, mylo: true };
}

/* The receipts there are, newest first. */
export function shelf(d: Data, kind: Kind): string[] {
  const days = new Set([...d.active, ...Object.keys(d.journal)]);
  return [...new Set([...days].filter(x => x <= todayIso()).map(x => keyFor(kind, fromIso(x))))].sort().reverse();
}
export const longOpen = (year: number, now = new Date()) => now.getFullYear() > year || now.getMonth() === 11;

export function yearStory(d: Data, year: number): YearStory {
  const ticks = d.ticks.filter(t => t.day.startsWith(`${year}-`)), dots = new Set(ticks.map(t => t.day));
  const months = M.map((_, i) => [...dots].filter(x => +x.slice(5, 7) === i + 1).length);
  const by: Record<number, number> = {}; for (const t of ticks) if (t.at) { const h = new Date(t.at).getHours(); by[h] = (by[h] ?? 0) + 1; }
  const hour = Object.keys(by).length ? +Object.entries(by).sort((a, b) => b[1] - a[1])[0][0] : null;
  const end = year === new Date().getFullYear() ? todayIso() : `${year}-12-31`;
  return { year, days: dots.size, of: range(`${year}-01-01`, end).length, dots, months, best: months.indexOf(Math.max(...months)), hour, ticks: ticks.length,
    goals: d.items.filter(i => i.kind === 'goal' && i.done && i.doneAt && !d.all[i.id]?.hidden && new Date(i.doneAt).getFullYear() === year).map(i => i.title),
    together: ticks.filter(t => t.together).length, top: most(ticks).slice(0, 5) };
}
export const MONTHS = M;
