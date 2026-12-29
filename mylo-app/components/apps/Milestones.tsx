'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import Icon from '@/components/ui/Icon';
import Sheet from '@/components/ui/Sheet';
import { useHydrated } from '@/lib/core/local';
import { useStore } from '@/lib/goals/store';
import { fromIso, todayIso } from '@/lib/core/dates';
import { uid, useMilestones, type Milestone } from '@/lib/apps';

/* M1 · Milestones (Figma "M1 · Milestones", Dec 2026). The big moments on the
   way to one goal (the chips are your goals): a ring for how far you are, then
   a line of milestones. Done ones are ticked green with what they earned; the
   next one is raised, with Mylo and a Mark done button; later ones wait.
   ?goal=<id> opens on that goal. */
const short = (d: string) => fromIso(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
const daysTo = (d: string) => Math.round((fromIso(d).getTime() - fromIso(todayIso()).getTime()) / 864e5);

function Ring({ done, total }: { done: number; total: number }) {
  const r = 36, c = 2 * Math.PI * r;
  const p = total ? done / total : 0;
  return (
    <span className="mx-ring" role="img" aria-label={`${done} of ${total} milestones done`}>
      <svg viewBox="0 0 84 84" width="84" height="84" aria-hidden>
        <circle cx="42" cy="42" r={r} fill="none" stroke="var(--surface-2)" strokeWidth="8" />
        <circle cx="42" cy="42" r={r} fill="none" stroke="var(--progress)" strokeWidth="8" strokeLinecap="round"
                strokeDasharray={`${c * p} ${c}`} transform="rotate(-90 42 42)" style={{ transition: 'stroke-dasharray .6s cubic-bezier(.22,1,.36,1)' }} />
      </svg>
      <span className="mx-ring-n">{done}/{total}</span>
    </span>
  );
}

export default function Milestones() {
  const ready = useHydrated();
  const router = useRouter();
  const params = useSearchParams();
  const { items } = useStore();
  const [all, setAll] = useMilestones();
  const goals = items.filter(i => i.kind === 'goal' && !i.done);
  const [chosen, setChosen] = useState<string | null>(params.get('goal'));
  const [edit, setEdit] = useState<Milestone | 'new' | null>(null);
  const [cheer, setCheer] = useState<string | null>(null);
  if (!ready) return <main className="screen on-desk" aria-busy="true" />;

  const goal = goals.find(g => g.id === chosen) ?? goals[0];
  const list = goal ? all.filter(m => m.goalId === goal.id).sort((a, b) =>
    Number(b.done) - Number(a.done) || (a.done ? (a.doneAt ?? '').localeCompare(b.doneAt ?? '') : (a.date ?? '9999').localeCompare(b.date ?? '9999'))) : [];
  const done = list.filter(m => m.done).length;
  const next = list.find(m => !m.done);
  const days = next?.date ? daysTo(next.date) : null;
  const markDone = (m: Milestone) => {
    setAll(a => a.map(x => (x.id === m.id ? { ...x, done: true, doneAt: todayIso() } : x)));
    setCheer(m.reward ? `${m.title} done. Time for ${m.reward}.` : `${m.title} done. On to the next one.`);
    setTimeout(() => setCheer(null), 3200);
  };
  const undo = (m: Milestone) => setAll(a => a.map(x => (x.id === m.id ? { ...x, done: false, doneAt: undefined } : x)));
  const nextLine = days === null ? (next ? 'No date set for the next one' : null) : days > 1 ? `Next one in ${days} days` : days === 1 ? 'Next one is tomorrow' : days === 0 ? 'Next one is today' : `Next one was due ${short(next!.date!)}`;

  return (
    <main className="screen on-desk mx">
      <header className="mx-head">
        <button type="button" className="jx-round" aria-label="Back" onClick={() => (window.history.length > 1 ? router.back() : router.push('/apps'))}><Icon name="chevron-right" size={20} className="flip" /></button>
        <h1 className="jx-h1 is-24 mx-title">Milestones</h1>
        {goal
          ? <button type="button" className="jx-round is-dark" aria-label="Add a milestone" onClick={() => setEdit('new')}><Icon name="plus-20" size={20} /></button>
          : <Link href="/goals/new" className="jx-round is-dark" aria-label="New goal"><Icon name="plus-20" size={20} /></Link>}
      </header>

      {goals.length > 1 && (
        <div className="mx-goals" role="tablist" aria-label="Goals">
          {goals.map(g => <button key={g.id} type="button" role="tab" aria-selected={goal?.id === g.id} className="mx-goal" onClick={() => setChosen(g.id)}>{g.title}</button>)}
        </div>
      )}

      {!goal ? (
        <section className="mx-empty">
          <img src="/figma/apps/mylo-ai.svg" alt="" width={110} height={132} />
          <h2 className="jx-h2 is-20">Milestones live on a goal</h2>
          <p className="jx-sub">A milestone is a moment you can see coming on the way to a goal. Each one you hit gets ticked green and can carry a treat.</p>
          <ol className="mx-demo" aria-label="For example, Run a 10K">
            {[['3K without stopping', 'done'], ['5K in under 35 min', 'done'], ['7K long run', 'next'], ['Race day 10K', 'later']].map(([t, st], i) => (
              <li key={t} className={`is-${st}`} style={{ animationDelay: `${i * 90}ms` }}>
                <span className="mx-demo-dot">{st === 'done' ? <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5" /></svg> : i + 1}</span>
                <span>{t}</span>{st === 'next' && <small>Next</small>}
              </li>
            ))}
          </ol>
          <p className="mx-demo-cap">Example: Run a 10K</p>
          <Link href="/goals/new" className="jx-btn is-dark">Make a goal</Link>
        </section>
      ) : <>
        <section className="mx-hero">
          <Ring done={done} total={list.length} />
          <span className="mx-hero-text">
            <span className="jx-h3">{goal.title}</span>
            <span className="jx-sub">{list.length ? `${done} of ${list.length} milestones done` : 'No milestones yet'}</span>
            {nextLine && <span className={`mx-next${days !== null && days < 0 ? ' is-late' : ''}`}><Icon name="goals/calendar-22" size={14} />{nextLine}</span>}
          </span>
        </section>

        {list.length === 0 ? (
          <section className="mx-empty is-small">
            <p className="jx-sub">Break {goal.title} into three to five moments you can see coming. Tap plus to add the first one.</p>
          </section>
        ) : (
          <ol className="mx-line">
            {list.map((m, i) => {
              const state = m.done ? 'done' : m === next ? 'next' : 'later';
              const due = m.date ? daysTo(m.date) : null;
              return (
                <li key={m.id} className={`mx-item is-${state}`}>
                  <span className="mx-rail" aria-hidden>
                    <span className="mx-dot">{state === 'done' ? <Icon name="check-14" size={14} /> : state === 'next' ? <i /> : null}</span>
                    {i < list.length - 1 && <span className="mx-bar" />}
                  </span>
                  <div className="mx-card">
                    <button type="button" className="mx-card-tap" aria-label={`Edit ${m.title}`} onClick={() => setEdit(m)} />
                    <span className="mx-card-top">
                      <span className={`mx-label${state === 'next' ? ' is-next' : ''}`}>Milestone {i + 1}</span>
                      <span className="mx-when">{m.done ? `Done ${short(m.doneAt ?? todayIso())}` : m.date ? (due !== null && due < 0 ? `Was due ${short(m.date)}` : `Target ${short(m.date)}`) : 'No date'}</span>
                    </span>
                    <span className="mx-card-t">{m.title}</span>
                    {m.reward && <span className={`mx-reward${m.done ? ' is-earned' : ''}`}><Icon name={m.done ? 'apps/i-sparkle' : 'apps/i-gift-16'} size={14} />{m.done ? `Earned: ${m.reward}` : `Reward: ${m.reward}`}</span>}
                    {state === 'next' && (
                      <span className="mx-actions">
                        <button type="button" className="mx-done" onClick={() => markDone(m)}><Icon name="check-14" size={14} />Mark done</button>
                        <img className="mx-mylo" src="/figma/apps/mylo-ai.svg" alt="" width={56} height={67} />
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
        <button type="button" className="mx-add" onClick={() => setEdit('new')}><Icon name="plus-18" size={18} />Add a milestone</button>
      </>}

      {cheer && <div className="mx-cheer" role="status"><Icon name="apps/i-sparkle" size={18} />{cheer}</div>}
      {goal && <MilestoneSheet key={edit === 'new' ? 'new' : edit?.id ?? 'none'} edit={edit} goalId={goal.id} onClose={() => setEdit(null)}
                               onSave={m => setAll(a => (a.some(x => x.id === m.id) ? a.map(x => (x.id === m.id ? m : x)) : [...a, m]))}
                               onDelete={id => setAll(a => a.filter(x => x.id !== id))} onUndo={undo} />}
    </main>
  );
}

function MilestoneSheet({ edit, goalId, onClose, onSave, onDelete, onUndo }: {
  edit: Milestone | 'new' | null; goalId: string; onClose: () => void; onSave: (m: Milestone) => void; onDelete: (id: string) => void; onUndo: (m: Milestone) => void;
}) {
  const base = edit && edit !== 'new' ? edit : null;
  const [title, setTitle] = useState(base?.title ?? '');
  const [date, setDate] = useState(base?.date ?? '');
  const [reward, setReward] = useState(base?.reward ?? '');
  const save = () => {
    if (!title.trim()) return;
    onSave({ id: base?.id ?? uid(), goalId, title: title.trim(), date: date || undefined, reward: reward.trim() || undefined, done: base?.done ?? false, doneAt: base?.doneAt });
    onClose();
  };
  return (
    <Sheet open={!!edit} onClose={onClose} title={base ? 'Edit milestone' : 'Add a milestone'} sub="A moment you can see coming on the way to your goal">
      <form className="mx-form" onSubmit={e => { e.preventDefault(); save(); }}>
        <label className="mx-field"><span className="jx-sub">What happens</span>
          <input className="mx-input" value={title} onChange={e => setTitle(e.target.value)} placeholder="Run 5K without stopping" maxLength={60} autoFocus={!base} />
        </label>
        <label className="mx-field"><span className="jx-sub">Target date</span>
          <input className="mx-input" type="date" value={date} min={base ? undefined : todayIso()} onChange={e => setDate(e.target.value)} />
        </label>
        <label className="mx-field"><span className="jx-sub">Treat yourself with (optional)</span>
          <input className="mx-input" value={reward} onChange={e => setReward(e.target.value)} placeholder="Movie night" maxLength={40} />
        </label>
        <button type="submit" className="jx-btn is-dark" disabled={!title.trim()}>{base ? 'Save' : 'Add milestone'}</button>
        {base?.done && <button type="button" className="jx-btn" onClick={() => { onUndo(base); onClose(); }}>Mark as not done</button>}
        {base && <button type="button" className="jx-btn mx-del" onClick={() => { onDelete(base.id); onClose(); }}>Delete</button>}
      </form>
    </Sheet>
  );
}
