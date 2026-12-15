'use client';

import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import Icon from '@/components/Icon';
import { morph } from '@/components/apps/motion';
import QuickTodo from '@/components/QuickTodo';
import Mylo from './Mylo';
import { Switch, WorldHeader, WorldPage, wi } from './ui';
import { useLocal } from '@/lib/local';
import { onDay, useStore } from '@/lib/store';
import { useStreak } from '@/lib/goals';
import { dayLetter, greeting, iso, longDate, thisWeek, todayIso } from '@/lib/dates';
import { KEYS, useLook, usePhoneIsDark, useTheme, type ThemeChoice } from '@/lib/world';

/* ── T3 App theme library ─────────────────────────────────────────────────
   Swipe through the themes; tap one and Use appears at once, pinned above the
   tab bar, so nothing has to be scrolled to. The choice is kept and stamped as
   data-theme on <html>; "Follow the phone" clears it. Every theme is open
   while the app is free. */
const APP_THEMES = [
  { id: 'light', label: 'Classic', art: 'classic', note: 'Clean white with ink buttons' },
  { id: 'dark', label: 'Dark', art: 'dark', note: 'Easy on the eyes at night' },
  { id: 'web', label: 'Web', art: 'web', note: 'Graphite, silver threads and a thread that sways', fresh: true },
  { id: 'doomsday', label: 'Doomsday', art: 'doomsday', note: 'Ash sky, cracked ground and rising embers', fresh: true },
  { id: 'blush', label: 'Blush', art: 'blush', note: 'Soft pinks all through' },
  { id: 'gym', label: 'Gym', art: 'gym', note: 'Warm stone and orange' },
  { id: 'study', label: 'Study', art: 'study', note: 'Paper cream and deep blue' },
  { id: 'ocean', label: 'Ocean', art: 'ocean', note: 'Sea blue and teal' }
] as const;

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
  const [theme, setTheme] = useTheme();
  const phoneDark = usePhoneIsDark();
  const shown = theme === 'system' ? (phoneDark ? 'dark' : 'light') : theme;
  const [pick, setPick] = useState<string>(shown);
  const rail = useRail(APP_THEMES.length);
  const t = APP_THEMES.find(x => x.id === pick) ?? APP_THEMES[0];
  const inUse = theme !== 'system' && theme === t.id;
  const use = () => morph(() => setTheme(t.id as ThemeChoice));
  return (
    <>
      <WorldHeader title="Themes" fallback="/settings" />
      <div className="w-follow">
        <span className="t-body c-ink w-grow">Follow the phone</span>
        <Switch on={theme === 'system'} label="Follow the phone" onChange={v => morph(() => { setTheme(v ? 'system' : (shown as 'light' | 'dark')); setPick(shown); })} />
      </div>
      <div className="th-rail" ref={rail.ref} onScroll={rail.onScroll} role="radiogroup" aria-label="App theme">
        {APP_THEMES.map((x, i) => (
          <button key={x.id} type="button" role="radio" aria-checked={pick === x.id} className={`th-card${pick === x.id ? ' is-on' : ''}`}
                  onClick={() => { setPick(x.id); rail.go(i); }}>
            <span className="th-art"><img src={`/figma/world/theme/app-${x.art}.svg`} alt="" />{'fresh' in x && <span className="th-new">New</span>}{theme === x.id && <span className="th-using">In use</span>}</span>
            <span className="th-name">{x.label}</span>
            <span className="th-note">{x.note}</span>
          </button>
        ))}
      </div>
      <div className="th-dots" aria-hidden>{APP_THEMES.map((x, i) => <span key={x.id} className={i === rail.at ? 'is-on' : ''} />)}</div>
      <div className={`th-use${pick !== shown || !inUse ? ' is-up' : ''}`} aria-live="polite">
        <span className="th-use-text"><span className="t-title-s">{t.label}</span><span className="t-caption c-2">{inUse ? 'You\u2019re using this one' : 'Tap Use to put it on'}</span></span>
        <button type="button" className="btn-primary th-use-btn" onClick={use} disabled={inUse}>{inUse ? 'In use' : 'Use'}</button>
      </div>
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
