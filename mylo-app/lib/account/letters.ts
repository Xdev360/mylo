'use client';

import { useEffect, useState } from 'react';
import { supabase } from './supabase';
import { useSession } from './session';

/* Letters from Mylo to one person (supabase: letters). */
export type Letter = { slug: string; role: 'tester' | 'founder' | 'friend'; no: number | null; of_total: number | null; notes: number; sent_at: string; opened_at: string | null };
export const myLetters = async () => (((await supabase().rpc('my_letters')).data ?? []) as Letter[]);

/* The gift box with the founder's message (components/gift). */
export const GIFT = 'welcome-gift';

/* What each one is called in Notifications, and where it opens. */
const THANKS = { title: 'A letter for you', fresh: 'From Mylo. Tap to open it', again: 'From Mylo. Open it again any time', knock: 'We wrote you something. Tap to open it', href: '/letter' };
const KINDS: Record<string, typeof THANKS> = {
  [GIFT]: { title: 'A gift from Oladele', fresh: 'Tap to open it', again: 'Open it again any time', knock: 'Tap to open it', href: '/gift' }
};
export const letterKind = (slug: string) => KINDS[slug] ?? THANKS;

/* Mylo's own account on X, without the @. */
export const X_HANDLE = 'staymylo';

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
