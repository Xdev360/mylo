'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import '@/styles/tour.css';
import Mylo from '@/components/mylo/Mylo';
import { useLook } from '@/lib/mylo';
import { useSession } from '@/lib/account/session';
import { supabase } from '@/lib/account/supabase';
import { featureOf, gate, useTester } from '@/lib/apps';
import { useRewards } from '@/lib/rewards';

/* The walkthrough: a soft spotlight moves page by page through the whole
   app (Today, Goals, Calendar, Focus, Journal, Milestones, Chats and rooms,
   Apps, Mylo AI, Mylo's place, the leaderboard, profile, notifications and
   settings) with a note on what each does. The tour opens each page itself.
   Next / Back, or skip it any time. It shows by itself once, to a brand new
   account: the moment it opens that is written on the account, so signing in
   again, or on another phone, never brings it back. Settings > Help can still
   start it. A step whose part isn't on screen shows as a centred note. */
const TOUR_KEY = 'mylo.tour.v2';
type Step = { path: string; sel?: string[]; title: string; text: string };
const ALL: Step[] = [
  { path: '/today', title: 'Welcome to Mylo', text: 'Here is a walk through the whole app, page by page. It takes about two minutes, or skip it and explore yourself.' },
  { path: '/today', sel: ['.hero-card.is-living', '.today-hello'], title: 'Your day, live', text: 'How many tasks are left, what is next and how far you have come. Mylo reacts as you tick things off.' },
  { path: '/today', sel: ['.week-card', '.desk-week'], title: 'Your week', text: 'Tap any day to see or plan it. Days you showed up get filled in.' },
  { path: '/today', sel: ['.empty-day', '.section-head', '.desk-tasks'], title: 'Your tasks', text: 'Everything for today. Tick a task when it is done; some ask for a quick photo as proof, and your room sees it as a check-in.' },
  { path: '/today', sel: ['.streak'], title: 'Your streak', text: 'Show up every day to grow it. A freeze can save it when life gets busy.' },
  { path: '/today', sel: ['.bell-btn'], title: 'Notifications', text: 'Friend requests, reactions, game invites and reminders all land here.' },
  { path: '/today', sel: ['.tab-add', '.side-add', '.desk-new', '[aria-label="Add"]'], title: 'Add anything', text: 'Tap plus to add a task, a goal or a quick note.' },
  { path: '/goals', sel: ['.g-goals-head'], title: 'Goals', text: 'Your big goals, broken into small steps. Each step you tick moves the goal forward and counts toward your streak.' },
  { path: '/goals', sel: ['.g-seg', '.g-empty-add'], title: 'Active and done', text: 'Switch between goals you are working on and the ones you finished. Tap New goal to start one.' },
  { path: '/calendar', sel: ['.g-month', '.g-cal-top'], title: 'Calendar', text: 'See every day at a glance and plan ahead. Tap a day to add tasks to it.' },
  { path: '/focus', sel: ['.g-timer'], title: 'Focus', text: 'A focus timer for deep work. Pick a task, start the timer and let Mylo keep you company.' },
  { path: '/journal', sel: ['.jx-tonight', '.jx-head'], title: 'Journal', text: 'One prompt each night and a mood for the day. You can lock it with a passcode.' },
  { path: '/journal', sel: ['.jx-month'], title: 'Your month', text: 'Your moods for the month, so you can spot your good and rough weeks.' },
  { path: '/milestones', sel: ['.mx-head', '.mx-empty'], title: 'Milestones', text: 'The moments you are working toward on a goal, like your first 3K without stopping.' },
  { path: '/chats', sel: ['.r-chats-top', '.r-seg'], title: 'Chats', text: 'Chats, rooms and people in one place. Mylo AI is always at the top.' },
  { path: '/chats', sel: ['.r-chatrow', '.r-findcard', '.r-bottom-btn'], title: 'Rooms with friends', text: 'Inside a room you chat, see everyone\u2019s check-ins, react, play games and schedule game nights or reminders from the plus menu.' },
  { path: '/apps', sel: ['.hs-ai'], title: 'Mylo AI', text: 'Ask Mylo to plan your day, break a goal into steps or just talk it through. Tap the mic to speak.' },
  { path: '/apps', sel: ['.hs-pages'], title: 'Apps', text: 'Focus, Journal, Vibe, games, challenges and the Sunday chest. More open as you level up.' },
  { path: '/apps', sel: ['.hs-pages'], title: 'Mylo\u2019s place', text: 'Your house, visits with friends, eggs and pets, the photo studio, Mylo\u2019s look, themes and widgets.' },
  { path: '/apps', sel: ['.hs-dots', '.hs-page:last-of-type'], title: 'Coming soon', text: 'Swipe to the second page for Resub, Lift, Stride and Wake. Open any of them to try a preview.' },
  { path: '/house', sel: ['.w-house-grid', '.w-top'], title: 'Your house', text: 'Decorate each room with what you earn, and invite friends over for a live visit.' },
  { path: '/leaderboard', sel: ['.lb-stage', '.screen-header'], title: 'Leaderboard', text: 'See how you and your friends are doing this week. Bring friends in to fill the board.' },
  { path: '/profile', sel: ['.pf-id', '.pf-cover'], title: 'Your profile', text: 'Your name, photo, Mylo, badges and pets. Share your profile link so friends can add you.' },
  { path: '/profile', sel: ['.pf-stats'], title: 'Your stats', text: 'Your streak, level and how much you have done, all in one place.' },
  { path: '/notifications', sel: ['.pf-allow', '.screen-header'], title: 'Phone notifications', text: 'Turn these on so Mylo can remind you, and so you hear from your rooms.' },
  { path: '/settings', sel: ['.sys-group'], title: 'Settings', text: 'Notifications, appearance and themes, language, sounds, privacy and your account.' },
  { path: '/settings', sel: ['.sys-group:last-of-type', '.sys-group'], title: 'Help', text: 'Questions, bug reports and this tour again live under Help and feedback.' },
  { path: '/today', title: 'You\u2019re set', text: 'That is all of Mylo. Add your first task for today and come back tomorrow to keep your streak.' }
];

