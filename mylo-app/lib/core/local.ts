'use client';

import { useCallback, useSyncExternalStore } from 'react';

/* A small piece of saved state, kept on the device under its own key, the
   same way lib/goals/store.tsx keeps Today. Every screen starts empty; nothing here
   is sample data. Moves to Supabase with the rest once sign-in carries data.

   const [rooms, setRooms] = useLocal<Room[]>('mylo.rooms.v1', []);         */
const noop = () => () => {};

/* One copy per key for the whole page. Every screen that reads a key sees the
   same value, so a change made in one place (say, a reward marked seen) is not
   undone later by another screen still holding an older copy and saving it. */
type Slot = { v: unknown; init: unknown; subs: Set<() => void> };
const slots = new Map<string, Slot>();
const read = (key: string, initial: unknown) => {
  try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : initial; } catch { return initial; }
};
const slot = (key: string, initial: unknown): Slot => {
  let s = slots.get(key);
  if (!s) { s = { v: typeof window === 'undefined' ? initial : read(key, initial), init: initial, subs: new Set() }; slots.set(key, s); }
  return s;
};
if (typeof window !== 'undefined') {
  // Another tab saved this key: take its value here too.
  window.addEventListener('storage', e => {
    if (!e.key) return;
    const s = slots.get(e.key);
    if (!s) return;
    try { s.v = e.newValue ? JSON.parse(e.newValue) : s.v; } catch { return; }
    s.subs.forEach(f => f());
  });
}
/* After code writes or removes saved keys directly (sign out, a finished
   onboarding), read every open key again so screens show what is saved now. */
export function refreshLocal() {
  if (typeof window === 'undefined') return;
  slots.forEach((s, key) => { s.v = read(key, s.init); s.subs.forEach(f => f()); });
}
export function useLocal<T>(key: string, initial: T) {
  const value = useSyncExternalStore(
    useCallback((f: () => void) => { const s = slot(key, initial); s.subs.add(f); return () => { s.subs.delete(f); }; }, [key]), // eslint-disable-line react-hooks/exhaustive-deps
    () => slot(key, initial).v as T,
    () => initial
  );
  const set = useCallback((next: T | ((prev: T) => T)) => {
    const s = slot(key, initial);
    const v = typeof next === 'function' ? (next as (p: T) => T)(s.v as T) : next;
    if (v === s.v) return;
    s.v = v;
    try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* storage blocked */ }
    s.subs.forEach(f => f());
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return [value, set] as const;
}

/* False on the server and during hydration, true after: render nothing that
   depends on saved state until it is true. */
export function useHydrated() {
  return useSyncExternalStore(noop, () => true, () => false);
}
