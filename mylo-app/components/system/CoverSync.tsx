'use client';

import { useEffect, useRef } from 'react';
import { useLocal } from '@/lib/local';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { DEFAULT_ROOM, type RoomState } from '@/components/profile/room-data';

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
  return null;
}
