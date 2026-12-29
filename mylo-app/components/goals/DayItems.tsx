'use client';

import { useState } from 'react';
import Icon from '@/components/ui/Icon';
import TaskSheet from './TaskSheet';
import { Check, XpPill, useBurst, useCelebrate } from './Tick';
import { useStore } from '@/lib/goals/store';
import { dayThings, useMeta, type DayThing } from '@/lib/goals';
import { todayIso } from '@/lib/core/dates';
import { askProof, dropProof } from '@/lib/goals/proof';

/* What is on a day lives in lib/goals (dayThings), so Today, the calendar,
   the moments and N7 all count the same things. One row each, as the
   TaskRow component draws them (E3 and N7). */
export type { DayThing };
export const thingsOn = dayThings;

export function useToggleThing(day: string) {
  const { toggle } = useStore();
  const { patch } = useMeta();
  const celebrate = useCelebrate();
  // A tick counts once there's a photo of it (lib/goals/proof); an untick takes the photo back.
  return async (t: DayThing): Promise<boolean> => {
    if (!t.done && !(await askProof({ id: t.id, day, title: t.title, tag: t.tag?.label }))) return false;
    if (t.done) void dropProof(t.id, day);
    if (t.repeat) patch(t.id, m => ({ log: t.done ? (m.log ?? []).filter(d => d !== day) : [...(m.log ?? []), day], ...(t.done && m.stepLog ? { stepLog: { ...m.stepLog, [day]: [] } } : {}) }));
    else toggle(t.id);
    if (!t.done) celebrate({ sub: t.with ? `${t.with} sees it too` : undefined, href: t.room ? '/rooms' : undefined });
    return true;
  };
}

export default function DayItems({ day, things }: { day: string; things: DayThing[] }) {
  const tick = useToggleThing(day);
  // A day that has not come yet can be planned, not ticked.
  const later = day > todayIso();
  // A day that has gone is kept as it was: no ticking, no unticking.
  const past = day < todayIso();
  const [note, setNote] = useState<string | null>(null);
  const [burst, fire] = useBurst();
  const [open, setOpen] = useState<string | null>(null);
  return (
    <>
      {things.map(t => {
        const meta = [t.time ? [t.time, t.minutes ? `${t.minutes} min` : null].filter(Boolean).join(' · ') : t.minutes ? `${t.minutes} min` : null, t.with ? 'shared' : null].filter(Boolean).join(' · ');
        const key = `${t.id}:${day}`;
        return (
          <div key={key} className={`g-trow${t.done ? ' is-done' : ''}${burst === key ? ' is-burst' : ''}`}>
            <button type="button" className={`g-trow-check${(later && !t.done) || past ? ' is-later' : ''}`} aria-pressed={t.done} aria-disabled={(later && !t.done) || past || undefined}
                    aria-label={past ? `${t.title}, ${t.done ? 'done' : 'not done'}` : later && !t.done ? `${t.title}, opens on the day` : `${t.done ? 'Undo' : 'Tick'} ${t.title}`}
                    onClick={() => {
                      const say = (n: string) => { setNote(n); setTimeout(() => setNote(null), 2200); };
                      if (past) return say('That day has gone. It stays as it was');
                      if (later && !t.done) return say('You can tick this on the day');
                      if (t.steps?.length && t.repeat && !t.done) return setOpen(t.id);
                      void tick(t).then(ok => { if (ok && !t.done) fire(key); });
                    }}>
              <Check done={t.done} burst={burst === key} size={28} />
            </button>
            <button type="button" className="g-trow-body" onClick={() => setOpen(t.id)}>
              <span className="g-trow-title">{t.title}</span>
              {(meta || t.tag) && (
                <span className="g-trow-meta">
                  {meta && <><Icon name="goals/clock-12" size={12} />{meta}</>}
                  {meta && t.tag && <i className="g-dot4" />}
                  {t.tag?.label}
                </span>
              )}
            </button>
            {/* E3's TaskRow trails the XP a tick is worth; the burst pill takes its place. */}
            {burst === key && <XpPill on />}
          </div>
        );
      })}
      {note && <p className="g-later-note" role="status">{note}</p>}
      <TaskSheet id={open} onClose={() => setOpen(null)} />
    </>
  );
}
