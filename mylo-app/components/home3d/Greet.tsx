'use client';

import '@/styles/home3d.css';
import { Caveat } from 'next/font/google';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { X_HANDLE } from '@/lib/account/letters';
import { useSession } from '@/lib/account/session';
import { iso, thisWeek, todayIso } from '@/lib/core/dates';
import { useHydrated } from '@/lib/core/local';
import { checkinDays, dayThings, useMeta, useStreak } from '@/lib/goals';
import { useStore } from '@/lib/goals/store';
import { firstName, useRooms } from '@/lib/rooms';
import { faceOf } from '@/lib/rooms/remote';
import { L, dressed, sound, state } from './kit';
import { follow, note, streak } from './pops';
import { useSharedLook } from './useLook3d';

/* The first thing you see each day: your streak if it grew, then a short note
   about today. Two at most, once a day, and a tap anywhere ends either.
   Once, on a later day, our page on X takes the note's place. */
const hand = Caveat({ subsets: ['latin'], weight: '700', display: 'swap', variable: '--font-note', preload: false });
const KEY = 'mylo.streak.hello.v1', X = 'mylo.x.card.v1', DAYS = 'mylo.greet.days.v1', WHERE = ['/today', '/plan/morning'];
const get = <T,>(k: string): T | null => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
const put = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };
const bell = () => [...document.querySelectorAll<HTMLElement>('.streak, .g-streak')].find(e => { const b = e.getBoundingClientRect(); return b.width > 0 && b.top >= 0 && b.top < innerHeight; }) ?? null;
const SOFTLY = ['Start with the easy one.', 'One at a time is fine.', 'Do the one you are avoiding first.', 'Ten minutes is a start.', 'Nobody is watching. Well, your friends are.', 'Small still counts.', 'Future you says thanks.'];
const nth = () => { const d = new Date(); return Math.floor((Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) - Date.UTC(d.getFullYear(), 0, 0)) / 864e5); };

export default function Greet() {
  const ready = useHydrated(), path = usePathname(), router = useRouter(), n = useStreak(), { items } = useStore(), { all } = useMeta(), look = useSharedLook(), { profile, name } = useSession(), { privates } = useRooms();
  const [day, setDay] = useState(''), [on, setOn] = useState(false), box = useRef<HTMLDivElement>(null), busy = useRef(false);
  const now = { n, items, all, look, privates, mine: firstName((profile?.display_name || name || '').trim()) }, live = useRef(now); useEffect(() => { live.current = now; });
  // Left open overnight, it says hello again in the morning.
  useEffect(() => { const f = () => { if (document.visibilityState === 'visible') setDay(todayIso()); }; f(); document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f); }, []);
  const some = items.length > 0;
  useEffect(() => {
    if (!ready || !day || !WHERE.includes(path) || busy.current) return;
    const last = get<{ day: string; n: number }>(KEY); if (last?.day === day) return;
    // Someone brand new meets Today first; their hello starts tomorrow.
    if (!some) return; if (!last && live.current.n === 0) { put(KEY, { day, n: 0 }); return; }
    busy.current = true; let t: ReturnType<typeof setTimeout>;
    // A gift, a question or a tip already on screen goes first.
    const show = () => { if (document.querySelector('.gb-veil, .tour, .sheet-root.is-open')) { t = setTimeout(show, 600); return; } setOn(true); };
    t = setTimeout(show, 450); return () => { clearTimeout(t); busy.current = false; };
  }, [ready, day, path, some]);
  useEffect(() => {
    const host = box.current; if (!on || !host) return; let off = false;
    void (async () => {
      const v = live.current, last = get<{ day: string; n: number }>(KEY), days = (get<number>(DAYS) ?? 0) + 1; put(KEY, { day, n: v.n }); put(DAYS, days);
      await dressed(state.look, L(v.look)); if (off) return; const ctx = { host, bell: bell() };
      if (v.n > 0 && v.n > (last?.n ?? v.n - 1)) { const did = new Set([...v.items.filter(i => i.done && i.doneAt).map(i => iso(new Date(i.doneAt!))), ...checkinDays(v.all)]); await streak(ctx, { n: v.n, name: v.mine || 'friend', week: thisWeek(new Date()).map(d => ({ label: d.toLocaleDateString('en-GB', { weekday: 'short' }), num: d.getDate(), on: did.has(iso(d)), today: iso(d) === day })) }); if (off) return; }
      if (days >= 2 && !get(X)) { put(X, 1); const crew = v.privates.slice(0, 2).map(p => L(faceOf(p.privateWith ?? '').look)); while (crew.length < 2) crew.push(L({ colour: crew.length ? 'lilac' : 'mint' })); await dressed(...crew); if (!off) await follow(ctx, { crew, follow: () => { window.open(`https://x.com/${X_HANDLE}`, '_blank', 'noopener'); } }); }
      else { const things = dayThings(v.items, v.all, day), left = things.filter(t => !t.done).length, late = new Date().getHours() >= 18;
        if (!things.length || left) await note(ctx, { title: `Day ${nth()} of ${new Date().getFullYear()}`, face: left ? 'happy' : 'smile', lines: left ? [`You have ${left === 1 ? 'one thing' : `${left} things`} ${late ? 'left tonight' : 'today'}.`, SOFTLY[nth() % SOFTLY.length]] : ['Nothing on today yet.', 'Give today one thing.'], act: left ? 'Show me' : 'Add one', go: () => { if (!left) router.push('/goals/new'); } }); }
      if (!off) setOn(false);
    })();
    return () => { off = true; host.innerHTML = ''; sound.hush(); };
  }, [on, day, router]);
  return on ? <div ref={box} className={`mx is-pop ${hand.variable}`} /> : null;
}
