'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocal } from '@/lib/core/local';
import { supabase } from '@/lib/account/supabase';
import { useSession } from '@/lib/account/session';
import { BOOKS } from '@/lib/reads/books';
import { firstName, msgs, useRooms } from '@/lib/rooms';
import { faceOf, lookOfHandle } from '@/lib/rooms/remote';
import { ago, toneOf, uid, useHidden, useMe, useMuted, useBlocked, usePosts, type Post } from '@/lib/social';
import { L, state } from './kit';
import { openLine } from './live';
import type { Line, Note, Pal, Progress, ReadsApi, Shelf } from './reads';

/* What Reads knows, from the app's own stores. A shared line is a quote post
   on Vibe with the book on it, so the same people see it, love it, repost it
   and can report it. Reviews, club talk and how far you are live in
   reads_notes and reads_progress (supabase/migrations/20270105_reads.sql). */
const SHELF: Shelf[] = [];
const link = (path: string) => `${typeof window === 'undefined' ? 'https://app.staymylo.com' : window.location.origin}${path}`;
type Row = { user_id: string; username: string | null; display_name: string | null; look: Record<string, unknown> | null };
const pal = (r: Row): Pal => ({ id: r.user_id, name: firstName(r.display_name?.trim() || r.username || 'Friend').slice(0, 18), look: L(r.look) });

