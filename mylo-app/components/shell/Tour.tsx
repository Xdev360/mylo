'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import '@/styles/tour.css';
import { useSession } from '@/lib/account/session';
import { supabase } from '@/lib/account/supabase';

/* First-time tips: the first time you open a part of Mylo, a soft spotlight
   shows the two or three things that matter there, then never again. What you
   have seen is kept on the account, so another phone does not start over.
   Settings > Help can bring them back. A tip whose part is not on screen is
   left out. */
const SEEN = 'mylo.tips.v1';
type Tip = { sel: string; title: string; text: string };
const PARTS: { id: string; at: RegExp; tips: Tip[] }[] = [
  { id: 'today', at: /^\/today$/, tips: [
    { sel: '.hero-card.is-living, .today-hello, .desk-hello', title: 'This is your day', text: 'What is left, what is next and how far you have come. Mylo reacts as you go.' },
    { sel: '.tab-add, .desk-new', title: 'Add anything', text: 'Tap here to add a task, a goal or a routine.' },
    { sel: '.streak, .g-streak', title: 'Your streak', text: 'Tick one thing a day to keep it alive.' }] },
  { id: 'goals', at: /^\/goals$/, tips: [
    { sel: '.g-goals-head, .g-desk-head', title: 'Your goals', text: 'Big things, broken into small steps. Every step you tick moves the goal.' },
    { sel: '.g-empty-add, .g-new', title: 'Start your first one', text: 'Pick something you really want, then add the first small step.' }] },
  { id: 'calendar', at: /^\/calendar$/, tips: [{ sel: '.g-month', title: 'Plan any day', text: 'Tap a day to see it, or to add something to it.' }] },
  { id: 'chats', at: /^\/chats$/, tips: [
    { sel: '.r-seg', title: 'Chats, rooms and people', text: 'Private chats are under Chats, your groups are under Rooms, and your friends are under People.' },
    { sel: '[aria-label="New room"]', title: 'Start your circle', text: 'Make a room here, then send the key to your friends.' }] },
  { id: 'room', at: /^\/chats\/[^/]+$/, tips: [
    { sel: '.r-add', title: 'The plus button', text: 'Photos, games, polls and more are in here.' },
    { sel: '.r-mic, .mic', title: 'Say it instead', text: 'Hold to send a voice note.' }] },
  { id: 'ai', at: /^\/ai$/, tips: [{ sel: '.ai-field-pill', title: 'Tell Mylo your plan', text: 'Type it or say it, like "gym at 6 and call mum". Mylo turns it into tasks, and you say yes before anything is added.' }] },
  { id: 'apps', at: /^\/apps$/, tips: [
    { sel: '.hs-page', title: 'Your apps', text: 'Tap one to open it. Hold one to move it around.' },
    { sel: '.hs-app[aria-label^="Store"], .hs-app[href="/store"]', title: 'The Store', text: 'More apps live here. Some open with a level, some with a code from our page.' }] },
  { id: 'store', at: /^\/store$/, tips: [
    { sel: '.st3-key', title: 'Got a code?', text: 'We share codes on our X page. Type one in here to open an app.' }] },
  { id: 'vibe', at: /^\/feed$/, tips: [
    { sel: '.st-rail', title: 'Stories', text: 'What your friends are up to today. Yours is the first one.' },
    { sel: '[aria-label="New post"]', title: 'Share a win', text: 'Post a photo, a thought or a story for your friends.' }] },
  { id: 'leaderboard', at: /^\/leaderboard$/, tips: [
    { sel: '.lb-stage', title: 'Who did the most', text: 'You and the people in your rooms. Tap anyone to see their profile.' }] },
  { id: 'rewards', at: /^\/rewards$/, tips: [
    { sel: '.rw-sunday, .rw-big', title: 'Your Sunday chest', text: 'Show up in the week and it opens on Sunday, with cards for your Mylo.' }] },
  { id: 'profile', at: /^\/profile$/, tips: [
    { sel: '.pf-photo-btn, .pf-head-photo', title: 'Make it yours', text: 'Add your photo, your name and a short line about you.' },
    { sel: '[aria-label^="See your profile a"]', title: 'What friends see', text: 'Tap here to look at your profile the way they do.' }] }
];

