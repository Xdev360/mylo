'use client';

import { useEffect, useState } from 'react';
import { supabase } from './supabase';
import { useSession } from './session';

/* Letters from Mylo to one person (supabase: letters). */
export type Letter = { slug: string; role: 'tester' | 'founder'; no: number | null; of_total: number | null; notes: number; sent_at: string; opened_at: string | null };
export const myLetters = async () => (((await supabase().rpc('my_letters')).data ?? []) as Letter[]);

export function useLetter(slug: string) {
  const { user, loading } = useSession(), uid = user?.id;
  const [letter, setLetter] = useState<Letter | null | undefined>(undefined);
  useEffect(() => {
    if (!uid) return; let off = false;
    void myLetters().then(l => { if (!off) setLetter(l.find(x => x.slug === slug) ?? null); }, () => { if (!off) setLetter(null); });
    return () => { off = true; };
  }, [uid, slug]);
  return loading ? undefined : uid ? letter : null;
}
export const openedLetter = (slug: string) => void supabase().rpc('open_letter', { p_slug: slug }).then(() => {}, () => {});
