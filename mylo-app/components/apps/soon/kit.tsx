'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { stampNav } from '@/components/NavMotion';

/* Shared parts of the coming soon apps (Figma "Mylo · Coming soon apps v3",
   35:114): white screens, dark hero cards, Strava-style stat rows, a glass tab
   bar, and Mylo doing the moves. Every app runs as a working preview with your
   own rooms and what you type: nothing is saved, sent or charged yet. */
export type Tone = 'resub' | 'lift' | 'stride' | 'wake';

export const P = {
  back: 'm15 18-6-6 6-6', x: 'M18 6 6 18M6 6l12 12', chev: 'm9 18 6-6-6-6', plus: 'M5 12h14M12 5v14', minus: 'M5 12h14', check: 'M20 6 9 17l-5-5',
  bell: 'M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0', home: 'M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
  list: 'M3 7h18M3 12h18M7 17h10', chart: 'M3 3v18h18M7 16v-4M12 16V8M17 16v-7', share: 'M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8M16 6l-4-4-4 4M12 2v13',
  copy: 'M9 9h11v11H9zM5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1', lock: 'M5 11h14v10H5zM7 11V7a5 5 0 0 1 10 0v4', unlock: 'M5 11h14v10H5zM7 11V7a5 5 0 0 1 9.9-1',
  eye: 'M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7ZM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', card: 'M2 5h20v14H2zM2 10h20', link: 'M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71',
  play: 'm6 3 14 9-14 9z', timer: 'M10 2h4M12 14l3-3M12 22a8 8 0 1 0 0-16 8 8 0 0 0 0 16z', flame: 'M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.07-2.14-.22-4.05 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.15.43-2.29 1-3a2.5 2.5 0 0 0 2.5 2.5z',
  dumbbell: 'M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11', run: 'M13 4a1.5 1.5 0 1 0 3 0 1.5 1.5 0 0 0-3 0M7 21l3-6 3 2v4M10 15l2-6 4 3 3-1M8 10l4-1',
  walk: 'M12 4a1.5 1.5 0 1 0 3 0 1.5 1.5 0 0 0-3 0M9 21l2-6 2 2v4M11 15l1-6-3 2-1 3M12 9l3 3h3', alarm: 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM12 9v4l2 2M5 3 2 6M22 6l-3-3',
  sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41',
  moon: 'M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z', keyboard: 'M2 4h20v16H2zM6 8h.01M10 8h.01M14 8h.01M18 8h.01M7 16h10', camera: 'M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3zM12 16a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  steps: 'M4 16c0-3 2-4 2-7s1.6-5 4-5 2.4 2.2 1.4 5S9 13.5 9 16a2.5 2.5 0 0 1-5 0zM14 20c0-2.6 1.4-3.4 1.4-6s1.6-4.4 3.6-4.4 2.2 2 1.3 4.6-1.3 3.4-1.3 5.8a2.5 2.5 0 0 1-5 0z',
  music: 'M9 18V5l12-2v13M6 21a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM18 19a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', bellOff: 'M8.7 3A6 6 0 0 1 18 8a21.3 21.3 0 0 0 .6 5M17 17H3s3-2 3-9a4.67 4.67 0 0 1 .3-1.7M10.3 21a1.94 1.94 0 0 0 3.4 0M2 2l20 20',
  vol: 'M11 5 6 9H2v6h4l5 4zM15.54 8.46a5 5 0 0 1 0 7.07', search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3', sparkle: 'M12 3l1.9 5.6L19.5 10l-5.6 1.9L12 17.5l-1.9-5.6L4.5 10l5.6-1.4z'
};
export const I = ({ d, size = 20, className }: { d: string; size?: number; className?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}><path d={d} /></svg>
);

export const naira = (n: number) => `\u20a6${Math.round(n).toLocaleString('en-NG')}`;

/* One app: a screen stack with a back button that walks it, leaving the app at the bottom. */
export function useStack<S extends string>(first: S) {
  const router = useRouter();
  const [stack, setStack] = useState<S[]>([first]);
  const top = stack[stack.length - 1];
  const go = (s: S) => { setStack(x => [...x, s]); window.scrollTo({ top: 0 }); };
  const tab = (s: S) => { setStack([s]); window.scrollTo({ top: 0 }); };
  const back = () => { if (stack.length > 1) { setStack(x => x.slice(0, -1)); window.scrollTo({ top: 0 }); } else { stampNav('pop'); router.push('/apps'); } };
  return { top, go, tab, back, depth: stack.length };
}

export function Screen({ tone, children, dock }: { tone: Tone; children: React.ReactNode; dock?: React.ReactNode }) {
  return <main className={`screen on-desk sv no-tabs is-${tone}${dock ? ' has-dock' : ''}`}>{children}{dock}</main>;
}

export function Top({ title, sub, kicker, onBack, close, right, big }: { title: string; sub?: string; kicker?: string; onBack?: () => void; close?: boolean; right?: React.ReactNode; big?: boolean }) {
  if (big) return (
    <header className="sv-top is-big">
      <div className="sv-top-t">{kicker && <p className="sv-kicker">{kicker}</p>}<h1 className="sv-h1">{title}</h1></div>
      {right}
    </header>
  );
  return (
    <header className="sv-top">
      <button type="button" className="sv-round" onClick={onBack} aria-label={close ? 'Close' : 'Back'}><I d={close ? P.x : P.back} /></button>
      <div className="sv-top-c"><p className="sv-top-title">{title}</p>{sub && <p className="sv-top-sub">{sub}</p>}</div>
      {right ?? <span className="sv-round is-ghost" aria-hidden />}
    </header>
  );
}
export const Round = ({ d, label, onClick, href }: { d: string; label: string; onClick?: () => void; href?: string }) =>
  href ? <Link href={href} className="sv-round" aria-label={label}><I d={d} /></Link> : <button type="button" className="sv-round" aria-label={label} onClick={onClick}><I d={d} /></button>;

