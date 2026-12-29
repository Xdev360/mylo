'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/account/supabase';

/* Shared house visits (supabase/migrations/20261216_house_visits.sql): one
   row per visit, seen by the host and every guest. */
export type VisitRoom = 'living' | 'bedroom' | 'gym' | 'garden';
/* `here` is who is inside right now (user id to the last time their phone said
   so), so a chat card or the pill outside the room can say it too. */
export type VisitState = { tv?: boolean; lamp?: boolean; style?: string; film?: string; movieAt?: string; here?: Record<string, number> };
const HERE_FOR = 45_000;
export const insideNow = (v: Pick<HouseVisit, 'state' | 'status'> | null | undefined, now: number) =>
  v && v.status !== 'ended' ? Object.entries(v.state.here ?? {}).filter(([, t]) => now - t < HERE_FOR).map(([id]) => id) : [];
/* A clock for the above, a beat every ten seconds. */
export function useNow(every = 10_000) {
  const [now, setNow] = useState(0);
  useEffect(() => { const f = () => setNow(Date.now()); const a = setTimeout(f, 0); const t = setInterval(f, every); return () => { clearTimeout(a); clearInterval(t); }; }, [every]);
  return now;
}
export type HouseVisit = {
  id: string; host: string; guests: string[]; room: VisitRoom; activity: string;
  status: 'invited' | 'live' | 'ended'; state: VisitState;
  created_at: string; started_at: string | null; ended_at: string | null; ended_by: string | null;
};

export async function createVisit(room: VisitRoom, activity: string, guests: string[], style?: string) {
  const { data, error } = await supabase().from('house_visits')
    .insert({ room, activity, guests, state: style ? { style } : {} }).select('*').single();
  if (error) throw error;
  return data as HouseVisit;
}

export async function setVisit(id: string, patch: Partial<Pick<HouseVisit, 'status' | 'state' | 'started_at' | 'ended_at' | 'ended_by'>>) {
  const { error } = await supabase().from('house_visits').update(patch).eq('id', id);
  if (error) throw error;
}

/* One visit, kept live: status and the room's state change for everyone. */
export function useHouseVisit(id: string) {
  const [v, setV] = useState<HouseVisit | null | undefined>(undefined);
  const load = useCallback(async () => {
    if (!id) return;
    const { data } = await supabase().from('house_visits').select('*').eq('id', id).maybeSingle();
    setV((data as HouseVisit | null) ?? null);
  }, [id]);
  useEffect(() => {
    if (!id) return;
    const t = setTimeout(() => void load(), 0);
    const ch = supabase().channel(`hv-row-${id}-${Math.random().toString(36).slice(2, 8)}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'house_visits', filter: `id=eq.${id}` }, p => setV(p.new as HouseVisit))
      .subscribe();
    return () => { clearTimeout(t); void supabase().removeChannel(ch); };
  }, [id, load]);
  return [v, setV] as const;
}

/* Visits you host or are invited to that are not over (last two days). */
export function useMyVisits(uid: string | null | undefined) {
  const [list, setList] = useState<HouseVisit[]>([]);
  useEffect(() => {
    if (!uid) return;
    let live = true;
    const since = () => new Date(Date.now() - 2 * 864e5).toISOString();
    const load = () => void supabase().from('house_visits').select('*').neq('status', 'ended').gte('created_at', since()).order('created_at', { ascending: false }).limit(10)
      .then(({ data }) => { if (live) setList((data ?? []) as HouseVisit[]); });
    load();
    // Someone invites you, comes in, goes out or ends it: it shows at once.
    const ch = supabase().channel(`hv-mine-${Math.random().toString(36).slice(2, 8)}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'house_visits' }, p => setList(l => [p.new as HouseVisit, ...l.filter(x => x.id !== (p.new as HouseVisit).id)]))
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'house_visits' }, p => { const v = p.new as HouseVisit; setList(l => (v.status === 'ended' ? l.filter(x => x.id !== v.id) : l.some(x => x.id === v.id) ? l.map(x => (x.id === v.id ? v : x)) : [v, ...l])); })
      .subscribe();
    const back = () => { if (document.visibilityState === 'visible') load(); };
    document.addEventListener('visibilitychange', back);
    return () => { live = false; document.removeEventListener('visibilitychange', back); void supabase().removeChannel(ch); };
  }, [uid]);
  return list;
}
