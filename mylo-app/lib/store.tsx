'use client';

import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { addDays, iso, todayIso } from './dates';
import type { Tone } from './parse';

/* What a person has, and nothing else: an account starts empty, which is
   what O17 "Today · empty (day one)" is for. Kept on the device for now and
   moved to Supabase with sign-in (X1 to X4); the shape stays the same. XP,
   levels and keys are the server's to decide, so they are not kept here. */
export type Kind = 'task' | 'todo' | 'goal' | 'system';
export type Item = {
  id: string; kind: Kind; title: string; date: string;
  time?: string; minutes?: number; with?: string; tag?: { label: string; tone: Tone };
  done: boolean; doneAt?: string;
};

type Store = {
  ready: boolean;
  items: Item[];
  add: (item: Omit<Item, 'id' | 'done'>) => string;
  update: (id: string, patch: Partial<Omit<Item, 'id'>>) => void;
  remove: (id: string) => void;
  toggle: (id: string) => void;
  /** Put the account's saved copy in place of what is here (lib/sync). */
  replace: (items: Item[]) => void;
  captureOpen: boolean;
  openCapture: () => void;
  closeCapture: () => void;
};

const KEY = 'mylo.app.v1';
const noop = () => () => {};
function load(): Item[] {
  if (typeof window === 'undefined') return [];
  try { return JSON.parse(localStorage.getItem(KEY) ?? '{}').items ?? []; } catch { return []; }
}
const Ctx = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  // Read once on the device. The server has nothing, so until hydration is
  // over `ready` stays false and the screens show nothing rather than guess.
  const [items, setItems] = useState<Item[]>(load);
  const ready = useSyncExternalStore(noop, () => true, () => false);
  const [captureOpen, setCaptureOpen] = useState(false);

  useEffect(() => {
    if (!ready) return;
    try { localStorage.setItem(KEY, JSON.stringify({ items })); } catch { /* storage full or blocked */ }
  }, [items, ready]);

  const value = useMemo<Store>(() => ({
    ready, items, captureOpen,
    add: item => { const id = crypto.randomUUID(); setItems(all => [...all, { ...item, id, done: false }]); return id; },
    update: (id, patch) => setItems(all => all.map(i => i.id === id ? { ...i, ...patch } : i)),
    remove: id => setItems(all => all.filter(i => i.id !== id)),
    toggle: id => setItems(all => all.map(i => i.id === id ? { ...i, done: !i.done, doneAt: !i.done ? new Date().toISOString() : undefined } : i)),
    replace: next => setItems(next),
    openCapture: () => setCaptureOpen(true),
    closeCapture: () => setCaptureOpen(false)
  }), [ready, items, captureOpen]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore outside StoreProvider');
  return s;
}

/* The day's things: tasks and to-dos dated today. */
export const onDay = (items: Item[], day: string) => items.filter(i => (i.kind === 'task' || i.kind === 'todo') && i.date === day);

/* Days in a row with at least one thing done, up to today or yesterday.
   `checkins` adds the days a system was checked in (lib/goals checkinDays),
   so a day where only a routine was ticked still counts. */
/* The streak (rules spec 5). A day counts when something was ticked. One
   missed day a week is covered by that week's freeze (weeks run Monday to
   Sunday); a second miss in the same week, or two missed days in a row,
   ends it. Today not being ticked yet never counts as a miss. */
const mondayIso = (d: Date) => iso(addDays(d, -((d.getDay() + 6) % 7)));
export function streakInfo(items: Item[], checkins: Iterable<string> = [], now = new Date()) {
  const doneDays = new Set(items.filter(i => i.done && i.doneAt).map(i => iso(new Date(i.doneAt!))));
  for (const d of checkins) doneDays.add(d);
  let d = new Date(now); if (!doneDays.has(iso(d))) d = addDays(d, -1);
  let n = 0; const frozen: string[] = []; const usedWeeks = new Set<string>();
  for (;;) {
    if (doneDays.has(iso(d))) { n++; d = addDays(d, -1); continue; }
    const before = addDays(d, -1); const wk = mondayIso(d);
    // A freeze only bridges a single missed day with a ticked day on each side.
    if (n > 0 && doneDays.has(iso(before)) && !usedWeeks.has(wk)) { usedWeeks.add(wk); frozen.push(iso(d)); d = before; continue; }
    break;
  }
  const freezes = usedWeeks.has(mondayIso(now)) ? 0 : 1;
  return { count: n, frozen, freezes };
}
export function streak(items: Item[], checkins: Iterable<string> = []) {
  return streakInfo(items, checkins).count;
}

export const isToday = (day: string) => day === todayIso();
