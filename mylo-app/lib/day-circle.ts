'use client';

import { useEffect, useState } from 'react';
import { supabase } from './supabase';
import { todayIso } from './dates';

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
        id: r.user_id, name: r.user_id === me ? 'You' : (r.username ? `@${r.username}` : r.display_name || 'Someone'), username: r.username ?? '',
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
