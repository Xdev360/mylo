'use client';

import { useEffect, useLayoutEffect, useState } from 'react';
import { supabase } from './supabase';
import { useSession } from './session';
import { myLetters } from './letters';
import { useDares } from '@/lib/social/dares';

/* What happened on your account lately, read from the server so it is the
   same on every phone: friends, dares, and reactions or comments on your
   Vibe posts. Shown in Notifications next to what this device keeps. */
export type Activity = {
  id: string; title: string; sub?: string; at: string; href?: string;
  icon: 'gift' | 'streak' | 'layers' | 'bolt' | 'swords' | 'chat'; tone?: 'green' | 'blue' | 'amber' | 'red';
  /* Who it is about: their picture and name lead the row, like on a phone. */
  who?: { id: string; name: string };
};
type Prof = { id: string; username: string | null; display_name: string | null };
type FriendRow = Prof & { status: string; incoming: boolean; since: string };
const nameOf = (p?: Prof | null) => p?.display_name?.trim() || p?.username || 'Someone';
const WEEKS = 3;

const CACHE = 'mylo.activity.cache.v2';

export function useActivity(): Activity[] {
  const { user } = useSession();
  const uid = user?.id ?? null;
  const { dares } = useDares();
  // Last time's list shows at once, so the page never opens blank; the
  // fresh one replaces it when it lands.
  const [server, setServerState] = useState<Activity[]>([]);
  useLayoutEffect(() => {
    try { const c = JSON.parse(localStorage.getItem(CACHE) ?? '[]') as Activity[]; if (c.length) setServerState(c); } catch { /* none yet */ }
  }, []);
  const setServer = (list: Activity[]) => { setServerState(list); try { localStorage.setItem(CACHE, JSON.stringify(list.slice(0, 60))); } catch { /* full */ } };

  useEffect(() => {
    if (!uid) return;
    let live = true;
    const load = async () => {
      const sb = supabase();
      const since = new Date(Date.now() - WEEKS * 7 * 864e5).toISOString();
      const [{ data: friends }, { data: posts }] = await Promise.all([
        sb.rpc('my_friends'),
        sb.from('vibe_posts').select('id,text,kind').eq('author', uid).gte('created_at', new Date(Date.now() - 60 * 864e5).toISOString()).limit(100)
      ]);
      const ids = ((posts ?? []) as { id: string }[]).map(p => p.id);
      const [{ data: reacts }, { data: comments }] = ids.length
        ? await Promise.all([
          sb.from('vibe_reactions').select('post_id,user_id,created_at').in('post_id', ids).neq('user_id', uid).gte('created_at', since),
          sb.from('vibe_comments').select('id,post_id,author,text,created_at').in('post_id', ids).neq('author', uid).gte('created_at', since)
        ])
        : [{ data: [] }, { data: [] }];
      const who = [...new Set([...((reacts ?? []) as { user_id: string }[]).map(r => r.user_id), ...((comments ?? []) as { author: string }[]).map(c => c.author)])];
      const { data: people } = who.length ? await sb.rpc('people', { p_ids: who }) : { data: [] };
      if (!live) return;
      const byId = new Map(((people ?? []) as Prof[]).map(p => [p.id, p]));
      const out: Activity[] = [];
      for (const f of (friends ?? []) as FriendRow[]) {
        const n = nameOf(f), href = f.username ? `/u/${f.username}` : undefined;
        if (f.status === 'accepted') out.push({ id: `fr:${f.id}`, who: { id: f.id, name: n }, title: n, sub: 'You are friends now', at: f.since, href, icon: 'chat', tone: 'green' });
        else if (!f.incoming) out.push({ id: `fs:${f.id}`, who: { id: f.id, name: n }, title: n, sub: 'Friend request sent', at: f.since, href, icon: 'chat', tone: 'blue' });
      }
      for (const r of (reacts ?? []) as { post_id: string; user_id: string; created_at: string }[]) {
        out.push({ id: `rx:${r.post_id}:${r.user_id}`, who: { id: r.user_id, name: nameOf(byId.get(r.user_id)) }, title: nameOf(byId.get(r.user_id)), sub: 'Reacted to your post', at: r.created_at, href: '/vibes', icon: 'bolt', tone: 'amber' });
      }
      for (const c of (comments ?? []) as { id: string; author: string; text: string; created_at: string }[]) {
        out.push({ id: `cm:${c.id}`, who: { id: c.author, name: nameOf(byId.get(c.author)) }, title: nameOf(byId.get(c.author)), sub: `Commented: ${c.text.slice(0, 80)}`, at: c.created_at, href: '/vibes', icon: 'chat', tone: 'blue' });
      }
      // A letter from Mylo stays here for good, so it can be opened again.
      for (const l of await myLetters().catch(() => [])) out.push({ id: `letter:${l.slug}`, title: 'A letter for you', sub: l.opened_at ? 'From Mylo. Open it again any time' : 'From Mylo. Tap to open it', at: l.sent_at, href: '/letter', icon: 'gift', tone: 'red' });
      // Rooms you joined or were added to lately.
      const { data: mine } = await sb.from('room_members').select('room_id,joined_at').eq('user_id', uid).is('archived_at', null).gte('joined_at', since);
      const rids = ((mine ?? []) as { room_id: string }[]).map(m => m.room_id);
      if (rids.length) {
        const { data: rs } = await sb.from('rooms').select('id,title,kind,created_by').in('id', rids);
        const byRoom = new Map(((rs ?? []) as { id: string; title: string | null; kind: string; created_by: string }[]).map(r => [r.id, r]));
        for (const m of (mine ?? []) as { room_id: string; joined_at: string }[]) {
          const r = byRoom.get(m.room_id);
          if (!r || r.kind !== 'space' || r.created_by === uid) continue;
          out.push({ id: `rj:${r.id}`, title: r.title || 'Your room', sub: 'You are in. Say hi', at: m.joined_at, href: `/chats/${r.id}`, icon: 'chat', tone: 'green' });
        }
      }
      // Games and reminders scheduled in your chats (coming up, or just started).
      const { data: evs } = await sb.from('messages').select('id,room_id,from_id,payload,created_at')
        .not('payload->event', 'is', null).gte('created_at', new Date(Date.now() - 30 * 864e5).toISOString()).order('created_at', { ascending: false }).limit(40);
      for (const e of (evs ?? []) as { id: string; room_id: string; from_id: string; payload: { event?: { game?: string; title?: string; at?: string }; msg_kind?: string }; created_at: string }[]) {
        const ev = e.payload?.event; if (!ev?.at || e.payload.msg_kind) continue;
        const at = Date.parse(ev.at); if (!(at > Date.now() - 3 * 3600_000)) continue;
        const name = ev.game === 'reminder' ? ev.title || 'Reminder' : ev.game && ev.game !== 'any' ? `${ev.game[0].toUpperCase()}${ev.game.slice(1)} game` : 'Game night';
        const when = new Date(at).toLocaleString('en-GB', { weekday: 'short', hour: 'numeric', minute: '2-digit' });
        out.push({ id: `ev:${e.id}`, title: name, sub: at <= Date.now() ? 'It has started' : `Coming up ${when}`, at: at <= Date.now() ? ev.at : e.created_at, href: '/chats', icon: 'bolt', tone: 'blue' });
      }
      if (!live) return;
      setServer(out);
    };
    void load();
    const again = () => void load();
    window.addEventListener('mylo:social-refresh', again);
    const vis = () => { if (document.visibilityState === 'visible') void load(); };
    document.addEventListener('visibilitychange', vis);
    return () => { live = false; window.removeEventListener('mylo:social-refresh', again); document.removeEventListener('visibilitychange', vis); };
  }, [uid]);

  const dareNotes: Activity[] = dares.flatMap((d): Activity[] => {
    const other = d.from ?? d.people[0] ?? 'Someone';
    const href = `/challenges/${encodeURIComponent(d.id)}`;
    const at = d.doneAt ?? d.startedAt ?? d.createdAt ?? new Date().toISOString();
    if (d.from) {
      if (d.status === 'offered') return [];                      // shown under Waiting on you
      if (d.status === 'active') return [{ id: `${d.id}:a`, title: other, sub: `Your dare is on: ${d.title}`, at, href, icon: 'swords' as const, tone: 'amber' as const }];
      if (d.status === 'done') return [{ id: `${d.id}:d`, title: other, sub: `You finished their dare: ${d.title}`, at, href, icon: 'swords' as const, tone: 'green' as const }];
      return [];
    }
    if (d.status === 'offered') return [{ id: `${d.id}:o`, title: other, sub: `You dared them: ${d.title}`, at, href, icon: 'swords' as const, tone: 'blue' as const }];
    if (d.status === 'active') return [{ id: `${d.id}:a`, title: other, sub: `Took your dare: ${d.title}`, at, href, icon: 'swords' as const, tone: 'amber' as const }];
    if (d.status === 'done') return [{ id: `${d.id}:d`, title: other, sub: `Did your dare: ${d.title}`, at, href, icon: 'swords' as const, tone: 'green' as const }];
    if (d.status === 'declined') return [{ id: `${d.id}:x`, title: other, sub: `Passed on your dare: ${d.title}`, at, href, icon: 'swords' as const, tone: 'red' as const }];
    return [];
  });

  return uid ? [...server, ...dareNotes] : [];
}
