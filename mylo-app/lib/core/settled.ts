'use client';
import { useSyncExternalStore } from 'react';
import { useSession } from '@/lib/account/session';

/* Has this device heard from the account yet? Right after signing in, or on a
   new phone, what was already seen (badges, levels) lives on the account and
   has not landed here. Nothing that celebrates may open before it does, or
   old news pops up again on every sign in. lib/account/sync.tsx says when. */
let uidDone: string | null = null;
const subs = new Set<() => void>();
export function markSettled(uid: string) { if (uidDone === uid) return; uidDone = uid; subs.forEach(f => f()); }
export function useSettled() {
  const { user, loading } = useSession();
  const done = useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, () => uidDone, () => null);
  return !loading && (!user || done === user.id);
}