/* An account older than this has been here before: no walkthrough. */
const NEW_FOR = 24 * 3600e3;

export function startTour() {
  window.dispatchEvent(new Event('mylo:tour'));
}

export default function Tour() {
  const path = usePathname();
  const router = useRouter();
  const [on, setOn] = useState(false);
  const [i, setI] = useState(0);
  const [box, setBox] = useState<DOMRect | null>(null);
  const [look] = useLook();

  // Only what this person can open: a step on a shut page would bounce back and forth.
  const [tester] = useTester();
  const rw = useRewards();
  const STEPS = useMemo(() => ALL.filter(x => { const f = featureOf(x.path); return !f || gate(f, rw.level.index, tester) === 'open'; }), [rw.level.index, tester]);
  const { user, loading } = useSession();
  const uid = user?.id ?? null;
  const unseen = !!user && !user.user_metadata?.tour_seen;
  const since = user?.created_at ?? '';
  useEffect(() => {
    if (path !== '/today' || on || loading || !uid || !unseen) return;
    const t = setTimeout(() => {
      if (!(Date.now() - Date.parse(since) < NEW_FOR)) return;
      try { if (localStorage.getItem(TOUR_KEY)) return; localStorage.setItem(TOUR_KEY, new Date().toISOString()); } catch { /* private mode */ }
      // Seen from the moment it opens, on the account itself.
      void supabase().auth.updateUser({ data: { tour_seen: new Date().toISOString() } }).catch(() => {});
      setI(0); setOn(true);
    }, 1200);
    return () => clearTimeout(t);
  }, [path, on, loading, uid, unseen, since]);
  useEffect(() => {
    const again = () => { if (path !== '/today') router.push('/today'); setTimeout(() => { setI(0); setOn(true); }, 700); };
    window.addEventListener('mylo:tour', again);
    return () => window.removeEventListener('mylo:tour', again);
  }, [path, router]);

  const find = useCallback(() => {
    const s = STEPS[i];
    if (!s.sel) { setBox(null); return true; }
    for (const q of s.sel) {
      const el = Array.from(document.querySelectorAll<HTMLElement>(q)).find(e => e.offsetParent !== null || getComputedStyle(e).position === 'fixed');
      if (el) {
        const r = el.getBoundingClientRect();
        if (r.top < 70 || r.bottom > window.innerHeight - 90) el.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior });
        setBox(el.getBoundingClientRect());
        return true;
      }
    }
    setBox(null);
    return false;
  }, [i, STEPS]);
  /* Each step opens its own page, then waits for the part to appear. */
  useEffect(() => {
    if (!on) return;
    const to = STEPS[i].path;
    if (path !== to) router.push(to);
  }, [on, i, path, router, STEPS]);
  useLayoutEffect(() => {
    if (!on || path !== STEPS[i].path) return;
    let n = 0;
    let t = 0;
    const tryFind = () => { if (!find() && n++ < 12) t = window.setTimeout(tryFind, 250); else if (n < 3) t = window.setTimeout(find, 350); };
    tryFind();
    window.addEventListener('resize', find);
    return () => { clearTimeout(t); window.removeEventListener('resize', find); };
  }, [on, find, path, i, STEPS]);

  const close = () => { try { localStorage.setItem(TOUR_KEY, new Date().toISOString()); } catch { /* */ } setOn(false); };
  useEffect(() => {
    if (!on) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); if (e.key === 'ArrowRight') setI(n => Math.min(STEPS.length - 1, n + 1)); if (e.key === 'ArrowLeft') setI(n => Math.max(0, n - 1)); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [on, STEPS]);

  if (!on) return null;
  const s = STEPS[i];
  const last = i === STEPS.length - 1;
  const pad = 8;
  const here = path === s.path;
  const hole = box && here ? { left: box.left - pad, top: box.top - pad, width: box.width + pad * 2, height: box.height + pad * 2 } : null;
  // The note sits below the spotlight, or above it when the spot is low.
  const vh = typeof window === 'undefined' ? 800 : window.innerHeight;
  const below = hole ? hole.top + hole.height < vh * 0.55 : true;
  const tipStyle: React.CSSProperties = hole
    ? below ? { top: hole.top + hole.height + 14 } : { bottom: vh - hole.top + 14 }
    : { top: '50%', translate: '0 -50%' };

  return (
    <div className="tour" role="dialog" aria-modal="true" aria-labelledby="tour-title">
      {hole ? <span className="tour-hole" style={hole} /> : <span className="tour-dim" />}
      <div className={`tour-tip${hole ? '' : ' is-center'}`} style={tipStyle} key={i}>
        {!hole && <span className="tour-mylo wave-mylo"><Mylo look={look} size={96} /></span>}
        <p className="tour-step">{i + 1} of {STEPS.length}</p>
        <h2 id="tour-title" className="tour-title">{s.title}</h2>
        <p className="tour-text">{s.text}</p>
        <div className="tour-row">
          {!last && <button type="button" className="tour-skip" onClick={close}>Skip tour</button>}
          <span className="tour-bar" aria-hidden><i style={{ width: `${((i + 1) / STEPS.length) * 100}%` }} /></span>
          {i > 0 && !last && <button type="button" className="tour-back" onClick={() => setI(i - 1)}>Back</button>}
          <button type="button" className="tour-next" onClick={() => (last ? close() : setI(i + 1))} autoFocus>{last ? 'Let\u2019s go' : i === 0 ? 'Show me' : 'Next'}</button>
        </div>
      </div>
    </div>
  );
}
