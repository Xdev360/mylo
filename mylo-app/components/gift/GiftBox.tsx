'use client';

import '@/styles/gift.css';
import { useEffect, useRef, useState } from 'react';
import Mylo from '@/components/mylo/Mylo';
import { X_HANDLE, openedLetter, type Letter } from '@/lib/account/letters';
import { supabase } from '@/lib/account/supabase';
import { calm, tap } from '@/lib/core/spring';
import { DEFAULT_LOOK, type Look } from '@/lib/mylo';

/* A gift box from the founder. It shakes until it is tapped, bursts, and his
   message is inside. It comes once for each gift: opening it is saved on the
   account, so it never shows again on any phone. */
export function Box({ size = 230 }: { size?: number }) {
  return (
    <svg className="gb-box" viewBox="0 0 240 250" width={size} aria-hidden>
      <g className="gb-base">
        <path d="M28 104h184v112a22 22 0 0 1-22 22H50a22 22 0 0 1-22-22Z" fill="#F0483E" />
        <path d="M28 104h184v18H28Z" fill="#C9332B" />
        <path d="M100 104h40v134h-40Z" fill="#FFD45E" /><path d="M100 104h40v18h-40Z" fill="#E5AE2E" />
        <path d="M46 136v66" stroke="#fff" strokeOpacity=".35" strokeWidth="9" strokeLinecap="round" />
      </g>
      <g className="gb-lid">
        <path d="M120 58C96 58 62 50 62 28c0-13 11-20 22-18 20 3 32 26 36 48Z" fill="#FFD45E" /><path d="M120 58C108 52 82 44 80 32c-1-6 5-9 10-7 12 4 24 18 30 33Z" fill="#E5AE2E" />
        <path d="M120 58c24 0 58-8 58-30 0-13-11-20-22-18-20 3-32 26-36 48Z" fill="#FFD45E" /><path d="M120 58c12-6 38-14 40-26 1-6-5-9-10-7-12 4-24 18-30 33Z" fill="#E5AE2E" />
        <rect x="14" y="56" width="212" height="50" rx="15" fill="#FF5C50" /><path d="M96 56h48v50H96Z" fill="#FFDD7A" />
        <rect x="104" y="44" width="32" height="26" rx="11" fill="#FFE9A8" />
        <path d="M30 72h44" stroke="#fff" strokeOpacity=".45" strokeWidth="8" strokeLinecap="round" />
      </g>
    </svg>
  );
}

const BITS = Array.from({ length: 34 }, (_, i) => ({ a: (i * 137.5) % 360, d: 150 + ((i * 71) % 210), r: (i * 97) % 720 - 360, c: ['#F0483E', '#FFD45E', '#3E7BFA', '#2FA36B', '#FF8FB1', '#111114'][i % 6], s: i % 3 }));
type Boss = { name: string; photo: string | null; look: Partial<Look> | null };

export default function GiftBox({ gift, name, onLater, onDone }: { gift: Letter; name: string; onLater: () => void; onDone: () => void }) {
  const [at, setAt] = useState<'box' | 'burst' | 'open'>('box'), [boss, setBoss] = useState<Boss>({ name: 'Oladele', photo: null, look: null });
  const card = useRef<HTMLDivElement>(null), first = name.split(/\s+/)[0]?.slice(0, 16);
  useEffect(() => { void supabase().rpc('public_profile', { p_username: 'xbigx' }).maybeSingle().then(({ data }) => { const d = data as { avatar_url?: string | null; look?: Partial<Look> | null } | null; if (d) setBoss(b => ({ ...b, photo: d.avatar_url ?? null, look: d.look ?? null })); }, () => {}); }, []);
  const open = () => {
    if (at !== 'box') return;
    setAt('burst'); openedLetter(gift.slug); tap(20);
    if (calm()) { setAt('open'); return; }
    setTimeout(() => { try { navigator.vibrate?.([30, 40, 60]); } catch { /* not on this phone */ } }, 520);
    setTimeout(() => setAt('open'), 860);
  };
  useEffect(() => { if (at === 'open') card.current?.focus({ preventScroll: true }); }, [at]);
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape') (at === 'open' ? onDone : onLater)(); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [at, onDone, onLater]);
  const tested = gift.role === 'tester', early = !!gift.no && gift.no <= 100;

  return (
    <div className={`gb is-${at}`} role="dialog" aria-modal="true" aria-label={at === 'open' ? 'A message from the founder' : 'A gift for you'}>
      <div className="gb-veil" />
      {at !== 'open' && <>
        <button type="button" className="gb-x" aria-label="Later" onClick={onLater}><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M18 6 6 18M6 6l12 12" /></svg></button>
        <button type="button" className="gb-tap" onClick={open} autoFocus>
          <span className="gb-glow" aria-hidden /><span className="gb-shake"><Box /></span><span className="gb-floor" aria-hidden />
          <span className="gb-line"><b>You have a gift</b><span>Tap the box to open it</span></span>
        </button>
      </>}
      {at !== 'box' && <div className="gb-pop" aria-hidden><span className="gb-ring" /><span className="gb-ring is-2" />{BITS.map((b, i) => <i key={i} className={`is-s${b.s}`} style={{ ['--a' as string]: `${b.a}deg`, ['--d' as string]: `${b.d}px`, ['--r' as string]: `${b.r}deg`, background: b.c }} />)}</div>}
      {at === 'open' && (
        <div ref={card} className="gb-card" tabIndex={-1}>
          <span className="gb-face">{boss.photo && boss.photo !== 'mylo' ? <img src={boss.photo} alt="" /> : <Mylo look={{ ...DEFAULT_LOOK, ...(boss.look ?? {}), shine: false }} size={62} shadow={false} />}</span>
          <p className="gb-from"><b>{boss.name}</b>Founder of Mylo</p>
          <h1>Thank you for {tested ? 'testing' : 'joining'}{first ? `, ${first}` : ''}</h1>
          {tested ? <p>You were here before anyone else. You found the problems, you told us, and you stayed. Mylo is better because of you.</p>
            : <p>{early ? 'You are one of the first 100 people on Mylo. You came in early, and that means a lot to me.' : 'I am really happy you are here.'}</p>}
          <p>{tested ? 'Now invite a friend and start your own circle.' : 'Bring a friend in and lock in together. Mylo is better with your people.'}</p>
          <p>We are on X now too. Please follow us, like our posts, drop a comment and share. It really helps us grow.</p>
          {early && !tested && <p className="gb-no">Number {gift.no} of the first 100</p>}
          <div className="gb-acts"><a className="gb-go" href={`https://x.com/intent/follow?screen_name=${X_HANDLE}`} target="_blank" rel="noopener noreferrer">Follow @{X_HANDLE} on X</a><button type="button" className="gb-go is-soft" onClick={onDone}>Done</button></div>
        </div>
      )}
    </div>
  );
}
