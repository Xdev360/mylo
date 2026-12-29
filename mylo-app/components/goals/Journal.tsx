'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useRef, useState } from 'react';
import Icon from '@/components/ui/Icon';
import { stampNav } from '@/components/shell/NavMotion';
import ScreenHeader from '@/components/ui/ScreenHeader';
import Sheet from '@/components/ui/Sheet';
import { Confetti } from './Moments';
import { useHydrated } from '@/lib/core/local';
import { fromIso, iso, todayIso, weekdayName } from '@/lib/core/dates';
import { JOURNAL_TAGS, MOODS, nightsInRow, useJournal, useLock, weekOf, type Entry, type Mood } from '@/lib/goals';

/* J1 How was today, J2 Saved · streak, J3 Journal entry, J4 Journal locked.
   One entry a day: a mood, what made it so, a line and maybe a photo. Only
   on this device, and behind a passcode (and Face ID where the device has
   it) once locked. */
const sticker = (m: Mood) => `/figma/goals/sticker-${m}.svg`;
const longDay = (d: Date) => `${weekdayName(d)} ${d.getDate()} ${d.toLocaleDateString('en-GB', { month: 'long' })}`;

/* Photos are kept small: 1200px on the long side, as a JPEG. */
function shrink(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, 1200 / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src); resolve(c.toDataURL('image/jpeg', 0.8));
    };
    img.onerror = reject;
    img.src = URL.createObjectURL(file);
  });
}

/* ── J3 · How was today (new entry) ──────────────────────────────────────
   Figma "J3 · New entry" (Journal + Milestones, Dec 2026): the five Mylos as
   tiles, what made it that way, one line, a photo, then save. ?mood= arrives
   from the Tonight card on the journal home. */
export function JournalForm() {
  const ready = useHydrated();
  return ready ? <Gate><Form /></Gate> : <main className="screen on-desk" aria-busy="true" />;
}
function Form() {
  const q = useSearchParams();
  const router = useRouter();
  const [journal, setJournal] = useJournal();
  const day = q.get('day') && q.get('day')! <= todayIso() ? q.get('day')! : todayIso();
  const was = journal[day];
  const pre = MOODS.find(m => m.id === q.get('mood'))?.id;
  const [mood, setMood] = useState<Mood | undefined>(pre ?? was?.mood);
  const [tags, setTags] = useState<string[]>(was?.tags ?? []);
  const [line, setLine] = useState(was?.line ?? '');
  const [photo, setPhoto] = useState(was?.photo);
  const [err, setErr] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const d = fromIso(day);
  const now = new Date();
  const stamp = day === todayIso() ? `${weekdayName(d)}, ${now.toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase()}` : longDay(d);
  const allTags = [...JOURNAL_TAGS, ...tags.filter(t => !JOURNAL_TAGS.includes(t))];

  function save() {
    if (!mood) { setErr('Pick how today felt first.'); return; }
    const entry: Entry = { mood, tags, line: line.trim(), photo, at: new Date().toISOString() };
    try { setJournal(j => ({ ...j, [day]: entry })); } catch { setErr('This device has no room left for that photo. Try without it.'); return; }
    router.push(was ? `/journal?day=${day}` : '/journal/saved');
  }

  return (
    <main className="screen on-desk jx-form g-no-tabs">
      <header className="jx-head">
        <button type="button" className="jx-round" aria-label="Close" onClick={() => (window.history.length > 1 ? router.back() : router.push('/journal'))}><Icon name="close" size={20} /></button>
        <span className="jx-stamp">{stamp}</span>
        <span className="jx-round is-ghost" aria-hidden />
      </header>
      <h1 className="jx-h1">{day === todayIso() ? 'How was today?' : `How was ${weekdayName(d)}?`}</h1>
      <div className="jx-moods" role="radiogroup" aria-label="How was today?">
        {MOODS.map(m => (
          <button key={m.id} type="button" role="radio" aria-checked={mood === m.id} className={`jx-mood is-${m.id}`} onClick={() => { setMood(m.id); setErr(''); }}>
            <span className="jx-mood-tile"><img src={sticker(m.id)} alt="" width={46} height={55} /></span>
            <span className="jx-mood-l">{m.label}</span>
          </button>
        ))}
      </div>
      <h2 className="jx-h2">What made it that way?</h2>
      <div className="jx-tags">
        {allTags.map(t => (
          <button key={t} type="button" className="jx-tag" aria-pressed={tags.includes(t)} onClick={() => setTags(x => x.includes(t) ? x.filter(y => y !== t) : [...x, t])}>{t}</button>
        ))}
      </div>
      <label className="jx-h2" htmlFor="jx-line">One line about it</label>
      <textarea id="jx-line" className="jx-input" rows={4} maxLength={500} value={line} onChange={e => setLine(e.target.value)} placeholder="What happened, in your own words" />
      {photo ? (
        <div className="jx-photo-wrap">
          <img className="jx-photo" src={photo} alt="Your photo for the day" />
          <button type="button" className="jx-round jx-photo-x" aria-label="Remove photo" onClick={() => setPhoto(undefined)}><Icon name="close" size={18} /></button>
        </div>
      ) : (
        <button type="button" className="jx-addphoto" onClick={() => file.current?.click()}><Icon name="goals/camera" size={20} />Add a photo</button>
      )}
      <input ref={file} type="file" accept="image/*" hidden onChange={async e => { const f = e.target.files?.[0]; if (f) setPhoto(await shrink(f)); e.target.value = ''; }} />
      {err && <p className="jx-err" role="alert">{err}</p>}
      <button type="button" className="jx-btn is-dark jx-save" onClick={save}>{was ? 'Save changes' : day === todayIso() ? 'Save tonight' : 'Save'}</button>
    </main>
  );
}

