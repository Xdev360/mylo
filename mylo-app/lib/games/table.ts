'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/account/supabase';

/* A game table opened by a link (supabase/migrations/20270107). Each seat
   holds a secret on its own phone; whoever has it can play from that seat. */
export type Seat = { id: string; name: string; look: Record<string, unknown>; in: boolean; signed: boolean };
export type LinkGame = 'rush' | 'scrabble' | 'hide';
export type Table = { game: LinkGame; max: number; ask: boolean; v: number; round: number; me: string | null; seats: Seat[]; state: Record<string, unknown> | null };
export const gameOfToken = (t: string): LinkGame | 'chess' => (/^(rush|scrabble|hide)-/.exec(t)?.[1] as LinkGame | undefined) ?? 'chess';
export const keyName = (t: string) => `mylo.play.k.${t}`;
export const keep = { get: (k: string) => { try { return localStorage.getItem(k) ?? ''; } catch { return ''; } }, set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode: still works on this page */ } } };
/* A table carried over from an app's own little browser arrives as #k=<seat secret>. */
export function takeKey(token: string) {
  const m = /[#&]k=([0-9a-z]{6,80})/i.exec(window.location.hash);
  if (m) { keep.set(keyName(token), m[1]); window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search); }
  return keep.get(keyName(token)) || (m?.[1] ?? '');
}
export async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<{ data: T | null; error: string }> {
  try { const { data, error } = await supabase().rpc(fn, args); return { data: data as T | null, error: error ? (error.code === 'P0001' ? error.message : 'That did not work. Check your connection and try again') : '' }; }
  catch { return { data: null, error: 'You are offline' }; }
}

/* undefined while it loads, null when the link is old. */
export function useTable(token: string, key: string, on: boolean) {
  const [t, setT] = useState<Table | null | undefined>(undefined), [bad, setBad] = useState(''), now = useRef<Table | null | undefined>(undefined), busy = useRef(false);
  const pull = useCallback(async () => {
    if (busy.current) return; busy.current = true;
    const had = now.current, { data, error } = await rpc<Table>('table_see', { p_token: token, p_key: key || null, p_v: had?.state ? had.v : -1 }); busy.current = false;
    if (error) { setBad(error); return; } setBad('');
    // A move of mine may have landed while this was on its way.
    if (data && now.current && data.v < now.current.v) return;
    now.current = data ? { ...data, state: data.state ?? (now.current?.v === data.v ? now.current.state : null) } : null; setT(now.current);
  }, [token, key]);
  useEffect(() => { if (!on) return; now.current = undefined; void pull(); const see = () => { if (document.visibilityState === 'visible') void pull(); }, i = setInterval(see, 1500); document.addEventListener('visibilitychange', see); return () => { clearInterval(i); document.removeEventListener('visibilitychange', see); }; }, [pull, on]);
  /* My move shows at once; if somebody was quicker, theirs stands. */
  const put = useCallback(async (state: Record<string, unknown>, round?: number) => {
    const was = now.current; if (!was) return false; const r = round ?? was.round; now.current = { ...was, state, v: was.v + 1, round: r }; setT(now.current);
    for (let i = 0; i < 30; i++) {
      const { data, error } = await rpc<boolean>('table_put', { p_token: token, p_key: key, p_v: was.v, p_state: state, p_round: r });
      if (!error) { setBad(''); if (data) return true; break; } setBad('Sending your move again'); await new Promise(x => setTimeout(x, 1500));
    }
    now.current = { ...was, v: -1, state: null }; await pull(); return false;
  }, [token, key, pull]);
  return { t, bad, pull, put };
}
