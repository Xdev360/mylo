'use client';

import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import '@/styles/tour.css';
import Mylo from '@/components/world/Mylo';
import { useLook } from '@/lib/world';

/* A first-time walkthrough: a soft spotlight moves over the parts of the
   app with a note on what each does. Next / Back, or skip it any time.
   Runs once on Today; Settings > Help can start it again. */
export const TOUR_KEY = 'mylo.tour.v1';
type Step = { sel?: string[]; title: string; text: string };
const STEPS: Step[] = [
  { title: 'Welcome to Mylo', text: 'Here is a quick look around. It takes 30 seconds, or skip it and explore yourself.' },
  { sel: ['.hero-card.is-living'], title: 'Your day, live', text: 'How many tasks are left, what is next and how far you have come. Mylo reacts as you tick things off.' },
  { sel: ['.tabbar a[href="/goals"]', '.side-item[href="/goals"]'], title: 'Goals', text: 'Big goals broken into steps. Tick a step with a photo as proof and it counts toward your streak.' },
  { sel: ['.tab-add', '.side-add', '[aria-label="Add"]'], title: 'Add anything', text: 'Tap plus to add a task, a goal or a quick note. Or ask Mylo AI to plan your day for you.' },
  { sel: ['.tabbar a[href="/chats"]', '.side-item[href="/chats"]'], title: 'Chats and rooms', text: 'Your rooms with friends: chat, see each other\u2019s check-ins, play games and schedule game nights.' },
  { sel: ['.tabbar a[href="/apps"]', '.side-item[href="/apps"]'], title: 'Apps', text: 'Focus, Journal, Vibe, games, your house and the Sunday chest. More open as you level up.' },
  { title: 'You\u2019re set', text: 'Add your first task for today. You can replay this tour from Settings, Help.' }
];

export function startTour() {
  try { localStorage.removeItem(TOUR_KEY); } catch { /* private mode */ }
  window.dispatchEvent(new Event('mylo:tour'));
}

export default function Tour() {
  const path = usePathname();
  const router = useRouter();
  const [on, setOn] = useState(false);
  const [i, setI] = useState(0);
  const [box, setBox] = useState<DOMRect | null>(null);
  const [look] = useLook();

  useEffect(() => {
    const check = () => {
      let done = '1';
      try { done = localStorage.getItem(TOUR_KEY) ?? ''; } catch { /* */ }
      const ready = (() => { try { return !!localStorage.getItem('mylo.onboarding.v1') || !!localStorage.getItem('mylo.explore.v1'); } catch { return false; } })();
      if (!done && ready) { setI(0); setOn(true); }
    };
    const t = setTimeout(() => { if (path === '/today') check(); }, 1200);
    const again = () => { if (path !== '/today') router.push('/today'); setTimeout(check, 700); };
    window.addEventListener('mylo:tour', again);
    return () => { clearTimeout(t); window.removeEventListener('mylo:tour', again); };
  }, [path, router]);

  const find = useCallback(() => {
    const s = STEPS[i];
    if (!s.sel) { setBox(null); return; }
    for (const q of s.sel) {
      const el = Array.from(document.querySelectorAll<HTMLElement>(q)).find(e => e.offsetParent !== null || getComputedStyle(e).position === 'fixed');
      if (el) { el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); setBox(el.getBoundingClientRect()); return; }
    }
    setBox(null);
  }, [i]);
  useLayoutEffect(() => {
    if (!on) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- measuring where the spotlight goes
    find();
    const t = setTimeout(find, 350);
    window.addEventListener('resize', find);
    return () => { clearTimeout(t); window.removeEventListener('resize', find); };
  }, [on, find]);

  const close = () => { try { localStorage.setItem(TOUR_KEY, new Date().toISOString()); } catch { /* */ } setOn(false); };
  useEffect(() => {
    if (!on) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); if (e.key === 'ArrowRight') setI(n => Math.min(STEPS.length - 1, n + 1)); if (e.key === 'ArrowLeft') setI(n => Math.max(0, n - 1)); };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [on]);

  if (!on) return null;
  const s = STEPS[i];
  const last = i === STEPS.length - 1;
  const pad = 8;
  const hole = box ? { left: box.left - pad, top: box.top - pad, width: box.width + pad * 2, height: box.height + pad * 2 } : null;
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
          <span className="tour-dots" aria-hidden>{STEPS.map((_, n) => <i key={n} className={n === i ? 'is-on' : ''} />)}</span>
          {i > 0 && !last && <button type="button" className="tour-back" onClick={() => setI(i - 1)}>Back</button>}
          <button type="button" className="tour-next" onClick={() => (last ? close() : setI(i + 1))} autoFocus>{last ? 'Let\u2019s go' : i === 0 ? 'Show me' : 'Next'}</button>
        </div>
      </div>
    </div>
  );
}
