'use client';

import '@/styles/soon3.css';
import '@/styles/trail.css';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import Icon from '@/components/ui/Icon';
import Sheet from '@/components/ui/Sheet';
import { askMylo } from '@/lib/ai';
import { addDays, fromIso, iso, todayIso } from '@/lib/core/dates';
import { useHydrated } from '@/lib/core/local';
import { tap } from '@/lib/core/spring';
import { merge, rhythm, useMeta } from '@/lib/goals';
import { useStore } from '@/lib/goals/store';
import { uid, useMilestones, type Milestone } from '@/lib/apps';
import ShareSheet from './mini/ShareSheet';

/* Milestones (approved design, 29 Dec): a goal is a trail, its milestones are
   the stops. Your trails, the trail in 3D, one stop, making a trail (Mylo can
   split it), checking the stops, and the moment you reach one.
   ?goal=<id> opens on that goal's trail. */
const day = (d: string) => fromIso(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
const daysTo = (d: string) => Math.round((fromIso(d).getTime() - fromIso(todayIso()).getTime()) / 864e5);
const bySteps = (l: Milestone[]) => [...l].sort((a, b) => Number(b.done) - Number(a.done) || (a.done ? (a.doneAt ?? '').localeCompare(b.doneAt ?? '') : (a.date ?? '9999').localeCompare(b.date ?? '9999')));
const leftLine = (d: string) => { const n = daysTo(d); return n > 1 ? `${n} days left` : n === 1 ? 'Tomorrow' : n === 0 ? 'Today' : `${-n} ${n === -1 ? 'day' : 'days'} late`; };
type View = { at: 'list' } | { at: 'trail'; goal: string } | { at: 'stop'; goal: string; stop: string } | { at: 'new'; goal?: string } | { at: 'reached'; goal: string; stop: string };
const Back = ({ onClick, label = 'Back' }: { onClick: () => void; label?: string }) => <button type="button" className="tr-round" aria-label={label} onClick={onClick}><Icon name="chevron-right" size={20} className="flip" /></button>;

export default function Milestones() {
  const ready = useHydrated(), router = useRouter(), params = useSearchParams(), { items, toggle } = useStore(), { all: meta } = useMeta(), [all, setAll] = useMilestones();
  const trails = useMemo(() => items.filter(i => i.kind === 'goal' && !meta[i.id]?.hidden).map(i => ({ goal: merge(i, meta[i.id]), stops: bySteps(all.filter(m => m.goalId === i.id)) })).filter(t => t.stops.length), [items, meta, all]);
  const open = trails.filter(t => !t.goal.done), finished = trails.filter(t => t.goal.done), asked = params.get('goal');
  const [stack, setStack] = useState<View[] | null>(null), [edit, setEdit] = useState<Milestone | 'new' | null>(null), [past, setPast] = useState(false);
  if (!ready) return <main className="screen on-desk" aria-busy="true" />;
  const first: View = asked && trails.some(t => t.goal.id === asked) ? { at: 'trail', goal: asked } : asked && items.some(i => i.id === asked) ? { at: 'new', goal: asked } : open.length === 1 ? { at: 'trail', goal: open[0].goal.id } : { at: 'list' };
  const list = stack ?? [first], v = list[list.length - 1], go = (n: View) => { setStack([...list, n]); window.scrollTo({ top: 0 }); }, only = (n: View[]) => { setStack(n); window.scrollTo({ top: 0 }); };
  const back = () => { if (list.length > 1) only(list.slice(0, -1)); else router.push('/apps'); };
  const t = 'goal' in v && v.goal ? trails.find(x => x.goal.id === v.goal) : undefined;
  const reach = (m: Milestone) => { tap(16); setAll(a => a.map(x => (x.id === m.id ? { ...x, done: true, doneAt: todayIso() } : x))); go({ at: 'reached', goal: m.goalId, stop: m.id }); };
  const sheet = t && <StopSheet key={edit === 'new' ? 'new' : edit?.id ?? 'none'} edit={edit} onClose={() => setEdit(null)} onSave={m => setAll(a => (a.some(x => x.id === m.id) ? a.map(x => (x.id === m.id ? m : x)) : [...a, m]))} onDelete={id => { setAll(a => a.filter(x => x.id !== id)); if (v.at === 'stop') back(); }} goalId={t.goal.id} />;

  if (v.at === 'new') return <Make goalId={v.goal} onBack={back} onMade={id => only([{ at: 'list' }, { at: 'trail', goal: id }])} />;
  if (v.at === 'stop' && t) { const m = t.stops.find(x => x.id === v.stop); if (m) return <><Stop m={m} n={t.stops.indexOf(m) + 1} of={t.stops.length} shared={!!t.goal.room} goalId={t.goal.id} isNext={m.id === t.stops.find(x => !x.done)?.id} onBack={back} onReach={() => reach(m)} onEdit={() => setEdit(m)} onUndo={() => setAll(a => a.map(x => (x.id === m.id ? { ...x, done: false, doneAt: undefined } : x)))} />{sheet}</>; }
  if (v.at === 'reached' && t) { const m = t.stops.find(x => x.id === v.stop); if (m) return <Reached m={m} stops={t.stops} title={t.goal.title} onNext={() => { if (t.stops.every(x => x.done) && !t.goal.done) toggle(t.goal.id); only([{ at: 'list' }, { at: 'trail', goal: t.goal.id }]); }} />; }
  if (v.at === 'trail' && t) {
    const next = t.stops.find(x => !x.done), n = next ? t.stops.indexOf(next) + 1 : t.stops.length, done = t.stops.filter(x => x.done).length;
    return (
      <main className="screen on-desk tr is-trail">
        <TrailView stops={t.stops} top={t.goal.date && daysTo(t.goal.date) >= 0 ? `The top, ${day(t.goal.date)}` : 'The top'} onTap={id => go({ at: 'stop', goal: t.goal.id, stop: id })} />
        <header className="tr-over"><Back onClick={back} /><button type="button" className="tr-which" onClick={() => only([{ at: 'list' }])}><span>{t.goal.title}</span><Icon name="chevron-right" size={16} className="tr-down" /></button><button type="button" className="tr-round" aria-label="Add a stop" onClick={() => setEdit('new')}><Icon name="plus-20" size={20} /></button></header>
        <section className="tr-card">
          {next ? <><p className="tr-n">Stop {n} of {t.stops.length}</p><h1>{next.title}</h1><p className="tr-sub">{next.date ? `By ${day(next.date)}, ${leftLine(next.date).toLowerCase()}` : 'No date set'}</p>
            <div className="tr-bar" role="img" aria-label={`${done} of ${t.stops.length} stops reached`}><i style={{ width: `${(done / t.stops.length) * 100}%` }} /></div>
            {next.reward && <p className="tr-gift"><Icon name="apps/i-gift-16" size={18} />Your reward: {next.reward}</p>}
            <button type="button" className="tr-btn" onClick={() => reach(next)}>I reached it</button><button type="button" className="tr-btn is-soft" onClick={() => go({ at: 'stop', goal: t.goal.id, stop: next.id })}>See this stop</button></>
            : <><p className="tr-n">All {t.stops.length} stops</p><h1>You reached the top</h1><p className="tr-sub">{t.goal.title}. Tap any stone to look back at it.</p>{!t.goal.done && <button type="button" className="tr-btn" onClick={() => { tap(14); toggle(t.goal.id); }}>Finish this trail</button>}<button type="button" className="tr-btn is-soft" onClick={() => go({ at: 'new' })}>Start another trail</button></>}
        </section>
        {sheet}
      </main>
    );
  }

  return (
    <main className="screen on-desk tr">
      <header className="tr-head"><Back onClick={() => router.push('/apps')} label="Back to apps" /><h1>Milestones</h1>{trails.length > 0 && <button type="button" className="tr-round" aria-label="New trail" onClick={() => go({ at: 'new' })}><Icon name="plus-20" size={20} /></button>}</header>
      {open.map(x => <TrailCard key={x.goal.id} title={x.goal.title} date={x.goal.date} stops={x.stops} onOpen={() => go({ at: 'trail', goal: x.goal.id })} />)}
      {!trails.length && <section className="tr-none"><img src="/store/art-milestones.webp" alt="" /><h2>Turn a big goal into a trail</h2><p>Say what is at the top. Mylo helps you split it into stops, and you walk it one at a time.</p><button type="button" className="tr-btn" onClick={() => go({ at: 'new' })}>Make my first trail</button></section>}
      {finished.length > 0 && <><button type="button" className="tr-won" aria-expanded={past} onClick={() => setPast(p => !p)}><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M6 9H4.500a2.500 2.500 0 0 1 0-5H6M18 9h1.500a2.500 2.500 0 0 0 0-5H18M4 22h16M10 14.700V17c0 .6-.5 1-1 1.200C7.900 18.800 7 20.200 7 22M14 14.700V17c0 .6.5 1 1 1.200 1.100.6 2 2 2 3.800M18 2H6v7a6 6 0 0 0 12 0z" /></svg><span><b>{finished.length} {finished.length === 1 ? 'trail' : 'trails'} finished</b><small>Look back at {finished.length === 1 ? 'it' : 'them'}</small></span></button>
        {past && finished.map(x => <TrailCard key={x.goal.id} title={x.goal.title} date={x.goal.date} stops={x.stops} onOpen={() => go({ at: 'trail', goal: x.goal.id })} />)}</>}
    </main>
  );
}

function TrailCard({ title, date, stops, onOpen }: { title: string; date: string; stops: Milestone[]; onOpen: () => void }) {
  const at = stops.findIndex(m => !m.done), here = at < 0 ? stops.length - 1 : at, x = (i: number) => (stops.length < 2 ? 0 : (i / (stops.length - 1)) * 100);
  return <button type="button" className="tr-row" onClick={onOpen}><span className="tr-row-t"><b>{title}</b><em>{day(date)}</em></span><small>{at < 0 ? 'At the top' : `Stop ${at + 1} of ${stops.length}`}</small><span className="tr-dots" aria-hidden><i style={{ width: `${x(here)}%` }} />{stops.map((m, i) => <span key={m.id} className={m.done ? 'is-done' : ''} style={{ left: `${x(i)}%` }} />)}<img src="/figma/apps/mylo-blue.svg" alt="" style={{ left: `${x(here)}%` }} /></span></button>;
}

function TrailView({ stops, top, onTap, close }: { stops: Milestone[]; top?: string; onTap?: (id: string) => void; close?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null), you = useRef<HTMLSpanElement>(null), end = useRef<HTMLSpanElement>(null), cb = useRef(onTap), [ok, setOk] = useState<'wait' | 'ok' | 'none'>('wait');
  const next = stops.find(m => !m.done), last = [...stops].reverse().find(m => m.done);
  const key = stops.map(m => `${m.id}:${close ? (m.id === last?.id ? 'next' : m.done ? 'done' : 'later') : m.done ? 'done' : m === next ? 'next' : 'later'}`).join('|');
  useEffect(() => { cb.current = onTap; });
  useEffect(() => {
    let off = false, e: { destroy: () => void; jump: () => void } | null = null;
    import('./trail/trail3d').then(({ Trail3D }) => {
      if (off || !canvas.current) return;
      try {
        const mine = new Trail3D(canvas.current, key.split('|').map(x => { const i = x.lastIndexOf(':'); return { id: x.slice(0, i), state: x.slice(i + 1) as 'done' | 'next' | 'later' }; }), !!close, {
          tap: id => cb.current?.(id), ready: () => { setOk('ok'); if (close) mine.jump(); },
          frame: (a, b) => { if (you.current) { you.current.style.translate = `${Math.min(a.x, (canvas.current?.clientWidth ?? 390) - 120)}px ${a.y}px`; } if (end.current) { end.current.style.translate = `${Math.min(b.x, (canvas.current?.clientWidth ?? 390) - (end.current.offsetWidth + 12))}px ${b.y}px`; end.current.style.opacity = b.show && b.y > 74 ? '1' : '0'; } }
        }); e = mine;
      } catch { setOk('none'); }
    }).catch(() => setOk('none'));
    return () => { off = true; e?.destroy(); };
  }, [key, close]);
  return <div className={`tr-3d is-${ok}${close ? ' is-close' : ''}`}><canvas ref={canvas} aria-hidden />{!close && <><span ref={you} className="tr-you">{next ? 'You are here' : 'You made it'}</span><span ref={end} className="tr-top">{top}</span><ul className="sr-only">{stops.map(m => <li key={m.id}><button type="button" onClick={() => onTap?.(m.id)}>{m.title}{m.done ? ', reached' : ''}</button></li>)}</ul></>}</div>;
}

/* One stop: what gets you there (your own routines and tasks), and who sees it. */
function Stop({ m, n, of, shared, goalId, isNext, onBack, onReach, onEdit, onUndo }: { m: Milestone; n: number; of: number; shared: boolean; goalId: string; isNext: boolean; onBack: () => void; onReach: () => void; onEdit: () => void; onUndo: () => void }) {
  const { items } = useStore(), { all, patch } = useMeta(), [pick, setPick] = useState(false), today = todayIso();
  const mine = items.filter(i => (i.kind === 'system' || i.kind === 'task' || i.kind === 'todo') && !all[i.id]?.hidden).map(i => merge(i, all[i.id])), helps = mine.filter(g => g.parent === goalId);
  const times = (g: (typeof mine)[number]) => (g.kind === 'system' ? g.log.length : g.done ? 1 : 0), did = (g: (typeof mine)[number]) => (g.kind === 'system' ? g.log.includes(today) : g.done);
  return (
    <main className="screen on-desk tr">
      <header className="tr-head is-mid"><Back onClick={onBack} /><h2>Stop {n} of {of}</h2><span /></header>
      <h1 className="tr-h1">{m.title}</h1>
      <div className="tr-pills">{m.done ? <span className="is-done"><Icon name="check-14" size={14} />Reached {day(m.doneAt ?? today)}</span> : m.date ? <><span>By {day(m.date)}</span><span className="is-gold">{leftLine(m.date)}</span></> : <span>No date set</span>}{m.reward && <span><Icon name="apps/i-gift-16" size={15} />{m.reward}</span>}</div>
      <h2 className="tr-h2">What gets you there</h2>
      <div className="tr-helps">{helps.map(g => <Link key={g.id} href={`/goals/${g.id}`}><i className={did(g) ? 'is-on' : ''}>{did(g) && <Icon name="check-14" size={15} />}</i><span><b>{g.title}</b><small>{g.kind === 'system' ? rhythm(g) : day(g.date)}</small></span><em>{times(g) === 0 ? 'Not yet' : g.kind !== 'system' ? 'Done' : `Done ${times(g)} ${times(g) === 1 ? 'time' : 'times'}`}</em></Link>)}<button type="button" className="tr-add" onClick={() => setPick(true)}>Add something</button></div>
      {shared && !m.done && <section className="tr-watch"><b>Your room sees this goal</b><p>Tell them the moment you reach this stop.</p></section>}
      <div className="tr-foot">{m.done ? <button type="button" className="tr-btn is-soft" onClick={onUndo}>I have not reached it yet</button> : <button type="button" className={`tr-btn${isNext ? '' : ' is-soft'}`} onClick={onReach}>I reached it</button>}<button type="button" className="tr-btn is-soft" onClick={onEdit}>Change this stop</button></div>
      <Sheet open={pick} onClose={() => setPick(false)} title="What gets you there" sub="Pick from your own routines and tasks"><div className="tr-choose">{mine.filter(g => g.kind === 'system' || !g.done).slice(0, 30).map(g => { const on = g.parent === goalId; return <button key={g.id} type="button" aria-pressed={on} onClick={() => patch(g.id, { parent: on ? undefined : goalId })}><span><b>{g.title}</b><small>{g.kind === 'system' ? rhythm(g) : day(g.date)}</small></span><i className={on ? 'is-on' : ''}>{on && <Icon name="check-14" size={15} />}</i></button>; })}{!mine.length && <p className="tr-sub">You have no routines yet. Make one and it can count towards this stop.</p>}</div><Link href="/goals/new" className="tr-btn is-soft">Make a new one</Link></Sheet>
    </main>
  );
}

function Reached({ m, stops, title, onNext }: { m: Milestone; stops: Milestone[]; title: string; onNext: () => void }) {
  const left = stops.filter(x => !x.done).length, n = stops.indexOf(m) + 1, [share, setShare] = useState(false);
  return (
    <main className="screen on-desk tr is-party no-tabs">
      <div className="tr-bits" aria-hidden>{Array.from({ length: 16 }, (_, i) => <i key={i} style={{ left: `${(i * 61) % 97}%`, background: ['#F5A524', '#7C5CFF', '#FF8FB4', '#1F9F6B', '#3E7BFA'][i % 5], animationDelay: `${(i % 7) * 0.12}s`, rotate: `${i * 47}deg` }} />)}</div>
      <TrailView stops={stops} close />
      <h1 className="tr-h1">{left ? `Stop ${n}, reached` : 'You reached the top'}</h1>
      <p className="tr-sub">{m.title}. {left ? `${left} ${left === 1 ? 'stop' : 'stops'} left to the top.` : `${title} is done.`}</p>
      {m.reward && <section className="tr-prize"><Icon name="apps/i-gift-16" size={22} /><span><b>{m.reward}</b><small>The reward you set for this stop</small></span></section>}
      <div className="tr-foot"><button type="button" className="tr-btn" onClick={() => setShare(true)}>Tell my room</button><button type="button" className="tr-btn is-white" onClick={onNext}>{left ? 'Next stop' : 'Finish this trail'}</button></div>
      <ShareSheet open={share} onClose={() => setShare(false)} title="Tell my room" sub="Only this message is sent." text={left ? `I reached a stop on my way to ${title}: ${m.title}. ${left} to go.` : `I did it. ${title}, every stop of it.`} />
    </main>
  );
}

/* Making a trail. Mylo suggests the stops from your own words; nothing is kept
   until you start it, and you can write them all yourself. */
const WHEN: [string, number][] = [['3 months', 91], ['6 months', 182], ['1 year', 365]];
function Make({ goalId, onBack, onMade }: { goalId?: string; onBack: () => void; onMade: (goal: string) => void }) {
  const { items, add, update } = useStore(), { all: meta, patch } = useMeta(), [all, setAll] = useMilestones();
  const goals = items.filter(i => i.kind === 'goal' && !i.done && !meta[i.id]?.hidden && !all.some(m => m.goalId === i.id)), had = goals.find(g => g.id === goalId);
  const [from, setFrom] = useState(had?.id ?? ''), [title, setTitle] = useState(had?.title ?? ''), [when, setWhen] = useState(182), [date, setDate] = useState(''), [n, setN] = useState(5);
  const [stops, setStops] = useState<Milestone[] | null>(null), [busy, setBusy] = useState(false), [msg, setMsg] = useState(''), [edit, setEdit] = useState<Milestone | null>(null), alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const end = date || iso(addDays(new Date(), when)), name = title.trim();
  const make = (titles: string[]): Milestone[] => { const span = Math.max(titles.length, daysTo(end)); return titles.map((t, i) => ({ id: uid(), goalId: '', title: t, date: i === titles.length - 1 ? end : iso(addDays(new Date(), Math.round((span * (i + 1)) / titles.length))), done: false })); };
  const suggest = async () => {
    setBusy(true); setMsg('');
    try {
      const r = await askMylo({ text: `Split this into exactly ${n} milestones in order, each one something I can see I have reached, short and in plain words. The last one is reaching it. Put them as the steps of one goal to add. The goal: ${name}. By ${end}.` });
      const add = r.acts.find(a => a.do === 'add') as { steps?: string[] } | undefined, got = (add?.steps?.length ? add.steps : r.goals.length > 1 ? r.goals.map(g => g.title) : []).map(s => s.trim()).filter(Boolean).slice(0, n);
      if (!alive.current) return; if (got.length < 2) throw new Error('none'); setStops(make(got));
    } catch { if (alive.current) setMsg('Mylo could not split this one right now. Try again, or write the stops yourself.'); } finally { if (alive.current) setBusy(false); }
  };
  const start = () => { if (!stops) return; const good = stops.filter(s => s.title.trim()); if (!good.length) return; let id = from; if (id) { update(id, { title: name, date: end }); patch(id, { title: name, date: end }); } else id = add({ kind: 'goal', title: name, date: end }); setAll(a => [...a, ...good.map(s => ({ ...s, goalId: id }))]); tap(14); onMade(id); };

  if (stops) { const ready = stops.filter(s => s.title.trim()).length >= 2; return (
    <main className="screen on-desk tr no-tabs">
      <header className="tr-head is-mid"><Back onClick={() => setStops(null)} /><h2>Your stops</h2><span /></header>
      <div><h1 className="tr-h2 is-big">{name}</h1><p className="tr-sub">By {day(end)}. Tap a stop to change it</p></div>
      <ol className="tr-stops">{stops.map((s, i) => <li key={s.id} className={i === 0 ? 'is-first' : i === stops.length - 1 ? 'is-last' : ''}><i>{i === stops.length - 1 ? <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7" /></svg> : i + 1}</i><button type="button" onClick={() => setEdit(s)}><span><b className={s.title ? '' : 'is-empty'}>{s.title || 'Write this stop'}</b><small>{s.date ? day(s.date) : 'No date'}</small></span><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 20h9M16.500 3.500a2.100 2.100 0 0 1 3 3L7 19l-4 1 1-4z" /></svg></button></li>)}</ol>
      {msg && <p className="tr-msg" role="status">{msg}</p>}
      <div className="tr-foot"><button type="button" className="tr-btn" disabled={!ready} onClick={start}>Start the trail</button><button type="button" className="tr-btn is-soft" disabled={busy} onClick={() => void suggest()}>{busy ? 'Mylo is thinking' : 'Suggest again'}</button></div>
      <StopSheet key={edit?.id ?? 'none'} edit={edit} goalId="" onClose={() => setEdit(null)} onSave={m => setStops(l => (l ?? []).map(x => (x.id === m.id ? m : x)).sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999')))} onDelete={stops.length > 2 ? id => setStops(l => (l ?? []).filter(x => x.id !== id)) : undefined} />
    </main>
  ); }

  return (
    <main className="screen on-desk tr no-tabs">
      <header className="tr-head is-mid"><Back onClick={onBack} /><h2>New trail</h2><span /></header>
      <label className="tr-q"><span className="tr-h1">What is at the top?</span><input value={title} onChange={e => { setTitle(e.target.value); setFrom(''); }} placeholder="Write my first book" maxLength={70} /></label>
      {goals.length > 0 && <div className="tr-chips" role="group" aria-label="Or use a goal you have">{goals.slice(0, 8).map(g => <button key={g.id} type="button" aria-pressed={from === g.id} onClick={() => { setFrom(g.id); setTitle(meta[g.id]?.title ?? g.title); }}>{meta[g.id]?.title ?? g.title}</button>)}</div>}
      <section className="tr-set"><h2>By when</h2><div className="tr-chips" role="radiogroup" aria-label="By when">{WHEN.map(([l, d]) => <button key={d} type="button" role="radio" aria-checked={!date && when === d} onClick={() => { setWhen(d); setDate(''); }}>{l}</button>)}<label className={date ? 'is-on' : ''}>{date ? day(date) : 'Pick a day'}<input type="date" min={iso(addDays(new Date(), 7))} value={date} onChange={e => setDate(e.target.value)} aria-label="Pick a day" /></label></div></section>
      <section className="tr-set"><h2>How many stops</h2><div className="sv-seg" role="radiogroup" aria-label="How many stops">{[4, 5, 6, 7].map(k => <button key={k} type="button" role="radio" aria-checked={n === k} className={n === k ? 'is-on' : ''} onClick={() => setN(k)}>{k}</button>)}</div></section>
      <section className="tr-help"><img src="/figma/apps/mylo-ai.svg" alt="" width={84} height={100} /><span><b>Mylo can split it</b><p>It suggests the stops. You change any of them before you start.</p></span></section>
      {msg && <p className="tr-msg" role="status">{msg}</p>}
      <div className="tr-foot"><button type="button" className="tr-btn" disabled={!name || busy} onClick={() => void suggest()}>{busy ? 'Mylo is thinking' : 'Suggest my stops'}</button><button type="button" className="tr-btn is-soft" disabled={!name || busy} onClick={() => setStops(make([...Array.from({ length: n - 1 }, () => ''), name]))}>I will write them</button></div>
    </main>
  );
}

function StopSheet({ edit, goalId, onClose, onSave, onDelete }: { edit: Milestone | 'new' | null; goalId: string; onClose: () => void; onSave: (m: Milestone) => void; onDelete?: (id: string) => void }) {
  const base = edit && edit !== 'new' ? edit : null, [title, setTitle] = useState(base?.title ?? ''), [date, setDate] = useState(base?.date ?? ''), [reward, setReward] = useState(base?.reward ?? '');
  const save = () => { if (!title.trim()) return; onSave({ ...(base ?? { id: uid(), goalId, done: false }), title: title.trim(), date: date || undefined, reward: reward.trim() || undefined }); onClose(); };
  return (
    <Sheet open={!!edit} onClose={onClose} title={base ? 'Change this stop' : 'Add a stop'} sub="Something you can see you have reached">
      <form className="tr-form" onSubmit={e => { e.preventDefault(); save(); }}>
        <label><span>What happens</span><input value={title} onChange={e => setTitle(e.target.value)} placeholder="Run 5 km without stopping" maxLength={60} autoFocus={!base?.title} /></label>
        <label><span>By when</span><input type="date" value={date} onChange={e => setDate(e.target.value)} /></label>
        <label><span>Your reward, if you want one</span><input value={reward} onChange={e => setReward(e.target.value)} placeholder="New running shoes" maxLength={40} /></label>
        <button type="submit" className="tr-btn" disabled={!title.trim()}>{base ? 'Save' : 'Add it'}</button>
        {base && onDelete && <button type="button" className="tr-btn is-soft is-red" onClick={() => { onDelete(base.id); onClose(); }}>Delete this stop</button>}
      </form>
    </Sheet>
  );
}