/* ── J2 · Saved · streak ────────────────────────────────────────────────── */
const PIECES = Array.from({ length: 20 }, (_, i) => ({
  x: 34 + ((i * 71) % 318), y: 96 + ((i * 43) % 147), r: (i * 47) % 360, dot: false,
  c: ['var(--red)', '#F5B83D', 'var(--green)', 'var(--ink)'][i % 4]
}));
export function JournalSaved() {
  const ready = useHydrated();
  const [journal] = useJournal();
  if (!ready) return <main className="screen on-desk" aria-busy="true" />;
  const today = todayIso();
  const n = nightsInRow(journal);
  const week = weekOf();
  const all = week.filter(d => iso(d) <= today).every(d => journal[iso(d)]);
  return (
    <main className="screen on-desk g-moment g-saved g-no-tabs">
      <Confetti pieces={PIECES} />
      <header className="g-moment-nav is-right"><Link href="/today" className="back-btn" aria-label="Close"><Icon name="close" size={20} /></Link></header>
      <img className="g-saved-sticker" src={sticker(journal[today]?.mood ?? 'good')} alt="" width={170} height={170} />
      <p className="t-body-s c-2 g-600">Saved</p>
      <h1 className="g-h28">{n} {n === 1 ? 'day' : 'days'} in a row</h1>
      {all && <p className="t-body c-2">You have written every night this week.</p>}
      <div className="g-jweek">
        {week.map((d, i) => {
          const k = iso(d);
          const state = k === today ? 'today' : journal[k] ? 'done' : 'none';
          return (
            <span key={k} className="g-jweek-day">
              <span className="g-jweek-l">{'MTWTFSS'[i]}</span>
              <span className={`g-jweek-c is-${state}`}>
                {state === 'done' && <Icon name="goals/check-20" size={20} />}
                {state === 'today' && <Icon name="flame" size={20} />}
              </span>
            </span>
          );
        })}
      </div>
      <div className="g-saved-btns">
        <Link href="/today" className="g-btn-ink">Done</Link>
        <Link href="/journal" className="g-btn-ink is-soft">See my journal</Link>
      </div>
    </main>
  );
}

/* ── J1 · Journal home and J2 · Journal entry ───────────────────────────
   Figma "J1 · Journal" and "J2 · Journal entry". Home: nights in a row and
   entries written, tonight's check-in (tap a Mylo to start), the month with
   each night's Mylo, and the latest entries. ?day=<date> opens that entry. */
