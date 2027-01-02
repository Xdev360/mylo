'use client';

import { useEffect } from 'react';
import { supabase } from '@/lib/account/supabase';
import { useSession } from '@/lib/account/session';
import { todayIso } from '@/lib/core/dates';

/* Tells the account once a day that you were around, so a quiet week can be
   noticed (supabase/migrations/20270107). Nothing about what you did. */
const KEY = 'mylo.here.v1';
export default function Here() {
  const { user } = useSession(), id = user?.id;
  useEffect(() => {
    if (!id) return;
    const say = () => { if (document.visibilityState !== 'visible') return; const v = `${id}:${todayIso()}`; try { if (localStorage.getItem(KEY) === v) return; } catch { /* say it anyway */ }
      void supabase().rpc('i_am_here').then(({ error }) => { if (!error) try { localStorage.setItem(KEY, v); } catch { /* next time */ } }); };
    say(); document.addEventListener('visibilitychange', say); return () => document.removeEventListener('visibilitychange', say);
  }, [id]);
  return null;
}
