'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/account/supabase';
import { useSession } from '@/lib/account/session';
import type { Person, Post, QuoteTone } from '@/lib/social';

/* Stories: a line, a photo or a post, seen by your friends and the people in
   your rooms for a day (table stories; the database hides them after that and
   decides who sees them). Views and likes go to story_views, which only the
   viewer and the story's author can read. */

export type StoryData = {
  text?: string; tone?: QuoteTone; photo?: string;
  post?: { id: string; kind: Post['kind']; text: string; saidBy?: string; tone?: QuoteTone; photo?: string; by: string };
};
export type Story = { id: string; author: string; kind: 'text' | 'photo' | 'post'; data: StoryData; at: number; seen: boolean; liked: boolean; views?: number; likes?: number;
  /* Your own story: who saw it and who liked it (likers first). */
  viewers?: { person: Person; liked: boolean }[] };
export type StoryGroup = { author: string; person: Person; mine: boolean; stories: Story[]; unseen: boolean };

type Prof = { id: string; username: string | null; display_name: string | null };
const personOf = (p?: Prof): Person => ({ name: p?.display_name?.trim() || p?.username || 'Someone', handle: p?.username || 'someone' });

export function useStories() {
  const { user } = useSession();
  const uid = user?.id ?? null;
  const [groups, setGroups] = useState<StoryGroup[]>([]);
  const [ready, setReady] = useState(false);

  const load = useCallback(async () => {
    if (!uid) { setGroups([]); setReady(true); return; }
    const sb = supabase();
    const { data: rows } = await sb.from('stories').select('id,author,kind,data,created_at').order('created_at');
    const list = (rows ?? []) as { id: string; author: string; kind: Story['kind']; data: StoryData; created_at: string }[];
    const ids = list.map(r => r.id);
    const { data: views } = ids.length ? await sb.from('story_views').select('story_id,user_id,liked').in('story_id', ids) : { data: [] };
    const v0 = (views ?? []) as { user_id: string }[];
    const authors = [...new Set([uid, ...list.map(r => r.author), ...v0.map(x => x.user_id)])];
    const { data: people } = await sb.rpc('people', { p_ids: authors });
    const byId = new Map(((people ?? []) as Prof[]).map(p => [p.id, p]));
    const v = (views ?? []) as { story_id: string; user_id: string; liked: boolean }[];
    const map = new Map<string, StoryGroup>();
    for (const r of list) {
      const mineV = v.find(x => x.story_id === r.id && x.user_id === uid);
      const others = v.filter(x => x.story_id === r.id && x.user_id !== uid);
      const s: Story = {
        id: r.id, author: r.author, kind: r.kind, data: r.data ?? {}, at: Date.parse(r.created_at),
        seen: r.author === uid || !!mineV, liked: !!mineV?.liked,
        ...(r.author === uid ? { views: others.length, likes: others.filter(x => x.liked).length,
          viewers: [...others].sort((a, b) => Number(b.liked) - Number(a.liked)).map(x => ({ person: personOf(byId.get(x.user_id)), liked: !!x.liked })) } : {})
      };
      if (!map.has(r.author)) map.set(r.author, { author: r.author, person: personOf(byId.get(r.author)), mine: r.author === uid, stories: [], unseen: false });
      const g = map.get(r.author)!;
      g.stories.push(s);
      if (!s.seen) g.unseen = true;
    }
    const all = [...map.values()];
    // Yours first, then the ones you have not seen, newest first.
    all.sort((a, b) => Number(b.mine) - Number(a.mine) || Number(b.unseen) - Number(a.unseen) || (b.stories.at(-1)!.at - a.stories.at(-1)!.at));
    setGroups(all);
    setReady(true);
  }, [uid]);

  useEffect(() => {
    void load();
    const f = () => void load();
    window.addEventListener('mylo:stories', f);
    return () => window.removeEventListener('mylo:stories', f);
  }, [load]);

  return { groups, ready, reload: load, uid };
}

const bump = () => window.dispatchEvent(new Event('mylo:stories'));

export async function addStory(kind: Story['kind'], data: StoryData): Promise<boolean> {
  const sb = supabase();
  const { data: u } = await sb.auth.getUser();
  if (!u.user) return false;
  if (data.photo?.startsWith('data:')) {
    const blob = await (await fetch(data.photo)).blob();
    const path = `${u.user.id}/story-${crypto.randomUUID()}.jpg`;
    const { error } = await sb.storage.from('vibe').upload(path, blob, { contentType: 'image/jpeg' });
    if (error) return false;
    data = { ...data, photo: sb.storage.from('vibe').getPublicUrl(path).data.publicUrl };
  }
  const { error } = await sb.from('stories').insert({ kind, data });
  if (!error) bump();
  return !error;
}

/* A post, as a story: a copy of what it says, so the story still reads if
   the post is deleted later. Photos already on the account keep their link. */
export function postToStory(p: Post): StoryData {
  const photo = p.photos?.[0];
  return { post: { id: p.id, kind: p.kind, text: p.text, saidBy: p.saidBy, tone: p.tone, photo: photo && !photo.startsWith('data:') ? photo : undefined, by: p.by.name } };
}

export async function markSeen(id: string, liked?: boolean) {
  const sb = supabase();
  const { data: u } = await sb.auth.getUser();
  if (!u.user) return;
  await sb.from('story_views').upsert({ story_id: id, user_id: u.user.id, ...(liked === undefined ? {} : { liked }) }, { onConflict: 'story_id,user_id', ignoreDuplicates: liked === undefined });
}

export async function deleteStory(id: string) {
  await supabase().from('stories').delete().eq('id', id);
  bump();
}
