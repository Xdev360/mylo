'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import Icon from '@/components/ui/Icon';
import ScreenHeader from '@/components/ui/ScreenHeader';
import DayItems, { thingsOn } from './DayItems';
import QuickTodoSheet from './QuickTodoSheet';
import { useStore } from '@/lib/goals/store';
import { useHydrated } from '@/lib/core/local';
import { addDays, fromIso, iso, todayIso, weekdayName } from '@/lib/core/dates';
import { useMeta, weekOf } from '@/lib/goals';
import { stampNav } from '@/components/shell/NavMotion';
import { SlidePill, useSlidePill } from '@/components/ui/SlidePill';

/* N7 · Plan another day (368:13716). Tomorrow unless ?day= says otherwise;
   the strip moves between days; what is already on the day can be ticked. */
export default function PlanDay() {
  const ready = useHydrated();
  return ready ? <Plan /> : <main className="screen on-desk" aria-busy="true" />;
}

function Plan() {
  const q = useSearchParams();
  const router = useRouter();
  const { items } = useStore();
  const { all } = useMeta();
  const [quick, setQuick] = useState(false);
  const today = todayIso();
  const tomorrow = iso(addDays(new Date(), 1));
  const day = q.get('day') && q.get('day')! >= today ? q.get('day')! : tomorrow;
  const d = fromIso(day);
  const name = weekdayName(d);
  const things = thingsOn(items, all, day);
  const rel = day === today ? 'Today' : day === tomorrow ? 'Tomorrow' : null;
  const strip = useSlidePill<HTMLElement>(day);

  return (
    <main className="screen on-desk g-plan">
      <ScreenHeader fallback="/today" />
      <section className="g-plan-head">
        <p className="t-label c-3">{[d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }), rel].filter(Boolean).join(' · ')}</p>
        <h1 className="sheet-title">Plan {name}.</h1>
      </section>
      <nav ref={strip} className="g-pweek slide-track" aria-label="Days">
        <SlidePill />
        {weekOf(d).map(w => {
          const wd = iso(w); const t = thingsOn(items, all, wd);
          const dot = !t.length ? '' : wd < today ? (t.every(x => x.done) ? 'is-green' : t.some(x => x.done) ? 'is-amber' : 'is-red') : 'is-ink';
          return (
            <button key={wd} type="button" className="g-pday" aria-pressed={wd === day} disabled={wd < today}
                    onClick={() => { stampNav('none'); router.replace(`/plan?day=${wd}`); }}>
              <span className="g-pday-d">{w.toLocaleDateString('en-GB', { weekday: 'short' })}</span>
              <span className="g-pday-n">{w.getDate()}</span>
              <i className={`g-pday-dot ${dot}`} />
            </button>
          );
        })}
      </nav>
      {/* Mylo dozes until the day comes; the card is just the two ways to add to it. */}
      <section className="card g-plan-card is-wait">
        <img className="g-plan-mylo" src="/figma/profile/mylo-sleepy.svg" alt={`Mylo waiting for ${name}`} width={132} height={132} />
        <div className="g-chips">
          <Link href={`/goals/new?date=${day}`} className="g-chip-btn is-primary"><Icon name="plus-18" size={18} />Add goal</Link>
          <button type="button" className="g-chip-btn" onClick={() => setQuick(true)}>Quick to-do</button>
        </div>
      </section>
      <p className="t-label c-3">Already on {name} · {things.length}</p>
      <DayItems day={day} things={things} />
      <QuickTodoSheet open={quick} onClose={() => setQuick(false)} day={day} />
    </main>
  );
}
