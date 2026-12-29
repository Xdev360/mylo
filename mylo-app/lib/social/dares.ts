'use client';

import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/account/supabase';
import { useSession } from '@/lib/account/session';
import type { Challenge } from '@/lib/apps';

/* Dares on the account (table dares). You can dare a friend or someone in one
   of your rooms; the database checks that. The one dared accepts, passes, or
   marks it done with a proof photo (dare_respond decides which moves are
   allowed). Each one shows in Challenges in the same shape as a challenge,
   with an id starting "dare:". A push goes out at every step. */

type Row = { id: string; from_user: string; to_user: string; title: string; proof: boolean; hours: number; status: string; proof_url: string | null; created_at: string; accepted_at: string | null; done_at: string | null };
type Prof = { id: string; username: string | null; display_name: string | null };
const nameOf = (p?: Prof) => p?.display_name?.trim() || p?.username || 'Someone';
const bump = () => window.dispatchEvent(new Event('mylo:dares'));

export function useDares() {
  const { user } = useSession();
  const uid = user?.id ?? null;
  const [list, setList] = useState<Challenge[]>([]);
  const [ready, setReady] = useState(false);
  const load = useCallback(async () => {
    if (!uid) { setList([]); setReady(true); return; }
    const sb = supabase();
    const { data } = await sb.from('dares').select('*').neq('status', 'cancelled').order('created_at', { ascending: false }).limit(100);
    const rows = (data ?? []) as Row[];
    const ids = [...new Set(rows.flatMap(r => [r.from_user, r.to_user]))];
    const { data: people } = ids.length ? await sb.rpc('people', { p_ids: ids }) : { data: [] };
    const byId = new Map(((people ?? []) as Prof[]).map(p => [p.id, p]));
    setList(rows.map(r => {
      const incoming = r.to_user === uid;
      const other = nameOf(byId.get(incoming ? r.from_user : r.to_user));
      const status: Challenge['status'] = r.status === 'active' ? 'active' : r.status === 'done' ? 'done' : r.status === 'declined' ? 'declined' : 'offered';
      return {
        id: `dare:${r.id}`, kind: 'dare', title: r.title, people: [other], days: 1, proof: r.proof, nudge: false,
        startedAt: r.accepted_at ?? r.created_at, checkins: {}, status, ...(incoming ? { from: other } : {}),
        ...(r.proof_url ? { proofPhoto: r.proof_url } : {}), ...(r.done_at ? { doneAt: r.done_at } : {}),
        hours: r.hours, createdAt: r.created_at
      } as Challenge;
    }));
    setReady(true);
  }, [uid]);
  useEffect(() => {
    void Promise.resolve().then(load);
    const f = () => void load();
    window.addEventListener('mylo:dares', f);
    const vis = () => { if (document.visibilityState === 'visible') void load(); };
    document.addEventListener('visibilitychange', vis);
    return () => { window.removeEventListener('mylo:dares', f); document.removeEventListener('visibilitychange', vis); };
  }, [load]);
  return { dares: list, ready, signedIn: !!uid };
}

/* Sends a dare. Says why when the database will not take it. */
export async function sendDare(toId: string, title: string, proof: boolean, hours = 24): Promise<'sent' | 'not-allowed' | 'error'> {
  const { error } = await supabase().from('dares').insert({ to_user: toId, title: title.trim().slice(0, 120), proof, hours });
  if (error) return error.code === '42501' ? 'not-allowed' : 'error';
  bump();
  return 'sent';
}

export async function respondDare(id: string, action: 'accept' | 'decline' | 'done' | 'cancel', proof?: Blob): Promise<string> {
  const sb = supabase();
  const raw = id.replace(/^dare:/, '');
  let url: string | null = null;
  if (proof) {
    const { data: u } = await sb.auth.getUser();
    if (!u.user) return 'signed out';
    const path = `${u.user.id}/dare-${raw}.jpg`;
    const { error } = await sb.storage.from('vibe').upload(path, proof, { contentType: 'image/jpeg', upsert: true });
    if (error) return 'upload failed';
    url = sb.storage.from('vibe').getPublicUrl(path).data.publicUrl;
  }
  const { data, error } = await sb.rpc('dare_respond', { p_id: raw, p_action: action, p_proof_url: url });
  bump();
  return error ? 'error' : String(data);
}