export function Dock({ items, on, onTab }: { items: [string, string][]; on: number; onTab: (i: number) => void }) {
  return (
    <nav className="sv-dock" aria-label="App tabs">
      {items.map(([d, n], i) => (
        <button key={n} type="button" className={i === on ? 'is-on' : ''} aria-current={i === on ? 'page' : undefined} onClick={() => onTab(i)}><I d={d} />{i === on && <span>{n}</span>}</button>
      ))}
    </nav>
  );
}
export const Footer = ({ children }: { children: React.ReactNode }) => <div className="sv-foot">{children}</div>;
export const Btn = ({ children, kind = 'ink', onClick, disabled, d }: { children: React.ReactNode; kind?: 'ink' | 'tone' | 'soft'; onClick?: () => void; disabled?: boolean; d?: string }) =>
  <button type="button" className={`sv-btn is-${kind}`} onClick={onClick} disabled={disabled}>{d && <I d={d} size={18} />}{children}</button>;
export const Pill = ({ children, kind = 'soft', d }: { children: React.ReactNode; kind?: 'soft' | 'tone' | 'solid' | 'green' | 'dark'; d?: string }) =>
  <span className={`sv-pill is-${kind}`}>{d && <I d={d} size={13} />}{children}</span>;
export const Stats = ({ items, dark }: { items: [string, string, string?][]; dark?: boolean }) => (
  <div className={`sv-stats${dark ? ' is-dark' : ''}`}>{items.map(([l, v, u]) => <div key={l}><small>{l}</small><b>{v}{u && <em>{u}</em>}</b></div>)}</div>
);
export const Ring = ({ pct, size = 96, stroke = 10, track, children }: { pct: number; size?: number; stroke?: number; track?: string; children?: React.ReactNode }) => {
  const r = (size - stroke) / 2; const c = 2 * Math.PI * r;
  return (
    <span className="sv-ring" style={{ width: size, height: size }}>
      <svg width={size} height={size} aria-hidden><circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track ?? 'var(--sv-track)'} strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--sv-tone)" strokeWidth={stroke} strokeLinecap="round" strokeDasharray={`${Math.max(0, Math.min(1, pct)) * c} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} /></svg>
      <span className="sv-ring-in">{children}</span>
    </span>
  );
};
export const Toggle = ({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) =>
  <button type="button" role="switch" aria-checked={on} aria-label={label} className={`sv-tog${on ? ' is-on' : ''}`} onClick={() => onChange(!on)}><i /></button>;
export const Seg = ({ items, on, onPick }: { items: string[]; on: number; onPick: (i: number) => void }) =>
  <div className="sv-seg" role="tablist">{items.map((s, i) => <button key={s} type="button" role="tab" aria-selected={i === on} className={i === on ? 'is-on' : ''} onClick={() => onPick(i)}>{s}</button>)}</div>;
export const Row = ({ lead, title, sub, right, onClick }: { lead?: React.ReactNode; title: string; sub?: string; right?: React.ReactNode; onClick?: () => void }) => {
  const body = <>{lead}<span className="sv-row-t"><b>{title}</b>{sub && <small>{sub}</small>}</span>{right}</>;
  return onClick ? <button type="button" className="sv-row" onClick={onClick}>{body}</button> : <div className="sv-row">{body}</div>;
};
export const Tile = ({ d, kind = 'tone', size = 40 }: { d: string; kind?: 'tone' | 'solid' | 'white' | 'green'; size?: number }) =>
  <span className={`sv-tile is-${kind}`} style={{ width: size, height: size }}><I d={d} size={Math.round(size * 0.5)} /></span>;
export const Soon = () => <p className="sv-note">Preview. Try it out: nothing here is saved, sent or charged yet.</p>;

/* A ticking clock for live screens. */
export function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), ms); return () => clearInterval(t); }, [ms]);
  return now;
}

/* Mylo doing the move, drawn from his own picture (with his hands): push-ups,
   squats, curls with dumbbells and a plank, each looping softly. */
export type Move = 'push' | 'squat' | 'curl' | 'plank' | 'wave';
export function MyloMove({ move, size = 200 }: { move: Move; size?: number }) {
  if (move === 'wave') return (
    <span className="sv-mylo is-wave" style={{ width: size, height: size * 0.82 }} aria-hidden>
      <span className="sv-mylo-body"><img src="/figma/apps/mylo-ai.svg" alt="" /></span>
    </span>
  );
  // The poses come from the Figma components (35:115), moving on their own.
  return <img className="sv-mylo is-pose" src={`/soon/mylo-${move}.svg`} alt="" width={size} height={Math.round(size * 200 / 240)} aria-hidden />;
}
export const Thumb = ({ move, size = 56 }: { move: Move; size?: number }) => (
  <span className="sv-thumb" style={{ width: size, height: size }}><MyloMove move={move} size={size * 1.25} /></span>
);
export const stamp = () => Date.now();
