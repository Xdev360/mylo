'use client';

import { useEffect, useState } from 'react';
import { supabase } from './supabase';

/* People who match what is being typed: usernames that start with it, names
   that contain it (search_people on the server). Two letters to start. */
export type Match = { id: string; username: string; name: string; tie: 'friends' | 'sent' | 'incoming' | null };
export function usePeopleSearch(text: string) {
  const [list, setList] = useState<Match[] | null>(null);
  const q = text.trim().toLowerCase().replace(/^@/, '');
  useEffect(() => {
    if (q.length < 2) { const t = setTimeout(() => setList(null), 0); return () => clearTimeout(t); }
    let live = true;
    const t = setTimeout(async () => {
      const { data } = await supabase().rpc('search_people', { p_q: q });
      if (!live) return;
      setList(((data ?? []) as { id: string; username: string; display_name?: string | null; friend?: Match['tie'] }[])
        .map(d => ({ id: d.id, username: d.username, name: d.display_name?.trim() || d.username, tie: d.friend ?? null })));
    }, 180);
    return () => { live = false; clearTimeout(t); };
  }, [q]);
  return list;
}
