'use client';

import { useEffect, useRef, useState } from 'react';
import { SITE } from '@/lib/content';

/* The whole website: what Mylo is, the way in, and the app itself running in
   a phone. Tap a line and the phone shows it. Every clip is the real app. */
const THINGS = [
  { id: 'ai', title: 'Say it, and it\u2019s set', text: 'Talk to Mylo. Your words type themselves and become a plan.' },
  { id: 'routines', title: 'Routines with steps', text: 'Wake up, pray, read, stretch. Tick each one as you go.' },
  { id: 'rooms', title: 'Rooms with your people', text: 'Chat, share goals and see who showed up today.' },
  { id: 'mylo', title: 'A Mylo that\u2019s yours', text: 'Pick the colour, the face, the outfit.' },
  { id: 'vibe', title: 'Vibe', text: 'Post what you did. Your friends cheer.' },
  { id: 'journal', title: 'Journal', text: 'One line a night. That\u2019s enough.' }
] as const;

export default function Start() {
  const [at, setAt] = useState(0);
  const [held, setHeld] = useState(false);
  const [pct, setPct] = useState(0);
  const vids = useRef<(HTMLVideoElement | null)[]>([]);
  const next = () => { if (!held) setAt(a => (a + 1) % THINGS.length); else { const v = vids.current[at]; if (v) { v.currentTime = 0; void v.play().catch(() => {}); } } };
  useEffect(() => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    vids.current.forEach((v, i) => { if (!v) return; if (i === at && !still) { v.preload = 'auto'; v.currentTime = 0; void v.play().catch(() => {}); } else v.pause(); });
    const n = vids.current[(at + 1) % THINGS.length]; if (n && !still) n.preload = 'auto';
  }, [at]);
  const tilt = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'mouse') return;
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--rx', `${((e.clientY - r.top) / r.height - 0.5) * -5}deg`); e.currentTarget.style.setProperty('--ry', `${((e.clientX - r.left) / r.width - 0.5) * 7}deg`);
  };
  return (
    <main className="st" onPointerMove={tilt}>
      <div className="st-top">
        <h1>Do your goals with your people</h1>
        <p>Mylo is a place for your routines, your goals and the friends who keep you going.</p>
        <div className="st-go"><a className="st-btn" href={SITE.appUrl} data-cta="try">Try the app<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12h14M13 6l6 6-6 6" /></svg></a><small>Free. Opens in your browser.</small></div>
      </div>
      <div className="st-stage">
        <div className="st-phone">
          <div className="st-screen">
            {THINGS.map((t, i) => (
              <video key={t.id} ref={el => { vids.current[i] = el; }} className={i === at ? 'is-on' : ''} src={`/clips/${t.id}.mp4`} poster={i < 2 ? `/clips/${t.id}.webp` : undefined} preload={i === 0 ? 'auto' : 'none'} muted playsInline
                     aria-hidden={i !== at} aria-label={`${t.title}, in the app`} onTimeUpdate={e => { if (i === at) setPct(e.currentTarget.currentTime / (e.currentTarget.duration || 1)); }} onEnded={next}
                     onLoadedData={e => { if (!e.currentTarget.poster) e.currentTarget.poster = `/clips/${t.id}.webp`; }} />
            ))}
          </div>
        </div>
      </div>
      <ul className="st-list" aria-label="What is in the app">
        {THINGS.map((t, i) => (
          <li key={t.id}>
            <button type="button" className={i === at ? 'is-on' : ''} aria-pressed={i === at} onClick={() => { setHeld(true); setAt(i); setPct(0); }}>
              <b>{t.title}</b><span>{t.text}</span><i aria-hidden><em style={{ transform: `scaleX(${i === at ? pct : 0})` }} /></i>
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}
