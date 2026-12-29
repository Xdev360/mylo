'use client';

import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { useSession } from '@/lib/account/session';
import { supabase } from '@/lib/account/supabase';
import { useFounder, useTester, type Feature } from '@/lib/apps';
import { useRewards } from '@/lib/rewards';

/* Who can use which app. Every app in the Store is in one of these:
     open    everyone can use it
     code    out now: reach Ember, then use the code from our posts
     soon    in the Store, locked, until we post that it is out
     phone   locked until the Mylo phone app (step counts, app lock, alarm)
     hidden  not in the Store at all
   The last three open for the founders and nobody else, testers included.
   The server holds the list and the founder changes it at /admin; what is
   written here is what counts until the server has answered. */
export type CodeApp = 'journal' | 'milestones' | 'lift' | 'stride' | 'resub' | 'games' | 'challenges' | 'comics' | 'photo' | 'focus' | 'wake' | 'visits' | 'widgets' | 'breathe';
export const CODE_APPS: CodeApp[] = ['journal', 'milestones', 'games', 'challenges', 'lift', 'comics', 'resub', 'photo', 'stride', 'focus', 'wake', 'visits', 'widgets', 'breathe'];
export type Out = 'open' | 'code' | 'soon' | 'phone' | 'hidden';
export const OUT: Record<CodeApp, Out> = { breathe: 'open', games: 'code', challenges: 'code', milestones: 'soon', journal: 'soon', visits: 'soon', widgets: 'soon', lift: 'soon', comics: 'soon', resub: 'soon', photo: 'soon', stride: 'phone', focus: 'phone', wake: 'phone' };
const FEATURE: Partial<Record<Feature, CodeApp>> = { games: 'games', scrabble: 'games', rush: 'games', challenges: 'challenges', resub: 'resub' };

type State = { uid: string | null; apps: string[]; early: string[]; remind: string[]; top: string[]; out: Partial<Record<string, Out>>; known: boolean; failed: boolean };
const EMPTY: State = { uid: null, apps: [], early: [], remind: [], top: [], out: {}, known: false, failed: false };
let state = EMPTY, asked: string | null = null;
const subs = new Set<() => void>();
const set = (s: State) => { state = s; subs.forEach(f => f()); };
const KEY = (uid: string) => `mylo.apps.state.${uid}`;
const keep = (s: State) => { try { if (s.uid) localStorage.setItem(KEY(s.uid), JSON.stringify(s)); } catch { /* storage blocked */ } };
async function load(uid: string) {
  if (asked === uid) return; asked = uid;
  let kept: State | null = null;
  try { kept = JSON.parse(localStorage.getItem(KEY(uid)) ?? 'null'); } catch { /* storage blocked */ }
  set(kept ? { ...EMPTY, ...kept, uid, known: true, failed: false } : { ...EMPTY, uid });
  const { data, error } = await supabase().rpc('my_app_state');
  if (state.uid !== uid) return;
  if (!error && data) { const d = data as { apps: string[]; early: string[]; remind: string[]; top: string[]; releases: Record<string, Out> }; const n = { uid, apps: d.apps, early: d.early, remind: d.remind, top: d.top, out: d.releases, known: true, failed: false }; keep(n); set(n); return; }
  // An older server only knows which apps a code opened.
  const old = await supabase().rpc('my_app_unlocks');
  if (state.uid !== uid) return;
  if (old.error || !Array.isArray(old.data)) { asked = null; set({ ...state, known: true, failed: !kept }); return; }
  const n = { ...state, apps: old.data as string[], early: old.data as string[], known: true, failed: false }; keep(n); set(n);
}

export function useUnlocks() {
  const { user, loading } = useSession();
  const [tester] = useTester(), founder = useFounder();
  const rw = useRewards();
  const ember = rw.ready && rw.level.index >= 1;
  const uid = user?.id ?? null;
  useEffect(() => { if (uid) void load(uid); }, [uid]);
  const s = useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, () => state, () => EMPTY);
  const mine = s.uid === uid ? s : EMPTY;
  const outOf = useCallback((app: string): Out => mine.out[app] ?? OUT[app as CodeApp] ?? 'open', [mine]);
  /* A code used before Ember is kept, and the app opens the moment you get there. */
  const saved = useCallback((app: string) => !tester && outOf(app) === 'code' && mine.apps.includes(app) && !mine.early.includes(app) && !ember, [tester, outOf, mine, ember]);
  const has = useCallback((app: string) => {
    const o = outOf(app);
    return founder || o === 'open' || (o === 'code' && (tester || (mine.apps.includes(app) && (ember || mine.early.includes(app)))));
  }, [founder, tester, outOf, mine, ember]);
  const hasFeature = useCallback((f: Feature) => { const a = FEATURE[f]; return !!a && has(a); }, [has]);
  const known = founder || (uid ? mine.known && rw.ready : !loading);
  return { has, hasFeature, saved, outOf, top: mine.top, reminded: mine.remind, ember: tester || ember, xp: rw.ready ? rw.xp : 0, known, signedIn: !!uid };
}
/* Tell me when it's out. */
export async function remind(app: string, on: boolean): Promise<boolean> {
  const was = state; set({ ...state, remind: on ? [...new Set([...state.remind, app])] : state.remind.filter(a => a !== app) });
  const { error } = await supabase().rpc('remind_me_app', { p_app: app, p_on: on });
  if (error) { set(was); return false; } keep(state); return true;
}

const WHY: Record<string, string> = {
  wrong: 'That code isn\u2019t right. Check it and try again.', over: 'That code has run out. Look for a newer one.', gone: 'All the places on that code are taken. Look for the next one.',
  slow: 'Too many tries. Wait an hour, then try again.', signin: 'Sign in first, then use your code.'
};
/* Try a code. Gives back the apps it opened, or why it didn't. */
export async function redeem(code: string): Promise<{ apps: string[]; had: boolean } | { error: string }> {
  const { data, error } = await supabase().rpc('redeem_app_code', { p_code: code });
  const d = data as { ok?: boolean; apps?: string[]; had?: boolean; why?: string } | null;
  if (error || !d) return { error: 'Couldn\u2019t check that code. Try again in a moment.' };
  if (!d.ok) return { error: WHY[d.why ?? ''] ?? WHY.wrong };
  const apps = d.apps ?? [];
  if (state.uid) { const n = { ...state, apps: [...new Set([...state.apps, ...apps])], known: true, failed: false }; keep(n); set(n); }
  return { apps, had: !!d.had };
}
