'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/account/supabase';
import { addDays, iso, todayIso } from '@/lib/core/dates';

/* Today's counts for you and the people you share a room or chat with (or one
   room). Only counts come back: nobody's task titles leave their account.
   Refreshed every 45 seconds and whenever you come back to the app. */
export type DayPerson = { id: string; name: string; username: string; photo: string | null; look: Record<string, unknown> | null; done: number; total: number; me: boolean };

export function useDayCircle(room?: string | null) {
  const [people, setPeople] = useState<DayPerson[] | null>(null);
  useEffect(() => {
    let live = true;
    const sb = supabase();
    const load = async () => {
      const [{ data: u }, res] = await Promise.all([
        sb.auth.getUser(),
        room ? sb.rpc('room_day', { p_room: room, p_day: todayIso() }) : sb.rpc('circle_day', { p_day: todayIso() })
      ]);
      if (!live) return;
      if (res.error) { setPeople(p => p ?? []); return; }
      const me = u.user?.id;
      type Row = { user_id: string; username: string | null; display_name: string | null; avatar_url: string | null; look: Record<string, unknown> | null; done: number; total: number };
      setPeople(((res.data ?? []) as Row[]).map(r => ({
        id: r.user_id, name: r.user_id === me ? 'You' : (r.display_name || r.username || 'Someone'), username: r.username ?? '',
        photo: r.avatar_url, look: r.look, done: r.done, total: r.total, me: r.user_id === me
      })));
    };
    void load().catch(() => { if (live) setPeople(p => p ?? []); });
    const t = window.setInterval(() => { void load().catch(() => {}); }, 45000);
    const vis = () => { if (document.visibilityState === 'visible') void load().catch(() => {}); };
    document.addEventListener('visibilitychange', vis);
    return () => { live = false; window.clearInterval(t); document.removeEventListener('visibilitychange', vis); };
  }, [room]);
  return people;
}

/* Who is ahead: most done, then the larger share, then the name. */
export const ranked = (list: DayPerson[]) => [...list].sort((a, b) =>
  b.done - a.done || (b.total ? b.done / b.total : 0) - (a.total ? a.done / a.total : 0) || a.name.localeCompare(b.name));
export const dayXp = (p: DayPerson) => Math.min(120, p.done * 20 + (p.total > 0 && p.done === p.total ? 25 : 0));

/* The week (from Monday) or the month so far, for the leaderboard. */
export type Range = 'week' | 'month';
function rangeDays(range: Range, now = new Date()) {
  const from = range === 'month' ? new Date(now.getFullYear(), now.getMonth(), 1) : addDays(now, -((now.getDay() + 6) % 7));
  const days: string[] = [];
  for (let d = from; iso(d) <= iso(now); d = addDays(d, 1)) days.push(iso(d));
  return days;
}
type Row = { user_id: string; username: string | null; display_name: string | null; avatar_url: string | null; look: Record<string, unknown> | null; done: number; total: number };
export function useBoard(range: Range, room?: string | null) {
  const key = `${range}:${room ?? ''}`;
  const [got, setGot] = useState<{ key: string; people: DayPerson[] } | null>(null);
  useEffect(() => {
    let live = true;
    const sb = supabase();
    const load = async () => {
      const days = rangeDays(range);
      const { data: u } = await sb.auth.getUser();
      const res = await sb.rpc('circle_board', { p_from: days[0], p_to: days[days.length - 1], p_room: room ?? null });
      let rows = (res.data ?? []) as Row[];
      if (res.error) {
        // An older server only counts a day at a time: add the days up here.
        const all = await Promise.all(days.map(d => room ? sb.rpc('room_day', { p_room: room, p_day: d }) : sb.rpc('circle_day', { p_day: d })));
        const sum = new Map<string, Row>();
        for (const r of all) for (const x of (r.data ?? []) as Row[]) { const s = sum.get(x.user_id); if (s) { s.done += x.done; s.total += x.total; } else sum.set(x.user_id, { ...x }); }
        rows = [...sum.values()];
      }
      if (!live) return;
      const me = u.user?.id;
      setGot({ key, people: rows.map(r => ({ id: r.user_id, name: r.user_id === me ? 'You' : (r.display_name || r.username || 'Someone'), username: r.username ?? '', photo: r.avatar_url, look: r.look, done: r.done, total: r.total, me: r.user_id === me })) });
    };
    const go = () => { void load().catch(() => { if (live) setGot(g => g?.key === key ? g : { key, people: [] }); }); };
    go();
    const vis = () => { if (document.visibilityState === 'visible') go(); };
    document.addEventListener('visibilitychange', vis);
    return () => { live = false; document.removeEventListener('visibilitychange', vis); };
  }, [range, room, key]);
  return got?.key === key ? got.people : null;
}
