'use client';

import { useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/account/supabase';
import { useSession } from '@/lib/account/session';
import { useLook } from '@/lib/mylo';
import { CATEGORIES_KEY, useCategoryStore } from '@/lib/goals';
import { MILESTONES_KEY, useMilestones, type Milestone } from '@/lib/apps';
import {
  K, onSharedWrite, setAccountMe, writeShared, type Comment, type Friend, type Person, type Post, type ReactionKey
} from '@/lib/social';

/* Vibe and friends, on the account.

   The feed screens keep reading and writing the shared device copy (lib/social),
   so they stay instant. This keeps that copy and the account the same:

   - Every change made here is compared with what was there before and the
     difference is sent: a new post, a deleted one, a reaction, a comment, a
     friend added or removed, someone blocked.
   - The account's copy comes back when the app opens, when it comes back to
     the front, and every 40 seconds while it is open, and replaces the device
     copy. Posts still on their way up are kept until the account has them.
   - Who can see a post is decided by the database (vibe_posts policies): you,
     your friends and the people in a room with you, never across a block.

   Photos go to the public `vibe` bucket under your own folder; the post keeps
   their links instead of the pictures themselves. */

type Row = { id: string; author: string; kind: Post['kind']; text: string; data: Record<string, unknown>; created_at: string };
type Prof = { id: string; username: string | null; display_name: string | null };

const personOf = (p?: Prof): Person => ({ name: p?.display_name?.trim() || p?.username || 'Someone', handle: p?.username || p?.id.slice(0, 8) || 'someone' });
/* Your look onto your account, so others see your Mylo. Tries again once. */
async function saveLook(look: unknown) {
  if (!look || typeof look !== 'object') return;
  for (let i = 0; i < 2; i++) {
    const { error } = await supabase().rpc('set_my_look', { p_look: look });
    if (!error) return;
    console.warn('[mylo] look not saved', error.message);
    await new Promise(r => setTimeout(r, 3000));
  }
}
const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

/* The book a line came from, if what was saved really looks like one. */
const bookOf = (b: unknown): Post['book'] => { const v = b as { id?: unknown; say?: unknown } | null | undefined; return v && typeof v.id === 'string' ? { id: v.id.slice(0, 80), say: typeof v.say === 'string' ? v.say.slice(0, 160) : undefined } : undefined; };

export default function SocialSync() {
  const { user, profile } = useSession();
  const uid = user?.id ?? null;
  const myHandle = (profile?.username as string | undefined) ?? null;
  const pending = useRef(new Set<string>());
  const handles = useRef(new Map<string, string>()); // handle -> user id
  const handle = useRef(myHandle);
  useEffect(() => { handle.current = myHandle; }, [myHandle]);
  const pullRef = useRef<() => Promise<void>>(async () => {});
  const myName = (profile?.display_name as string | undefined)?.trim() || myHandle;
  /* Your Mylo's look goes on the account (profiles.look), so friends see the
     Mylo you made. A device with no look of its own takes the account's. */
  const [look, setLook] = useLook();
  const lookReady = useRef<string | null>(null);
  useEffect(() => {
    if (!uid) { lookReady.current = null; return; }
    if (lookReady.current === uid) return;
    let alive = true;
    void supabase().from('profiles').select('look').eq('id', uid).maybeSingle().then(({ data }) => {
      if (!alive) return;
      let own = false;
      try { own = !!localStorage.getItem('mylo.world.look.v1'); } catch { /* blocked */ }
      // The account's Mylo wins over a copy left on this phone, so a fix or a
      // change made on another device is never undone by an old local copy.
      const remote = data?.look && typeof data.look === 'object' && Object.keys(data.look as object).length ? data.look as object : null;
      if (remote) setLook(l => ({ ...l, ...remote }));
      else if (own) { try { void saveLook(JSON.parse(localStorage.getItem('mylo.world.look.v1') ?? 'null')); } catch { /* next change sends it */ } }
      lookReady.current = uid;
    });
    return () => { alive = false; };
  }, [uid, setLook]);
  const lookJson = JSON.stringify(look);
  useEffect(() => {
    if (!uid || lookReady.current !== uid) return;
    const t = setTimeout(() => { void saveLook(JSON.parse(lookJson)); }, 1500);
    return () => clearTimeout(t);
  }, [uid, lookJson]);

  /* Your goal categories go on the account too (app_state.prefs). */
  const [cats, setCats] = useCategoryStore();
  const catsReady = useRef<string | null>(null);
  useEffect(() => {
    if (!uid || catsReady.current === uid) return;
    let alive = true;
    void supabase().from('app_state').select('prefs').eq('user_id', uid).maybeSingle().then(({ data }) => {
      if (!alive) return;
      let own = false;
      try { own = !!localStorage.getItem(CATEGORIES_KEY); } catch { /* blocked */ }
      const remote = (data?.prefs as { categories?: unknown } | null)?.categories;
      if (!own && Array.isArray(remote) && remote.length) setCats(remote as typeof cats);
      catsReady.current = uid;
    });
    return () => { alive = false; };
  }, [uid, setCats]);
  const catsJson = JSON.stringify(cats);
  useEffect(() => {
    if (!uid || catsReady.current !== uid) return;
    const t = setTimeout(async () => {
      const sb = supabase();
      const { data } = await sb.from('app_state').select('prefs').eq('user_id', uid).maybeSingle();
      if (data) await sb.from('app_state').update({ prefs: { ...(data.prefs ?? {}), categories: JSON.parse(catsJson) } }).eq('user_id', uid);
    }, 1500);
    return () => clearTimeout(t);
  }, [uid, catsJson]);

  /* Milestones go on the account (app_state.prefs.milestones). Signing in
     on a phone joins its milestones with the account's, by id. */
  const [miles] = useMilestones();
  const milesReady = useRef<string | null>(null);
  const [milesTick, setMilesTick] = useState(0);
  useEffect(() => {
    if (!uid || milesReady.current === uid) return;
    let alive = true;
    void supabase().from('app_state').select('prefs').eq('user_id', uid).maybeSingle().then(({ data }) => {
      if (!alive) return;
      const remote = (data?.prefs as { milestones?: unknown } | null)?.milestones;
      if (Array.isArray(remote) && remote.length) {
        writeShared<Milestone[]>(MILESTONES_KEY, local => {
          const ids = new Set(local.map(m => m.id));
          return [...local, ...(remote as Milestone[]).filter(m => m && typeof m.id === 'string' && !ids.has(m.id))];
        }, [], true);
      }
      milesReady.current = uid;
      setMilesTick(t => t + 1);
    });
    return () => { alive = false; };
  }, [uid]);
  const milesJson = JSON.stringify(miles);
  useEffect(() => {
    if (!uid || milesReady.current !== uid) return;
    const t = setTimeout(async () => {
      const sb = supabase();
      const { data } = await sb.from('app_state').select('prefs').eq('user_id', uid).maybeSingle();
      if (data) await sb.from('app_state').update({ prefs: { ...(data.prefs ?? {}), milestones: JSON.parse(milesJson) } }).eq('user_id', uid);
      else await sb.from('app_state').insert({ user_id: uid, prefs: { milestones: JSON.parse(milesJson) } });
    }, 1500);
    return () => clearTimeout(t);
  }, [uid, milesJson, milesTick]);

  useEffect(() => { setAccountMe(uid && myHandle ? { name: myName || myHandle, handle: myHandle } : null); }, [uid, myHandle, myName]);

  useEffect(() => {
    if (!uid) return;
    const sb = supabase();
    let alive = true;

    const idOf = async (handle: string): Promise<string | null> => {
      if (handles.current.has(handle)) return handles.current.get(handle)!;
      const { data } = await sb.rpc('public_profile', { p_username: handle });
      const id = (Array.isArray(data) ? data[0] : data)?.id ?? null;
      if (id) handles.current.set(handle, id);
      return id;
    };

    const uploadPhoto = async (src: string, i: number, postId: string): Promise<string> => {
      if (!src.startsWith('data:')) return src;
      const blob = await (await fetch(src)).blob();
      const path = `${uid}/${postId}-${i}.jpg`;
      const { error } = await sb.storage.from('vibe').upload(path, blob, { contentType: 'image/jpeg', upsert: false });
      if (error && /exists/i.test(error.message)) return sb.storage.from('vibe').getPublicUrl(path).data.publicUrl;
      if (error) throw error;
      return sb.storage.from('vibe').getPublicUrl(path).data.publicUrl;
    };

    /* ── Pull ──────────────────────────────────────────────────────────── */
    const pull = async () => {
      const [{ data: rows }, { data: friends }, { data: blocks }] = await Promise.all([
        sb.from('vibe_posts').select('id,author,kind,text,data,created_at').order('created_at', { ascending: false }).limit(200),
        sb.rpc('my_friends'),
        sb.from('blocks').select('blocked')
      ]);
      if (!alive) return;
      const posts = (rows ?? []) as Row[];
      const ids = posts.map(p => p.id);
      const [{ data: reacts }, { data: comments }, { data: again }] = ids.length
        ? await Promise.all([
          sb.from('vibe_reactions').select('post_id,user_id,reaction').in('post_id', ids),
          sb.from('vibe_comments').select('id,post_id,author,text,created_at').in('post_id', ids).order('created_at'),
          sb.from('vibe_reposts').select('post_id,user_id').in('post_id', ids)
        ])
        : [{ data: [] }, { data: [] }, { data: [] }];
      const who = new Set<string>([uid, ...posts.map(p => p.author), ...(reacts ?? []).map(r => r.user_id), ...(comments ?? []).map(c => c.author), ...(again ?? []).map(x => x.user_id as string)]);
      const { data: people } = await sb.rpc('people', { p_ids: [...who] });
      if (!alive) return;
      const byId = new Map<string, Prof>(((people ?? []) as Prof[]).map(p => [p.id, p]));
      byId.forEach((p, id) => { if (p.username) handles.current.set(p.username, id); });
      ((friends ?? []) as (Prof & { status: string; incoming: boolean })[]).forEach(f => { if (f.username) handles.current.set(f.username, f.id); });

      const handleOf = (id: string) => personOf(byId.get(id)).handle;
      const server: Post[] = posts.map(r => {
        const d = r.data ?? {};
        const rx: Record<string, ReactionKey> = {};
        (reacts ?? []).filter(x => x.post_id === r.id).forEach(x => { rx[handleOf(x.user_id)] = x.reaction as ReactionKey; });
        const cm: Comment[] = (comments ?? []).filter(c => c.post_id === r.id).map(c => ({ id: c.id, by: personOf(byId.get(c.author)), text: c.text, at: Date.parse(c.created_at), likes: [] }));
        return {
          id: r.id, kind: r.kind, by: personOf(byId.get(r.author)), at: Date.parse(r.created_at), audience: 'Friends', text: r.text,
          saidBy: d.saidBy as string | undefined, tone: d.tone as Post['tone'], size: d.size as Post['size'],
          photos: d.photos as string[] | undefined, filter: d.filter as Post['filter'], crop: d.crop as Post['crop'], sticker: d.sticker as Post['sticker'], pattern: d.pattern as string | undefined, book: bookOf(d.book), play: typeof d.play === 'string' && /^(chess|rush|scrabble|hide)$/.test(d.play) ? d.play : undefined,
          reactions: rx, comments: cm, reposts: [...new Set([...(Array.isArray(d.reposts) ? d.reposts as string[] : []), ...(again ?? []).filter(x => x.post_id === r.id).map(x => handleOf(x.user_id))])]
        };
      });
      const have = new Set(server.map(p => p.id));
      writeShared<Post[]>(K.posts, prev => {
        const keep = prev.filter(p => pending.current.has(p.id) && !have.has(p.id));
        // Comment likes are kept on this device.
        const likes = new Map(prev.flatMap(p => p.comments.map(c => [c.id, c.likes] as const)));
        return [...keep, ...server.map(p => ({ ...p, comments: p.comments.map(c => ({ ...c, likes: likes.get(c.id) ?? [] })) }))];
      }, [], true);

      writeShared<Friend[]>(K.friends, prev => {
        const loved = new Set(prev.filter(f => f.loved).map(f => f.handle));
        return ((friends ?? []) as (Prof & { status: string; incoming: boolean; since: string })[])
          .filter(f => f.status === 'accepted' && f.username)
          .map(f => ({ ...personOf(f), id: f.id, addedAt: Date.parse(f.since), loved: loved.has(f.username!) }));
      }, [], true);
      writeShared<Request[]>(REQ_KEY, ((friends ?? []) as (Prof & { status: string; incoming: boolean; since: string })[])
        .filter(f => f.status === 'pending' && f.username)
        .map(f => ({ ...personOf(f), id: f.id, incoming: f.incoming, at: Date.parse(f.since) })), [], true);

      const blockedIds = ((blocks ?? []) as { blocked: string }[]).map(b => b.blocked);
      if (blockedIds.length) {
        const { data: bp } = await sb.from('profiles').select('id,username').in('id', blockedIds);
        writeShared<string[]>(K.blocked, ((bp ?? []) as Prof[]).map(p => p.username!).filter(Boolean), [], true);
      } else writeShared<string[]>(K.blocked, [], [], true);
    };
    pullRef.current = pull;

    /* ── Push ──────────────────────────────────────────────────────────── */
    onSharedWrite(K.posts, (a, b) => {
      const prev = (a ?? []) as Post[]; const next = (b ?? []) as Post[];
      const before = new Map(prev.map(p => [p.id, p]));
      const after = new Map(next.map(p => [p.id, p]));
      const mine = (p: Post) => p.by.handle === handle.current || p.by.handle === 'you';
      void (async () => {
        for (const p of next) {
          const old = before.get(p.id);
          if (!old && mine(p)) {
            // A new post of mine.
            const id = isUuid(p.id) ? p.id : crypto.randomUUID();
            pending.current.add(p.id);
            try {
              const photos = p.photos ? await Promise.all(p.photos.map((s, i) => uploadPhoto(s, i, id))) : undefined;
              const data = { saidBy: p.saidBy, tone: p.tone, size: p.size, photos, filter: p.filter, crop: p.crop, sticker: p.sticker, pattern: p.pattern, book: p.book, play: p.play, reposts: [] };
              const { error } = await sb.from('vibe_posts').insert({ id, kind: p.kind, text: p.text.slice(0, 500), data });
              if (error) throw error;
              await pull();
            } catch { /* stays on the device until the next try */ }
            finally { pending.current.delete(p.id); }
            continue;
          }
          if (!old) continue;
          // My reaction changed.
          const h = handle.current;
          const was = h ? old.reactions[h] : undefined;
          const now = h ? p.reactions[h] : undefined;
          if (was !== now) {
            if (now) await sb.from('vibe_reactions').upsert({ post_id: p.id, user_id: uid, reaction: now });
            else await sb.from('vibe_reactions').delete().eq('post_id', p.id).eq('user_id', uid);
          }
          // Comments I added or removed.
          const oldIds = new Set(old.comments.map(c => c.id));
          const newIds = new Set(p.comments.map(c => c.id));
          for (const c of p.comments) {
            if (!oldIds.has(c.id) && c.text.trim()) {
              await sb.from('vibe_comments').insert({ ...(isUuid(c.id) ? { id: c.id } : {}), post_id: p.id, text: c.text.slice(0, 500) });
            }
          }
          for (const c of old.comments) if (!newIds.has(c.id) && isUuid(c.id)) await sb.from('vibe_comments').delete().eq('id', c.id);
          // My repost is a row of its own, so it stays whoever wrote the post.
          if (h && !mine(p) && old.reposts.includes(h) !== p.reposts.includes(h)) {
            if (p.reposts.includes(h)) await sb.from('vibe_reposts').upsert({ post_id: p.id, user_id: uid });
            else await sb.from('vibe_reposts').delete().eq('post_id', p.id).eq('user_id', uid);
          }
          // Reposts of my own posts are kept in the post's details.
          if (mine(p) && JSON.stringify(old.reposts) !== JSON.stringify(p.reposts)) {
            const { data } = await sb.from('vibe_posts').select('data').eq('id', p.id).maybeSingle();
            if (data) await sb.from('vibe_posts').update({ data: { ...data.data, reposts: p.reposts.filter(x => x === h) } }).eq('id', p.id);
          }
        }
        for (const p of prev) if (!after.has(p.id) && mine(p) && isUuid(p.id)) await sb.from('vibe_posts').delete().eq('id', p.id);
      })();
    });

    onSharedWrite(K.friends, (a, b) => {
      const prev = new Set(((a ?? []) as Friend[]).map(f => f.handle));
      const next = new Set(((b ?? []) as Friend[]).map(f => f.handle));
      void (async () => {
        for (const h of next) if (!prev.has(h)) await sb.rpc('friend_request', { p_username: h });
        for (const h of prev) if (!next.has(h)) { const id = await idOf(h); if (id) await sb.rpc('friend_remove', { p_other: id }); }
        await pull();
      })();
    });

    onSharedWrite(K.blocked, (a, b) => {
      const prev = new Set((a ?? []) as string[]); const next = new Set((b ?? []) as string[]);
      void (async () => {
        for (const h of next) if (!prev.has(h)) { const id = await idOf(h); if (id) await sb.rpc('set_block', { p_other: id, p_on: true }); }
        for (const h of prev) if (!next.has(h)) { const id = await idOf(h); if (id) await sb.rpc('set_block', { p_other: id, p_on: false }); }
      })();
    });

    void pull();
    // New posts and likes arrive live; a short wait folds a burst into one pull.
    let soon: ReturnType<typeof setTimeout> | null = null;
    const nudge = () => { if (soon) clearTimeout(soon); soon = setTimeout(() => { soon = null; void pull(); }, 600); };
    const live = sb.channel(`vibe-${uid}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'vibe_posts' }, nudge)
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'vibe_posts' }, nudge)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'vibe_reactions' }, nudge)
      .subscribe();
    // Comments are not live, so they are fetched: often on the feed, now and then elsewhere.
    let beat = 0;
    const t = window.setInterval(() => { beat++; if (document.visibilityState === 'visible' && (beat % 5 === 0 || /^\/(feed|vibes|u|profile)\b/.test(location.pathname))) void pull(); }, 40000);
    const vis = () => { if (document.visibilityState === 'visible') void pull(); };
    document.addEventListener('visibilitychange', vis);
    window.addEventListener('mylo:social-refresh', vis);
    return () => {
      alive = false; clearInterval(t); if (soon) clearTimeout(soon); void sb.removeChannel(live);
      document.removeEventListener('visibilitychange', vis);
      window.removeEventListener('mylo:social-refresh', vis);
      onSharedWrite(K.posts, null); onSharedWrite(K.friends, null); onSharedWrite(K.blocked, null);
    };
  }, [uid]);

  return null;
}

/* Friend requests waiting on someone, both ways. */
export const REQ_KEY = 'mylo.social.requests.v1';
export type Request = Person & { id: string; incoming: boolean; at: number };

/* Answers a request; the lists refresh once the account has it. */
export async function respondFriend(id: string, accept: boolean) {
  await supabase().rpc('friend_respond', { p_other: id, p_accept: accept });
  window.dispatchEvent(new Event('mylo:social-refresh'));
}

/* Sends a request by username. Says whether that person exists. */
export async function requestFriend(handle: string): Promise<'pending' | 'friends' | 'missing' | 'self' | 'blocked' | 'error'> {
  const { data, error } = await supabase().rpc('friend_request', { p_username: handle });
  if (error) return 'error';
  window.dispatchEvent(new Event('mylo:social-refresh'));
  return data as 'pending' | 'friends' | 'missing' | 'self' | 'blocked';
}