const TINT: Record<Mood, string> = { rough: 'var(--tint-red)', tired: 'var(--tint-blue)', okay: 'var(--tint-amber)', good: 'var(--tint-green)', great: 'var(--tint-green)' };
const FELT: Record<Mood, string> = { rough: 'You had a rough day', tired: 'You felt tired', okay: 'You felt okay', good: 'You felt good', great: 'You felt great' };
/* A different question each night, so the page never asks the same thing twice in a row. */
const PROMPTS = ['What made you smile today?', 'What did you finish today?', 'Who made today better?', 'What would you do again?', 'What drained you today?',
  'One thing you learned today', 'What are you looking forward to tomorrow?', 'What did you do for yourself today?', 'Where did your time go today?', 'What are you proud of today?'];
const promptFor = (day: string) => PROMPTS[[...day].reduce((n, c) => n + c.charCodeAt(0), 0) % PROMPTS.length];
const timeOf = (at: string) => new Date(at).toLocaleTimeString('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true }).toLowerCase();

export function JournalView() {
  const ready = useHydrated();
  const q = useSearchParams();
  if (!ready) return <main className="screen on-desk" aria-busy="true" />;
  return <Gate>{q.get('day') ? <EntryView day={q.get('day')!} /> : <Home />}</Gate>;
}

function Home() {
  const router = useRouter();
  const [journal] = useJournal();
  const [lock, setLock] = useLock();
  const [lockMenu, setLockMenu] = useState(false);
  const [locking, setLocking] = useState(false);
  const today = todayIso();
  const [month, setMonth] = useState(() => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), 1); });
  const days = Object.keys(journal).sort().reverse();
  const n = nightsInRow(journal);
  const tonight = journal[today];
  const thisMonth = new Date().getFullYear() === month.getFullYear() && new Date().getMonth() === month.getMonth();
  const lead = (month.getDay() + 6) % 7;
  const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells = [...Array.from({ length: lead }, () => null), ...Array.from({ length: count }, (_, i) => new Date(month.getFullYear(), month.getMonth(), i + 1))];
  const monthName = month.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
  const loggedInMonth = cells.filter(c => c && journal[iso(c)]).length;

  return (
    <main className="screen on-desk jx-home g-journal">
      <header className="jx-head">
        <button type="button" className="jx-round" aria-label="Back" onClick={() => (window.history.length > 1 ? router.back() : router.push('/apps'))}><Icon name="chevron-right" size={20} className="flip" /></button>
        <span className="jx-title"><span className="jx-h1 is-24">Journal</span><span className="jx-sub">Only you can see it</span></span>
        <button type="button" className="jx-round" aria-label={lock.on ? 'Journal lock is on' : 'Lock journal'} onClick={() => setLockMenu(true)}><Icon name="system/lock" size={20} /></button>
      </header>

      <section className="jx-stats" aria-label="Your journal so far">
        <div className="jx-stat"><span className="jx-stat-ico is-amber"><Icon name="flame" size={20} /></span><span><span className="jx-stat-n">{n}</span><span className="jx-stat-l">{n === 1 ? 'night in a row' : 'nights in a row'}</span></span></div>
        <div className="jx-stat"><span className="jx-stat-ico is-blue"><Icon name="apps/i-book" size={20} /></span><span><span className="jx-stat-n">{days.length}</span><span className="jx-stat-l">{days.length === 1 ? 'entry written' : 'entries written'}</span></span></div>
      </section>

      {tonight ? (
        <Link href={`/journal?day=${today}`} className="jx-tonight is-done">
          <span className="jx-tonight-face" style={{ background: tonight.mood ? TINT[tonight.mood] : 'var(--surface)' }}>{tonight.mood && <img src={sticker(tonight.mood)} alt="" width={44} height={53} />}</span>
          <span className="jx-tonight-text"><span className="jx-sub">Tonight</span><span className="jx-h3">{tonight.line || (tonight.mood ? FELT[tonight.mood] : 'Saved')}</span></span>
          <Icon name="chevron-right" size={20} className="c-3" />
        </Link>
      ) : (
        <section className="jx-tonight" aria-labelledby="jx-tonight-h">
          <span className="jx-sub">{longDay(new Date())}</span>
          <h2 id="jx-tonight-h" className="jx-h2 is-20">How was today?</h2>
          <p className="jx-prompt">Tonight&apos;s question: {promptFor(today)}</p>
          <div className="jx-quick" role="group" aria-label="Pick how today felt">
            {MOODS.map(m => (
              <Link key={m.id} href={`/journal/new?mood=${m.id}`} className="jx-quick-m"><img src={sticker(m.id)} alt="" width={46} height={55} /><span>{m.label}</span></Link>
            ))}
          </div>
        </section>
      )}

      <section className="jx-month" aria-label={monthName}>
        <div className="jx-month-head">
          <span className="jx-h3">{monthName}</span>
          <button type="button" className="jx-round is-white is-36" aria-label="Previous month" onClick={() => setMonth(m => new Date(m.getFullYear(), m.getMonth() - 1, 1))}><Icon name="chevron-right" size={18} className="flip" /></button>
          <button type="button" className="jx-round is-white is-36" aria-label="Next month" disabled={thisMonth} onClick={() => setMonth(m => new Date(m.getFullYear(), m.getMonth() + 1, 1))}><Icon name="chevron-right" size={18} /></button>
        </div>
        <div className="jx-week">{['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => <span key={i}>{d}</span>)}</div>
        <div className="jx-days">
          {cells.map((c, i) => {
            if (!c) return <span key={`e${i}`} className="jx-day is-empty" />;
            const k = iso(c); const e = journal[k];
            const future = k > today;
            const label = `${longDay(c)}${e?.mood ? `, ${e.mood}` : ''}`;
            const inner = <><span className={`jx-disc${e ? ' is-on' : ''}${k === today && !e ? ' is-today' : ''}`} style={e?.mood ? { background: TINT[e.mood] } : undefined}>
              {e?.mood ? <img src={sticker(e.mood)} alt="" width={28} height={34} /> : k === today ? <Icon name="plus-18" size={16} /> : null}
            </span><span className={`jx-dn${k === today ? ' is-today' : ''}`}>{c.getDate()}</span></>;
            if (future) return <span key={k} className="jx-day is-future" aria-hidden>{inner}</span>;
            return <Link key={k} href={e ? `/journal?day=${k}` : `/journal/new?day=${k}`} className="jx-day" aria-label={label}>{inner}</Link>;
          })}
        </div>
        {loggedInMonth > 0 && (
          <div className="jx-mix" aria-label="Moods this month">
            {MOODS.map(m => { const n = cells.filter(c => c && journal[iso(c)]?.mood === m.id).length; return n ? <span key={m.id} style={{ flex: n, background: TINT[m.id] }} title={`${m.label}: ${n}`} /> : null; })}
          </div>
        )}
        <p className="jx-month-foot">{loggedInMonth ? `${loggedInMonth} ${loggedInMonth === 1 ? 'night' : 'nights'} written this month` : 'Nothing written this month yet'}</p>
      </section>

      {days.length > 0 && <>
        <h2 className="jx-h2">Recent</h2>
        <div className="jx-list">
          {days.slice(0, 20).map(k => {
            const e = journal[k];
            return (
              <Link key={k} href={`/journal?day=${k}`} className="jx-entry">
                <span className="jx-entry-face" style={{ background: e.mood ? TINT[e.mood] : 'var(--surface)' }}>{e.mood && <img src={sticker(e.mood)} alt="" width={40} height={48} />}</span>
                <span className="jx-entry-text">
                  <span className="jx-h3 is-15">{longDay(fromIso(k))}</span>
                  {e.line ? <span className="jx-entry-line">{e.line}</span> : <span className="jx-entry-line">{e.mood ? FELT[e.mood] : 'No words that night'}</span>}
                  {e.tags.length > 0 && <span className="jx-entry-tags">{e.tags.slice(0, 3).map(t => <span key={t} className="jx-chip">{t}</span>)}</span>}
                </span>
                {e.photo && <img className="jx-entry-photo" src={e.photo} alt="" />}
              </Link>
            );
          })}
        </div>
      </>}

      <Sheet open={lockMenu} onClose={() => setLockMenu(false)} title="Journal lock" sub={lock.on ? 'Your journal asks for Face ID or your passcode.' : 'Lock it with a passcode, and Face ID where your phone has it.'}>
        <div className="g-steps">
          {lock.on
            ? <button type="button" className="g-step t-body" onClick={() => { setLock({ on: false }); setLockMenu(false); }}>Turn the lock off</button>
            : <button type="button" className="g-step t-body" onClick={() => { setLockMenu(false); setLocking(true); }}>Lock journal</button>}
        </div>
      </Sheet>
      <LockSetup open={locking} onClose={() => setLocking(false)} />
    </main>
  );
}

function EntryView({ day }: { day: string }) {
  const router = useRouter();
  const [journal, setJournal] = useJournal();
  const [menu, setMenu] = useState(false);
  const [copied, setCopied] = useState(false);
  const d = fromIso(day);
  const e = journal[day];
  const keys = Object.keys(journal).sort();
  const i = keys.indexOf(day);
  const prev = i > 0 ? keys[i - 1] : null;
  const next = i >= 0 && i < keys.length - 1 ? keys[i + 1] : null;
  const n = nightsInRow(journal);
  const go = (k: string) => { stampNav('none'); router.replace(`/journal?day=${k}`); };

  async function share() {
    if (!e) return;
    const text = [longDay(d), e.mood ? FELT[e.mood] : null, e.line].filter(Boolean).join(' · ');
    try {
      if (navigator.share) await navigator.share({ title: 'Mylo', text });
      else { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1800); }
    } catch { /* closed */ }
  }

  return (
    <main className="screen on-desk jx-entryview g-journal g-no-tabs">
      <header className="jx-head">
        <button type="button" className="jx-round" aria-label="Back to journal" onClick={() => { stampNav('pop'); router.push('/journal'); }}><Icon name="chevron-right" size={20} className="flip" /></button>
        <span className="jx-h3 is-15">{longDay(d)}</span>
        <button type="button" className="jx-round" aria-label="More" disabled={!e} onClick={() => setMenu(true)}><Icon name="goals/more" size={19} /></button>
      </header>
      {e ? <>
        <section className="jx-hero">
          {e.mood && <img src={sticker(e.mood)} alt="" width={132} height={158} />}
          <h1 className="jx-h1">{e.mood ? FELT[e.mood] : 'Your night'}</h1>
          <p className="jx-sub">{timeOf(e.at)}{day === todayIso() && n > 1 ? ` · ${n} nights in a row` : ''}</p>
        </section>
        {(e.line || e.tags.length > 0) && (
          <section className="jx-card">
            {e.line && <p className="jx-text">{e.line}</p>}
            {e.tags.length > 0 && <div className="jx-tags is-static">{e.tags.map(t => <span key={t} className="jx-tag">{t}</span>)}</div>}
          </section>
        )}
        {e.photo && <img className="jx-photo" src={e.photo} alt="Photo from the day" />}
        <p className="jx-private"><Icon name="system/lock" size={14} />Only you can see your journal</p>
        <div className="jx-btns">
          <Link href={`/journal/new?day=${day}`} className="jx-btn"><Icon name="goals/pencil" size={18} />Edit</Link>
          <button type="button" className="jx-btn is-dark" onClick={share}><Icon name="social/share" size={18} />{copied ? 'Copied' : 'Share'}</button>
        </div>
        {(prev || next) && (
          <nav className="jx-pager" aria-label="Other nights">
            <button type="button" className="jx-pager-b" disabled={!prev} onClick={() => prev && go(prev)}><Icon name="chevron-right" size={18} className="flip" />{prev ? longDay(fromIso(prev)).split(' ').slice(0, 2).join(' ') : ''}</button>
            <button type="button" className="jx-pager-b" disabled={!next} onClick={() => next && go(next)}>{next ? longDay(fromIso(next)).split(' ').slice(0, 2).join(' ') : ''}<Icon name="chevron-right" size={18} /></button>
          </nav>
        )}
      </> : (
        <section className="jx-hero">
          <img src={sticker('okay')} alt="" width={110} height={132} />
          <h1 className="jx-h1">Nothing written</h1>
          <Link href={`/journal/new?day=${day}`} className="jx-btn is-dark">Write about {weekdayName(d)}</Link>
        </section>
      )}
      <Sheet open={menu} onClose={() => setMenu(false)} title="This entry">
        <div className="g-steps">
          <button type="button" className="g-step t-body" style={{ color: 'var(--red)' }} onClick={() => { setJournal(j => { const x = { ...j }; delete x[day]; return x; }); setMenu(false); router.replace('/journal'); }}>Delete entry</button>
        </div>
      </Sheet>
    </main>
  );
}

