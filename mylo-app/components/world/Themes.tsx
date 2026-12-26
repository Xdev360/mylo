'use client';

import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import Icon from '@/components/Icon';
import { morph } from '@/components/apps/motion';
import QuickTodo from '@/components/QuickTodo';
import Mylo from './Mylo';
import Orbit from '@/components/motion/Orbit';
import { WorldHeader, WorldPage, wi } from './ui';
import { useLocal } from '@/lib/local';
import { onDay, useStore } from '@/lib/store';
import { useStreak } from '@/lib/goals';
import { dayLetter, greeting, iso, longDate, thisWeek, todayIso } from '@/lib/dates';
import { KEYS, useLook, usePhoneIsDark, useTheme, type Mode, type StyleId } from '@/lib/world';
import LiveWall from '@/components/rooms/LiveWall';
import { AMBIENT, SCENES, SCENE_FX } from '@/components/system/Ambient';

/* ── T3 App theme library ─────────────────────────────────────────────────
   Every theme comes in light and dark. Pick Light, Dark or Auto (follows the
   phone) at the top; spin the themes, each a small live Today screen in
   that theme with its moving layer, and wear the one in front. */
const APP_THEMES: { id: StyleId; label: string; note: string; moving?: boolean; fresh?: boolean }[] = [
  { id: 'classic', label: 'Classic', note: 'Clean and calm, ink buttons' },
  { id: 'winter', label: 'Winter', note: 'A cabin in the snow, day and night', moving: true, fresh: true },
  { id: 'summer', label: 'Summer', note: 'Sunflowers and a turning windmill', moving: true, fresh: true },
  { id: 'beach', label: 'Beach', note: 'Palms, waves and a beach hut', moving: true, fresh: true },
  { id: 'forest', label: 'Forest', note: 'Deep woods, a log cabin and a deer', moving: true, fresh: true },
  { id: 'spring', label: 'Spring', note: 'Cherry blossom over a flower meadow', moving: true, fresh: true },
  { id: 'web', label: 'Spider web', note: 'Red webs and a spider on its thread', moving: true },
  { id: 'blush', label: 'Blush', note: 'Soft pinks and floating hearts', moving: true },
];

/* A small Today screen wearing the theme. */
export function ThemePreview({ id, dark }: { id: StyleId; dark: boolean }) {
  const kind = SCENE_FX[id] ? SCENE_FX[id][dark ? 1 : 0] : AMBIENT[id];
  return (
    <span className={`thp${SCENES.has(id) ? ' has-scene' : ''}`} data-t={id} data-m={dark ? 'dark' : 'light'} aria-hidden>
      {kind && <LiveWall id={kind} amb small />}
      <span className="thp-date">Wednesday</span>
      <span className="thp-hello">Good evening</span>
      <span className="thp-hero"><small>Today</small><b>3 of 5</b><span className="thp-bar"><span /></span></span>
      <span className="thp-row"><span className="thp-dot is-on" />Morning run</span>
      <span className="thp-row"><span className="thp-dot is-on" />Read 20 pages</span>
      <span className="thp-row"><span className="thp-dot" />Call mum</span>
      <span className="thp-btn">Add</span>
      <span className="thp-tabs"><i /><i /><i /><i /></span>
    </span>
  );
}

