'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase';

/* Shared house visits (supabase/migrations/20261216_house_visits.sql): one
   row per visit, seen by the host and every guest. */
export type VisitRoom = 'living' | 'bedroom' | 'gym' | 'garden';
export type VisitState = { tv?: boolean; lamp?: boolean; style?: string };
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
    const { data } = await supabase().from('house_visits').select('*').eq('id', id).maybeSingle();
    setV((data as HouseVisit | null) ?? null);
  }, [id]);
  useEffect(() => {
    const t = setTimeout(() => void load(), 0);
    const ch = supabase().channel(`hv-row-${id}`)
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
    const since = new Date(Date.now() - 2 * 864e5).toISOString();
    void supabase().from('house_visits').select('*').neq('status', 'ended').gte('created_at', since).order('created_at', { ascending: false }).limit(10)
      .then(({ data }) => { if (live) setList((data ?? []) as HouseVisit[]); });
    return () => { live = false; };
  }, [uid]);
  return list;
}