export function useReads() {
  const { user, profile, name, loading } = useSession(), me = useMe(), { rooms, privates, ready } = useRooms();
  const [posts, setPosts] = usePosts(), [hidden] = useHidden(), [muted] = useMuted(), [blocked] = useBlocked();
  const [shelf, setShelf] = useLocal<Shelf[]>('mylo.reads.shelf.v1', SHELF), [goal, setGoal] = useLocal<number>('mylo.reads.goal.v1', 12);
  const mine = firstName((profile?.display_name || name || 'You').trim()).slice(0, 18);
  const now = { user, me, rooms, privates, posts, setPosts, hidden, muted, blocked, shelf, setShelf, goal, setGoal, mine }, box = useRef(now);
  useEffect(() => { box.current = now; });
  // Names of friends first, but never more than a moment for them.
  const [late0, setLate0] = useState(false); useEffect(() => { const t = setTimeout(() => setLate0(true), 2500); return () => clearTimeout(t); }, []);
  const late = useRef<ReturnType<typeof setTimeout>>(undefined);
  const api = useMemo<ReadsApi>(() => {
    const X = () => box.current;
    const place = (id: string) => [...X().rooms, ...X().privates].find(r => r.id === id);
    const save = (s: Shelf) => { clearTimeout(late.current); late.current = setTimeout(() => { if (!X().user) return; void supabase().from('reads_progress').upsert({ user_id: X().user!.id, book: s.id.slice(0, 80), title: s.t, page: s.p, pages: s.n, done: s.state === 'done', updated_at: new Date().toISOString() }).then(() => {}, () => {}); }, 1500); };
    return {
      me: { id: 'me', name: 'You', look: state.look },
      rooms: () => [...X().privates, ...X().rooms].map(r => ({ id: r.id, name: r.name })),
      lines: () => X().posts.filter(p => p.kind === 'quote' && p.book && !X().hidden.includes(p.id) && !X().muted.includes(p.by.handle) && !X().blocked.includes(p.by.handle)).sort((a, b) => b.at - a.at).slice(0, 60).map((p): Line => { const b = BOOKS.find(x => x.id === p.book!.id), k = p.by.handle, own = k === X().me.handle; return { id: p.id, who: { id: k, name: firstName(p.by.name), look: L(lookOfHandle(k)) }, mine: own, when: ago(p.at), q: p.text, say: p.book!.say ?? '', t: p.saidBy ?? b?.t ?? '', by: b?.by ?? '', book: b?.id ?? null, bg: b?.bg ?? toneOf(p.tone).bg, likes: Object.keys(p.reactions).length, on: !!p.reactions[X().me.handle], re: p.reposts.length, reOn: p.reposts.includes(X().me.handle) }; }),
      like: id => X().setPosts(l => l.map(p => { if (p.id !== id) return p; const r = { ...p.reactions }, h = X().me.handle; if (r[h]) delete r[h]; else r[h] = 'love'; return { ...p, reactions: r }; })),
      repost: id => X().setPosts(l => l.map(p => (p.id !== id ? p : { ...p, reposts: p.reposts.includes(X().me.handle) ? p.reposts.filter(h => h !== X().me.handle) : [...p.reposts, X().me.handle] }))),
      post: ({ q, say, b }) => X().setPosts(l => [{ id: uid(), kind: 'quote', by: X().me, at: Date.now(), audience: 'Friends', text: q, saidBy: b.t, tone: 'ink', size: q.length > 140 ? 'Small' : q.length > 80 ? 'Medium' : 'Large', book: { id: b.id, say: say || undefined }, reactions: {}, comments: [], reposts: [] } satisfies Post, ...l]),
      shelf: () => X().shelf, goal: () => X().goal, setGoal: n => { box.current = { ...X(), goal: n }; X().setGoal(n); },
      keep: s => { const l = [s, ...X().shelf.filter(x => x.id !== s.id)].slice(0, 300); box.current = { ...X(), shelf: l }; X().setShelf(l); if (s.state !== 'want') save(s); },
      drop: id => { const l = X().shelf.filter(x => x.id !== id); box.current = { ...X(), shelf: l }; X().setShelf(l); if (X().user) void supabase().from('reads_progress').delete().eq('user_id', X().user!.id).eq('book', id).then(() => {}, () => {}); },
      async notes(kind, book) { if (!X().user) return null; const { data, error } = await supabase().rpc('reads_notes_of', { p_kind: kind, p_book: book }); if (error) return null; return ((data ?? []) as (Row & { id: string; stars: number | null; body: string; created_at: string })[]).map((r): Note => ({ id: r.id, who: pal(r), mine: r.user_id === X().user!.id, stars: r.stars ?? 0, body: r.body, at: r.created_at })); },
      async write(kind, book, body, stars) { if (!X().user) return false; const { error } = await supabase().rpc('reads_note', { p_kind: kind, p_book: book, p_body: body, p_stars: stars ?? null }); return !error; },
      unwrite: id => void supabase().from('reads_notes').delete().eq('id', id).then(() => {}, () => {}),
      async crowd(book) { if (!X().user) return []; const { data, error } = await supabase().rpc('reads_crowd', { p_book: book }); if (error) return []; return ((data ?? []) as (Row & { page: number; pages: number; done: boolean })[]).map((r): Progress => ({ who: pal(r), mine: r.user_id === X().user!.id, p: r.page, n: r.pages, done: r.done })); },
      join: room => { const id = X().user?.id ?? 'me', c = openLine('reads', room, { id, name: X().mine }); return { wire: c.wire, people: () => c.ids().map((x): Pal => x === id ? { id: 'me', name: 'You', look: state.look } : { id: x, name: firstName(place(room)?.members.find(m => m.id === x)?.name ?? 'Friend'), look: L(faceOf(x).look) }), on: f => c.on(() => f()), close: c.close }; },
      ask: async (room, b) => { try { await msgs.send(room, { kind: 'text', text: `Read ${b.t} with me\n${link(`/reads?book=${b.id}&room=${room}`)}` }); return true; } catch { return false; } },
      send: async (room, text) => { try { await msgs.send(room, { kind: 'text', text }); return true; } catch { return false; } }
    };
  }, []);
  return { api, stamp: `${posts.length}|${posts.slice(0, 40).map(p => `${Object.keys(p.reactions).length}${p.reposts.length}`).join()}`, loading: loading || (!!user && !ready && !late0) };
}
