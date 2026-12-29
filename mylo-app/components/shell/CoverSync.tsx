'use client';

import { useEffect, useRef } from 'react';
import { useLocal } from '@/lib/core/local';
import { useSession } from '@/lib/account/session';
import { supabase } from '@/lib/account/supabase';
import { DEFAULT_ROOM, type RoomState } from '@/components/profile/room-data';
import { useStreak } from '@/lib/goals';
import { levelOf, useXp } from '@/lib/rewards';
import { useProfile } from '@/lib/account/profile';

/* The profile cover lives on the device (the room you dressed, or a photo);
   this copies it to the account (profiles.cover) so friends see the same
   cover. A photo is uploaded once to avatars/<you>/cover-<time>.jpg. */
export default function CoverSync() {
  const { user } = useSession();
  const [room] = useLocal<RoomState>('mylo.profile.room.v1', DEFAULT_ROOM);
  const [photo] = useLocal<string | null>('mylo.profile.coverphoto.v1', null);
  const sent = useRef<string>('');
  const uploaded = useRef<{ from: string; url: string } | null>(null);
  useEffect(() => {
    if (!user) return;
    const key = JSON.stringify([room, photo]);
    if (key === sent.current) return;
    const t = setTimeout(async () => {
      const sb = supabase();
      let url: string | null = null;
      try {
        if (photo && photo.startsWith('data:')) {
          if (uploaded.current?.from === photo) url = uploaded.current.url;
          else {
            const blob = await (await fetch(photo)).blob();
            const path = `${user.id}/cover-${Date.now()}.jpg`;
            const { error } = await sb.storage.from('avatars').upload(path, blob, { upsert: true, contentType: 'image/jpeg' });
            if (error) return;
            url = sb.storage.from('avatars').getPublicUrl(path).data.publicUrl;
            uploaded.current = { from: photo, url };
          }
        } else if (photo) url = photo;
        const { error } = await sb.from('profiles').update({ cover: { room, photo: url } }).eq('id', user.id);
        if (!error) sent.current = key;
      } catch { /* try again next change */ }
    }, 1200);
    return () => clearTimeout(t);
  }, [user, room, photo]);
  useCardSync(user?.id ?? null);
  return null;
}

/* The numbers a shared profile link shows (profiles.card): streak (only if
   you show it on your profile), level and XP. Sent when they change. */
function useCardSync(uid: string | null) {
  const streak = useStreak();
  const xp = useXp();
  const { profile } = useProfile();
  const sent = useRef('');
  useEffect(() => {
    if (!uid) return;
    const l = levelOf(xp);
    const card = { streak: profile.showStreak ? streak : null, level: { id: l.level.id, name: l.level.name, number: l.number }, xp };
    const key = JSON.stringify(card);
    if (key === sent.current) return;
    const t = setTimeout(async () => {
      const { error } = await supabase().from('profiles').update({ card: { ...card, at: new Date().toISOString() } }).eq('id', uid);
      if (!error) sent.current = key;
    }, 2500);
    return () => clearTimeout(t);
  }, [uid, streak, xp, profile.showStreak]);
}