const read = (): string[] => { try { const v = JSON.parse(localStorage.getItem(SEEN) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; } };
const write = (ids: string[]) => {
  try { localStorage.setItem(SEEN, JSON.stringify(ids)); } catch { /* private mode */ }
  void supabase().auth.updateUser({ data: { tips: ids } }).catch(() => {});
};
const spot = (sel: string) => Array.from(document.querySelectorAll<HTMLElement>(sel)).find(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; });
/* Something is already in front: whatever sits at the middle of the screen is part of a dialog. */
const busy = () => !!document.querySelector('.sh, .gb') || !!document.elementFromPoint(innerWidth / 2, innerHeight * .45)?.closest('[role=dialog], .sheet-root, .sys-cover') || /INPUT|TEXTAREA/.test(document.activeElement?.tagName ?? '');

/* Show every tip again, starting with Today. */
let again = false;
export function startTour() { again = true; write([]); window.dispatchEvent(new Event('mylo:tour')); }

export default function Tour({ ready }: { ready: boolean }) {
  const path = usePathname(), router = useRouter(), { user } = useSession();
  const [on, setOn] = useState<{ path: string; tips: Tip[] } | null>(null), [i, setI] = useState(0), [box, setBox] = useState<DOMRect | null>(null);
  const uid = user?.id, kept = useRef<string[]>([]);
  useEffect(() => { kept.current = Array.isArray(user?.user_metadata?.tips) ? user.user_metadata.tips : []; }, [user]);
  const seen = () => [...new Set([...read(), ...(again ? [] : kept.current)])];

  useEffect(() => {
    if (!ready || !uid) return;
    const part = PARTS.find(p => p.at.test(path)); if (!part || seen().includes(part.id)) return;
    let n = 0, t = setTimeout(function look() {
      if (busy()) { if (n++ < 40) t = setTimeout(look, 1500); return; }
      const tips = part.tips.filter(x => spot(x.sel)); if (!tips.length) { if (n++ < 4) t = setTimeout(look, 1200); return; }
      write([...seen(), part.id]); setI(0); setOn({ path, tips });
    }, 900);
    return () => clearTimeout(t);
  }, [ready, uid, path]);
  useEffect(() => { const f = () => router.push('/today'); window.addEventListener('mylo:tour', f); return () => window.removeEventListener('mylo:tour', f); }, [router]);

  const live = on && on.path === path ? on : null, tip = live?.tips[i];
  const place = useCallback(() => { const e = tip && spot(tip.sel); if (!e) { setBox(null); return; } const r = e.getBoundingClientRect(); if (r.top < 60 || r.bottom > innerHeight - 20) e.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior }); setBox(e.getBoundingClientRect()); }, [tip]);
  useLayoutEffect(() => { if (!tip) return; place(); const t = setTimeout(place, 350); window.addEventListener('resize', place); return () => { clearTimeout(t); window.removeEventListener('resize', place); }; }, [tip, place]);
  const close = useCallback(() => setOn(null), []);
  useEffect(() => { if (!live) return; const k = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, [live, close]);

  if (!live || !tip) return null;
  const last = i === live.tips.length - 1, pad = 8, vh = window.innerHeight, h = box && Math.min(box.height, vh * .5);
  const hole = box && h ? { left: Math.max(6, box.left - pad), top: box.top - pad, width: Math.min(box.width + pad * 2, innerWidth - 12), height: h + pad * 2 } : null;
  const below = !hole || hole.top + hole.height < vh * .6;
  const at: React.CSSProperties = !hole ? { top: '50%', translate: '0 -50%' } : below ? { top: hole.top + hole.height + 14 } : { bottom: vh - hole.top + 14 };
  // On a wide screen the note stays beside what it is about.
  if (hole && innerWidth >= 900) { at.left = Math.min(Math.max(16, hole.left), innerWidth - 396); at.right = 'auto'; at.width = 380; }
  return (
    <div className="tour" role="dialog" aria-modal="true" aria-labelledby="tour-title">
      {hole ? <span className="tour-hole" style={hole} /> : <span className="tour-dim" />}
      <div className="tour-tip" style={at} key={i}>
        <h2 id="tour-title" className="tour-title">{tip.title}</h2>
        <p className="tour-text">{tip.text}</p>
        <div className="tour-row">
          <button type="button" className="tour-skip" onClick={() => { write(PARTS.map(p => p.id)); close(); }}>Turn off tips</button>
          <span className="tour-dots" aria-label={`${i + 1} of ${live.tips.length}`}>{live.tips.length > 1 && live.tips.map((x, n) => <i key={x.sel} className={n === i ? 'is-on' : ''} />)}</span>
          <button type="button" className="tour-next" onClick={() => (last ? close() : setI(i + 1))} autoFocus>{last ? 'Got it' : 'Next'}</button>
        </div>
      </div>
    </div>
  );
}