function useRail(count: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const onScroll = () => { const el = ref.current; if (!el) return; const w = el.firstElementChild?.getBoundingClientRect().width ?? 1; setAt(Math.max(0, Math.min(count - 1, Math.round(el.scrollLeft / (w + 12))))); };
  const go = (i: number) => { const el = ref.current?.children[i] as HTMLElement | undefined; el?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' }); };
  return { ref, at, onScroll, go };
}

export function AppTheme() {
  return <WorldPage className="w-themes th-page"><AppThemeBody /></WorldPage>;
}
function AppThemeBody() {
  const { style, mode, setStyle, setMode } = useTheme();
  const phoneDark = usePhoneIsDark();
  const dark = mode === 'dark' || (mode === 'system' && phoneDark);
  const [pick, setPick] = useState<StyleId>(style);
  const at = Math.max(0, APP_THEMES.findIndex(x => x.id === pick));
  const t = APP_THEMES[at];
  const inUse = style === t.id;
  return (
    <>
      <WorldHeader title="Themes" fallback="/settings" />
      <div className="th-mode" role="radiogroup" aria-label="Light or dark" style={{ '--i': ['light', 'dark', 'system'].indexOf(mode) } as React.CSSProperties}>
        {([['light', 'Light'], ['dark', 'Dark'], ['system', 'Auto']] as const).map(([m, label]) => (
          <button key={m} type="button" role="radio" aria-checked={mode === m} className={mode === m ? 'is-on' : ''} onClick={() => morph(() => setMode(m as Mode))}>{label}</button>
        ))}
      </div>
      <p className="t-caption c-2 w-center th-mode-note">{mode === 'system' ? `Auto follows your phone. ${phoneDark ? 'Dark' : 'Light'} right now.` : `Every theme in ${mode}.`}</p>
      <Orbit className="th-orb" index={at} onIndex={i => setPick(APP_THEMES[i].id)} height={1.12} itemSize={0.5} aspect={17 / 9} onPick={() => { if (!inUse) morph(() => setStyle(t.id)); }}
             items={APP_THEMES.map(x => ({ id: x.id, label: `${x.label}${style === x.id ? ', in use' : ''}`, node: <ThemePreview id={x.id} dark={dark} /> }))} />
      <div key={t.id} className="th-orb-words bst-words" aria-live="polite"><h2>{t.label}</h2><p>{t.note}</p></div>
      <button type="button" className="btn-primary th-put" onClick={() => morph(() => setStyle(t.id))} disabled={inUse}>{inUse ? 'You\u2019re wearing this' : `Wear ${t.label}`}</button>
    </>
  );
}

/* ── T1 Chat theme library ──────────────────────────────────────────────
   Same as the app themes: swipe, tap, and Use is there. A room can pass its
   name to show who else sees it (?name=). */
const CHAT_THEMES = [
  { id: 'default', label: 'Default' }, { id: 'midnight', label: 'Midnight' }, { id: 'blush', label: 'Blush' },
  { id: 'iron', label: 'Iron' }, { id: 'garden', label: 'Garden' }, { id: 'sunset', label: 'Sunset' }
];
export function ChatTheme({ room }: { room?: string }) {
  return <WorldPage className="w-themes th-page"><ChatThemeBody room={room} /></WorldPage>;
}
function ChatThemeBody({ room }: { room?: string }) {
  const [saved, setSaved] = useLocal<string>(KEYS.chatTheme, 'default');
  const [pick, setPick] = useState(saved);
  const rail = useRail(CHAT_THEMES.length);
  const t = CHAT_THEMES.find(x => x.id === pick)!;
  return (
    <>
      <WorldHeader title="Chat theme" fallback="/chats" />
      {room && <p className="t-body c-2 w-center w-lede">{room} sees it too.</p>}
      <div className="th-rail is-chat" ref={rail.ref} onScroll={rail.onScroll} role="radiogroup" aria-label="Chat theme">
        {CHAT_THEMES.map((x, i) => (
          <button key={x.id} type="button" role="radio" aria-checked={pick === x.id} className={`th-card is-chat${pick === x.id ? ' is-on' : ''}`} onClick={() => { setPick(x.id); rail.go(i); }}>
            <span className="th-art"><img src={`/figma/world/theme/chat-${x.id}.svg`} alt="" />{saved === x.id && <span className="th-using">In use</span>}</span>
            <span className="th-name">{x.label}</span>
          </button>
        ))}
      </div>
      <div className="th-dots" aria-hidden>{CHAT_THEMES.map((x, i) => <span key={x.id} className={i === rail.at ? 'is-on' : ''} />)}</div>
      <div className={`th-use${saved !== pick ? ' is-up' : ''}`} aria-live="polite">
        <span className="th-use-text"><span className="t-title-s">{t.label}</span><span className="t-caption c-2">{saved === pick ? 'In this chat now' : room ? `${room} sees it too` : 'For your chats'}</span></span>
        <button type="button" className="btn-primary th-use-btn" onClick={() => setSaved(pick)} disabled={saved === pick}>{saved === pick ? 'In use' : 'Use'}</button>
      </div>
    </>
  );
}

/* ── T4 Today · Blush theme (879:193176), T5 Today · Gym theme (879:193486)
   The person's own Today, dressed in the theme they are working toward. */
export function SkinPreview({ skin }: { skin: 'blush' | 'gym' }) {
  return <WorldPage className={`w-skin w-skin-${skin}`} tabs><SkinBody /></WorldPage>;
}
function SkinBody() {
  const { items } = useStore();
  const streakNow = useStreak();
  const [look] = useLook();
  const now = useMemo(() => new Date(), []);
  const today = todayIso();
  const mine = onDay(items, today);
  const left = mine.filter(i => !i.done).length, done = mine.length - left;
  const pct = mine.length ? Math.round((done / mine.length) * 100) : 0;
  const n = streakNow;
  return (
    <>
      <span className="w-skin-pattern" aria-hidden />
      <header className="today-top">
        <Link href="/themes" className="back-btn" aria-label="Back"><Icon name={wi('back')} size={20} /></Link>
        <div className="today-top-right">
          <span className="streak w-skin-streak"><Icon name="flame" size={16} /><span className="t-title-s">{n}</span></span>
        </div>
      </header>
      <div className="today-hello">
        <p className="t-body-s c-2">{longDate(now)}</p>
        <h1 className="today-greeting">{greeting(now)}</h1>
        <p className="t-body c-2">{left} left today.</p>
      </div>
      <section className="card week-card w-skin-card" aria-label="This week">
        <div className="week">
          {thisWeek(now).map(d => {
            const ds = onDay(items, iso(d)); const isT = iso(d) === today;
            const dot = isT ? 'today' : !ds.length ? 'empty' : ds.every(i => i.done) ? 'done' : 'part';
            return (
              <span key={iso(d)} className={`day${isT ? ' is-today' : ''}`}>
                <span className="t-caption day-d">{dayLetter(d)}</span><span className="day-n">{d.getDate()}</span><span className={`day-dot dot-${dot}`} />
              </span>
            );
          })}
        </div>
      </section>
      <section className="hero-card w-skin-hero" aria-label="Today, live">
        <div className="hero-text">
          <p className="t-label hero-live"><span className="live-dot" />Today · Live</p>
          <p className="hero-count"><span className="t-display">{left}</span><span className="t-body">tasks left</span></p>
          <p className="hero-chips"><span className="hero-chip t-caption"><Icon name="check-circle" size={16} />{done} of {mine.length} done</span></p>
        </div>
        <Mylo look={look} size={112} className="w-skin-mylo" />
      </section>
      <section className="card progress w-skin-card">
        <div className="section-head"><h2 className="t-title-s">Today’s progress</h2><span className="t-body c-2">{pct}%</span></div>
        <div className="bar"><span className="bar-fill" style={{ width: `${pct}%` }} /></div>
        <p className="t-body-s c-2">You {done} of {mine.length}</p>
      </section>
      <QuickTodo />
    </>
  );
}