/* ── J4 · Journal locked ────────────────────────────────────────────────── */
const UNLOCKED = 'mylo.goals.unlocked';
const hash = async (s: string) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`mylo:${s}`)))).map(b => b.toString(16).padStart(2, '0')).join('');
const b64 = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b)));
const unb64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const rand = () => crypto.getRandomValues(new Uint8Array(32));

function Gate({ children }: { children: React.ReactNode }) {
  const [lock] = useLock();
  const [open, setOpen] = useState(() => { try { return sessionStorage.getItem(UNLOCKED) === '1'; } catch { return false; } });
  const [pin, setPin] = useState(false);
  const [code, setCode] = useState('');
  const [wrong, setWrong] = useState(false);
  if (!lock.on || open) return <>{children}</>;
  const unlock = () => { try { sessionStorage.setItem(UNLOCKED, '1'); } catch { /* fine */ } setOpen(true); };

  async function faceId() {
    if (!lock.cred || !window.PublicKeyCredential) { setPin(true); return; }
    try {
      await navigator.credentials.get({ publicKey: { challenge: rand(), allowCredentials: [{ type: 'public-key', id: unb64(lock.cred) }], userVerification: 'required', timeout: 60000 } });
      unlock();
    } catch { setPin(true); }
  }
  async function tryPin(v: string) {
    setCode(v); setWrong(false);
    if (v.length === 4) { if (lock.pin && (await hash(v)) === lock.pin) unlock(); else { setWrong(true); setCode(''); } }
  }

  return (
    <main className="screen on-desk g-locked g-no-tabs">
      <ScreenHeader fallback="/today" />
      <div className="g-lock-mid">
        <span className="g-lock-disc"><img src="/figma/goals/lock.svg" alt="" width={40} height={40} /></span>
        <h1 className="g-h24">Your journal is locked</h1>
        <p className="t-body c-2">Use Face ID to open it.</p>
        {pin && (
          <label className="g-pin">
            <span className="sr-only">Passcode</span>
            <input className="g-input g-pin-input" inputMode="numeric" autoComplete="off" type="password" maxLength={4} autoFocus value={code} onChange={e => tryPin(e.target.value.replace(/\D/g, ''))} />
            {wrong && <span className="t-body-s" style={{ color: 'var(--red)' }}>Try again</span>}
          </label>
        )}
      </div>
      <div className="g-lock-btns">
        <button type="button" className="btn-primary g-full" onClick={faceId}><Icon name="goals/eye" size={20} />Unlock with Face ID</button>
        <button type="button" className="g-pill-2 is-solid" onClick={() => setPin(true)}>Use passcode</button>
      </div>
    </main>
  );
}

/* Locking asks for a four-digit passcode, then offers the device's own
   Face ID or fingerprint when it has one. */
function LockSetup({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [, setLock] = useLock();
  const [code, setCode] = useState('');
  async function save() {
    if (code.length !== 4) return;
    let cred: string | undefined;
    try {
      if (window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()) {
        const c = await navigator.credentials.create({ publicKey: {
          challenge: rand(), rp: { name: 'Mylo' }, user: { id: rand(), name: 'journal', displayName: 'Journal' },
          pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
          authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' }, timeout: 60000
        } }) as PublicKeyCredential | null;
        if (c) cred = b64(c.rawId);
      }
    } catch { /* passcode only */ }
    setLock({ on: true, pin: await hash(code), cred });
    try { sessionStorage.setItem(UNLOCKED, '1'); } catch { /* fine */ }
    setCode(''); onClose();
  }
  return (
    <Sheet open={open} onClose={onClose} title="Lock journal" sub="Use passcode">
      <input className="g-input g-pin-input" inputMode="numeric" type="password" maxLength={4} autoComplete="new-password" aria-label="Passcode"
             value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} />
      <button type="button" className="btn-primary" onClick={save} disabled={code.length !== 4}>Lock journal</button>
    </Sheet>
  );
}
