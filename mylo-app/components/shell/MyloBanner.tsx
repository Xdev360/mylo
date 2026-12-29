'use client';

import { usePathname, useRouter } from 'next/navigation';
import { inGame } from '@/lib/games/playing';
import { useCallback, useEffect, useRef, useState } from 'react';
import { kindOf, type InAppNote, type NoteKind } from '@/lib/account/notify';
import { Avatar } from '@/components/rooms/ui';
import '@/styles/rooms.css';
import '@/styles/system.css';

/* Notifications while Mylo is open: a glass banner drops in from the top and
   Mylo's head peeks over its edge, holding on with both hands. He blinks
   twice, then reacts to what the news is: a wave for a friend, a hop for a
   game turn, a nod for a task, a wiggle for a message. Tap opens it, a flick
   up puts it away, and it leaves by itself after a few seconds.

   Fed by notifyInApp() (lib/account/notify.ts) and by pushes that arrive while the
   app is on screen (the service worker hands them over instead of the tray). */

const STAY = 5600;

/* The head from the app icon: the same outline and the linked pill eyes. */
const HEAD = 'M204.9 0C215.8 5.7 211 15.8 205.9 26.4C200.4 38 194.6 50.3 208.9 57.9C224.7 66.5 238.9 78.1 250.6 92C253.6 91.4 256.7 90.2 259.8 89C266.5 86.4 272.8 83.9 276.6 88.9C276.4 90.5 276.2 92.1 276 93.7C274.5 102.5 271.9 110.7 268.4 118.4C282.2 144.4 288.2 174 285.9 203.5C283.5 233 272.8 261.1 255.2 284.3L240 330H40L33.8 287.6C15.5 265 4.1 237.2.9 207.8C-2.3 178.3 3 148.6 16 122.3C37.4 78.8 98.3 16.1 195 1.3C198.2.8 201.6.4 204.9 0Z';

function Peek({ kind }: { kind: NoteKind }) {
  return (
    <>
    <span className={`mb-peek is-${kind}`} aria-hidden>
      <svg className="mb-head" viewBox="-6 -6 298 236" width="62" height="49">
        <defs>
          <radialGradient id="mb-hd" cx=".62" cy=".2" r=".95"><stop offset="0" stopColor="#fff" /><stop offset=".6" stopColor="#F6F6FA" /><stop offset="1" stopColor="#D8D8E2" /></radialGradient>
        </defs>
        <path d={HEAD} fill="url(#mb-hd)" stroke="rgba(15,15,26,.08)" strokeWidth="3" />
        <g className="mb-eyes">
          <path d="M102 197H188" stroke="#111114" strokeWidth="6" strokeLinecap="round" />
          <rect x="80" y="176" width="28" height="42" rx="13" fill="#111114" />
          <rect x="182" y="176" width="28" height="42" rx="13" fill="#111114" />
          <ellipse cx="90" cy="186" rx="4.5" ry="6" fill="#fff" opacity=".85" />
          <ellipse cx="192" cy="186" rx="4.5" ry="6" fill="#fff" opacity=".85" />
        </g>
      </svg>
    </span>
    <span className="mb-hand is-l" aria-hidden /><span className="mb-hand is-r" aria-hidden />
    </>
  );
}

export default function MyloBanner() {
  const router = useRouter();
  const [queue, setQueue] = useState<InAppNote[]>([]);
  const [leaving, setLeaving] = useState(false);
  const cur = queue[0];
  const timer = useRef<number | null>(null);
  const drag = useRef<{ y: number; dy: number } | null>(null);
  const [dy, setDy] = useState(0);

  const seen = useRef(new Map<string, number>());
  const path = usePathname();
  const push = useCallback((n: InAppNote) => {
    if (inGame()) return;
    // The same reminder can come from the phone push and from the app's own check.
    const now = Date.now(); const last = seen.current.get(n.id);
    if (last && n.kind !== 'message' && now - last < 5 * 60000) return;
    seen.current.set(n.id, now);
    // A second message from the same chat takes the first one's place.
    setQueue(q => (q.some(x => x.id === n.id) ? q.map(x => (x.id === n.id ? n : x)) : [...q, n].slice(-4)));
  }, []);
  useEffect(() => {
    const onNote = (e: Event) => push((e as CustomEvent<InAppNote>).detail);
    const onSw = (e: MessageEvent) => {
      const d = e.data as { type?: string; note?: { title?: string; body?: string; url?: string; tag?: string } };
      if (d?.type !== 'mylo-push' || !d.note) return;
      const tag = d.note.tag || `push-${Date.now()}`;
      push({ id: tag, title: d.note.title || 'Mylo', body: d.note.body || '', url: d.note.url || '/today', kind: kindOf(tag) });
    };
    window.addEventListener('mylo:notify', onNote);
    navigator.serviceWorker?.addEventListener('message', onSw);
    // Opening Mylo clears the count on its icon.
    const clear = () => { if (document.visibilityState === 'visible') (navigator as Navigator & { clearAppBadge?: () => Promise<void> }).clearAppBadge?.().catch(() => {}); };
    clear(); document.addEventListener('visibilitychange', clear);
    return () => { window.removeEventListener('mylo:notify', onNote); navigator.serviceWorker?.removeEventListener('message', onSw); document.removeEventListener('visibilitychange', clear); };
  }, [push]);

  const close = useCallback(() => {
    setLeaving(true);
    window.setTimeout(() => { setQueue(q => q.slice(1)); setLeaving(false); setDy(0); }, 260);
  }, []);
  useEffect(() => {
    if (!cur) return;
    timer.current = window.setTimeout(close, STAY);
    try { navigator.vibrate?.(cur.kind === 'game' ? [30, 40, 30] : 18); } catch { /* not allowed */ }
    return () => { if (timer.current) window.clearTimeout(timer.current); };
  }, [cur, close]);

  if (!cur || inGame(path)) return null;
  const open = () => { close(); router.push(cur.url); };
  return (
    <div className="mb-wrap" role="status" aria-live="polite">
      <div className={`mb is-${cur.kind}${leaving ? ' is-out' : ''}`} key={cur.id} style={dy ? { transform: `translateY(${Math.min(0, dy)}px)`, transition: 'none' } : undefined}
           onPointerDown={e => { drag.current = { y: e.clientY, dy: 0 }; if (timer.current) window.clearTimeout(timer.current); }}
           onPointerMove={e => { if (!drag.current) return; drag.current.dy = e.clientY - drag.current.y; setDy(drag.current.dy); }}
           onPointerUp={() => { const d = drag.current?.dy ?? 0; drag.current = null; if (d < -28) close(); else if (Math.abs(d) < 6) open(); else { setDy(0); timer.current = window.setTimeout(close, 2400); } }}
           onPointerCancel={() => { drag.current = null; setDy(0); }}>
        {cur.kind !== 'message' && <Peek kind={cur.kind} />}
        <span className="mb-pic" aria-hidden>{cur.who ? <Avatar name={cur.who.name} size={40} id={cur.who.id} /> : <img src="/icon-192.png?v=20261214" alt="" />}</span>
        <button type="button" className="mb-body" onClick={e => { if (e.detail === 0) open(); }} aria-label={`${cur.title}. ${cur.body}. Open`}>
          <span className="mb-top"><span className="mb-title">{cur.title}</span><span className="mb-now">now</span></span>
          {cur.body && <span className="mb-text">{cur.body}</span>}
        </button>
        {queue.length > 1 && <span className="mb-more">+{queue.length - 1}</span>}
      </div>
    </div>
  );
}
