'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { supabase } from '@/lib/account/supabase';
import { shrinkPhoto } from '@/lib/rooms/core';

/* Proof: before a task counts as done, its owner snaps a photo of it. The
   tick waits for the photo (askProof resolves true once it is saved), the
   photo lands in the vibe bucket and a row in `proofs`, and the profile's
   Goals tab shows them with a small card of the task. */

export type ProofAsk = { id: string; day: string; title: string; tag?: string | null };
export type Proof = { id: string; user_id: string; item_id: string; day: string; title: string; tag: string | null; photo_url: string; created_at: string };

let pending: (ProofAsk & { resolve: (ok: boolean) => void }) | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach(f => f());
const proofAsk = () => pending;
const onProofAsk = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const useProofAsk = () => useSyncExternalStore(onProofAsk, proofAsk, () => null);

/* Opens the camera sheet; true once the photo is saved, false if they back out. */
export function askProof(a: ProofAsk): Promise<boolean> {
  pending?.resolve(false);
  return new Promise(resolve => { pending = { ...a, resolve }; emit(); });
}
export function settleProof(ok: boolean) {
  const p = pending; pending = null; emit(); p?.resolve(ok);
}

async function toBlob(dataUrl: string) { return (await fetch(dataUrl)).blob(); }

export async function saveProof(a: ProofAsk, file: File): Promise<'ok' | 'signed-out' | 'failed'> {
  const sb = supabase();
  const { data: u } = await sb.auth.getUser();
  if (!u.user) return 'signed-out';
  try {
    const blob = await toBlob(await shrinkPhoto(file, 1280));
    const safe = a.id.replace(/[^a-z0-9_-]/gi, '').slice(0, 40) || 'task';
    const path = `${u.user.id}/proof-${safe}-${a.day}-${Date.now().toString(36)}.jpg`;
    const { error } = await sb.storage.from('vibe').upload(path, blob, { contentType: 'image/jpeg', upsert: false });
    if (error) return 'failed';
    const url = sb.storage.from('vibe').getPublicUrl(path).data.publicUrl;
    const { error: e2 } = await sb.from('proofs').upsert({ user_id: u.user.id, item_id: a.id, day: a.day, title: a.title.slice(0, 140), tag: a.tag ?? null, photo_url: url }, { onConflict: 'user_id,item_id,day' });
    if (e2) return 'failed';
    bump();
    return 'ok';
  } catch { return 'failed'; }
}

/* Unticking takes the proof back off the profile. */
export async function dropProof(id: string, day: string) {
  const sb = supabase();
  const { data: u } = await sb.auth.getUser();
  if (!u.user) return;
  await sb.from('proofs').delete().eq('user_id', u.user.id).eq('item_id', id).eq('day', day);
  bump();
}

let version = 0;
const vsubs = new Set<() => void>();
function bump() { version++; vsubs.forEach(f => f()); }
const useVersion = () => useSyncExternalStore(f => { vsubs.add(f); return () => { vsubs.delete(f); }; }, () => version, () => 0);

/* Someone's proofs, newest first. */
export function useProofs(userId: string | null | undefined) {
  const v = useVersion();
  const [list, setList] = useState<Proof[] | null>(null);
  useEffect(() => {
    if (!userId) return;
    let live = true;
    void supabase().from('proofs').select('*').eq('user_id', userId).order('created_at', { ascending: false }).limit(60)
      .then(({ data }) => { if (live) setList((data ?? []) as Proof[]); });
    return () => { live = false; };
  }, [userId, v]);
  return list;
}
