'use client';

import { useCallback, useEffect, useSyncExternalStore } from 'react';
import { useSession } from '@/lib/account/session';
import { supabase } from '@/lib/account/supabase';
import { useTester, type Feature } from '@/lib/apps';

/* Which apps a code has opened on this account. The server keeps the list
   (my_app_unlocks) and is the only one that can read a code; this holds the
   last answer so an app you own never flashes shut while it is asked again. */
export type CodeApp = 'journal' | 'milestones' | 'lift' | 'stride' | 'resub' | 'games' | 'challenges';
export const CODE_APPS: CodeApp[] = ['journal', 'milestones', 'lift', 'stride', 'resub', 'games', 'challenges'];
/* Open to everyone until the server says otherwise: if it can't be reached,
   nobody is kept out of their own journal. The rest wait for a yes. */
const SOFT: string[] = ['journal', 'milestones', 'stride'];
const FEATURE: Partial<Record<Feature, CodeApp>> = { games: 'games', scrabble: 'games', rush: 'games', challenges: 'challenges', resub: 'resub' };

type State = { uid: string | null; apps: string[]; known: boolean; failed: boolean };
const EMPTY: State = { uid: null, apps: [], known: false, failed: false };
let state = EMPTY, asked: string | null = null;
const subs = new Set<() => void>();
const set = (s: State) => { state = s; subs.forEach(f => f()); };
const KEY = (uid: string) => `mylo.unlocks.${uid}`;
async function load(uid: string) {
  if (asked === uid) return; asked = uid;
  let kept: string[] | null = null;
  try { kept = JSON.parse(localStorage.getItem(KEY(uid)) ?? 'null'); } catch { /* storage blocked */ }
  set({ uid, apps: kept ?? [], known: !!kept, failed: false });
  const { data, error } = await supabase().rpc('my_app_unlocks');
  if (state.uid !== uid) return;
  if (error || !Array.isArray(data)) { asked = null; set({ ...state, known: true, failed: !kept }); return; }
  try { localStorage.setItem(KEY(uid), JSON.stringify(data)); } catch { /* storage blocked */ }
  set({ uid, apps: data as string[], known: true, failed: false });
}

export function useUnlocks() {
  const { user, loading } = useSession();
  const [tester] = useTester();
  const uid = user?.id ?? null;
  useEffect(() => { if (uid) void load(uid); }, [uid]);
  const s = useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, () => state, () => EMPTY);
  const mine = s.uid === uid ? s : EMPTY;
  const has = useCallback((app: string) => tester || mine.apps.includes(app) || (mine.failed && SOFT.includes(app)), [tester, mine]);
  const hasFeature = useCallback((f: Feature) => { const a = FEATURE[f]; return !!a && has(a); }, [has]);
  return { has, hasFeature, known: tester || (uid ? mine.known : !loading), signedIn: !!uid };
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
  if (state.uid) { const all = [...new Set([...state.apps, ...apps])]; try { localStorage.setItem(KEY(state.uid), JSON.stringify(all)); } catch { /* storage blocked */ } set({ ...state, apps: all, known: true, failed: false }); }
  return { apps, had: !!d.had };
}
