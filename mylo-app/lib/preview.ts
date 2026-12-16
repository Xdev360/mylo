'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { cleanUsername } from '@/lib/profile';
import type { Look } from '@/lib/world';

/* The mini profile people see when a profile link is shared: on the share
   screen, under a link sent in a chat, and in the picture other apps show
   (app/u/[name]/opengraph-image). One row from profile_preview(). */
export type CardStats = { streak?: number | null; level?: { id: string; name: string; number: number } | null; xp?: number | null };
export type PreviewProof = { title: string; photo: string; day: string };
export type Preview = {
  id: string; username: string; name: string; photo: string | null; badge: string | null;
  look: Partial<Look> | null; bio: string | null; visible: boolean; tie: 'friends' | 'sent' | 'incoming' | null;
  cover: { room?: unknown; photo?: string | null } | null; card: CardStats | null; verified: boolean; proofs: PreviewProof[];
};

type Row = {
  id: string; username: string; display_name: string | null; avatar_url: string | null; badge: string | null; look: Partial<Look> | null;
  bio: string | null; visible: boolean | null; friend: Preview['tie']; cover: Preview['cover']; card: CardStats | null; verified: boolean | null; proofs: PreviewProof[] | null;
};
export const toPreview = (d: Row): Preview => ({
  id: d.id, username: d.username, name: d.display_name || d.username, photo: d.avatar_url, badge: d.badge, look: d.look,
  bio: d.bio, visible: d.visible !== false, tie: d.friend ?? null, cover: d.cover ?? null, card: d.card ?? null,
  verified: Boolean(d.verified), proofs: Array.isArray(d.proofs) ? d.proofs : []
});

/* A profile link in any text: ours, on any of the app's addresses. */
export const PROFILE_LINK = /(?:https?:\/\/)?(?:app\.)?(?:staymylo\.com|mylo\.vercel\.app|mylo-app[a-z0-9-]*\.vercel\.app|localhost:\d+)\/u\/@?([a-z0-9_]{3,20})\b/i;
export const profileLinkIn = (text: string | null | undefined) => (text ? text.match(PROFILE_LINK)?.[1]?.toLowerCase() ?? null : null);

const cache = new Map<string, Promise<Preview | null>>();
export function fetchPreview(username: string) {
  const key = cleanUsername(username);
  if (!cache.has(key)) {
    cache.set(key, Promise.resolve(supabase().rpc('profile_preview', { p_username: key }).maybeSingle())
      .then(({ data }) => (data ? toPreview(data as Row) : null), () => null));
    setTimeout(() => cache.delete(key), 60_000);
  }
  return cache.get(key)!;
}

export function usePreview(username: string | null | undefined) {
  const [state, setState] = useState<{ for: string; data: Preview | null; done: boolean }>({ for: '', data: null, done: false });
  useEffect(() => {
    if (!username) return;
    let live = true;
    void fetchPreview(username).then(data => { if (live) setState({ for: username, data, done: true }); });
    return () => { live = false; };
  }, [username]);
  return state.for === username ? state : { for: username ?? '', data: null, done: false };
}
