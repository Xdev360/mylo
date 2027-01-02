'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import GiftBox, { Box } from '@/components/gift/GiftBox';
import PermissionPrimer from '@/components/ui/PermissionPrimer';
import { GIFT, myLetters, type Letter } from '@/lib/account/letters';
import { useProfile } from '@/lib/account/profile';
import { enablePush, markAsked, shouldAsk } from '@/lib/account/push';
import { useSession } from '@/lib/account/session';
import Tour from './Tour';

/* What greets you when Mylo opens, one at a time: a gift you have not opened,
   then notifications if this phone was never asked, then the tips for the
   part you are in. */
const CALM = /^\/(today|goals|calendar|chats|apps|store|feed|profile|notifications|rewards|leaderboard)$/;
const OUT = /^\/(onboarding|signin|setup|welcome|reset|age|offline|admin|gift|letter|mail|play)/;
export default function FirstRun() {
  const path = usePathname(), { user } = useSession(), { profile } = useProfile(), uid = user?.id;
  const [gift, setGift] = useState<Letter | null>(null), [at, setAt] = useState<'wait' | 'gift' | 'mini' | 'ask' | 'tips'>('wait');
  const here = CALM.test(path), inApp = !OUT.test(path);
  useEffect(() => {
    if (!uid || !inApp || at !== 'wait') return; let off = false, t: ReturnType<typeof setTimeout>;
    // The streak hello finishes first.
    const go = (l: Letter | null) => { if (off) return; if (document.querySelector('.mx.is-pop')) { t = setTimeout(() => go(l), 300); return; } if (l) { setGift(l); setAt('gift'); } else setAt(shouldAsk() ? 'ask' : 'tips'); };
    void myLetters().then(ls => go(ls.find(l => l.slug === GIFT && !l.opened_at) ?? null), () => go(null));
    return () => { off = true; clearTimeout(t); };
  }, [uid, inApp, at]);
  const after = () => setAt(shouldAsk() ? 'ask' : 'tips');
  return (
    <>
      {at === 'gift' && here && gift && <GiftBox gift={gift} name={(profile.name || profile.username || '').trim()} onLater={() => setAt('mini')} onDone={() => { setGift(null); after(); }} />}
      {at === 'mini' && here && <button type="button" className="gb-mini" aria-label="Open your gift" onClick={() => setAt('gift')}><Box size={38} /></button>}
      <PermissionPrimer kind="notifications" open={at === 'ask' && here} onClose={() => { markAsked(); setAt('tips'); }} onResult={r => { markAsked(); if (r.state === 'granted') void enablePush().catch(() => {}); }} />
      <Tour ready={at !== 'wait' && inApp && !(here && (at === 'gift' || at === 'ask'))} />
    </>
  );
}
