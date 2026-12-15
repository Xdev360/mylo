'use client';

import Link from 'next/link';
import Face from './Face';
import { ranked, useDayCircle } from '@/lib/day-circle';
import { useProfile } from '@/lib/profile';
import { useLook } from '@/lib/world';

/* C2 · Today's progress. Everyone's face sits on one bar at how far through
   their day they are, and slides along as they tick. Your own place moves the
   moment you tick; everyone else catches up every few seconds. */
export default function Race({ done, total }: { done: number; total: number }) {
  const circle = useDayCircle();
  const { profile } = useProfile();
  const [look] = useLook();
  const pct = total ? Math.round((done / total) * 100) : 0;
  const others = ranked((circle ?? []).filter(p => !p.me && p.total > 0)).slice(0, 4);
  const me = { id: 'me', name: 'You', photo: profile?.photo ?? null, look: look as unknown as Record<string, unknown>, done, total };
  const riders = [...others, me];
  const at = (d: number, t: number) => (t ? Math.min(100, Math.max(0, (d / t) * 100)) : 0);
  const ahead = others[0] && others[0].done > done ? `${others[0].name.split(' ')[0]} is ${others[0].done - done} ahead` : others.length ? 'You’re in front' : null;
  return (
    <section className="card race" aria-label="Today's progress">
      <div className="section-head"><h2 className="t-title-s">Today&rsquo;s progress</h2><span className="t-body c-2">{pct}%</span></div>
      <div className="race-track" role="img" aria-label={riders.map(r => `${r.name} ${r.done} of ${r.total}`).join(', ')}>
        <span className="race-fill" style={{ width: `${pct}%` }} />
        {riders.map((r, i) => (
          <span key={r.id} className={`race-rider${r.id === 'me' ? ' is-me' : ''}`} style={{ left: `${at(r.done, r.total)}%`, zIndex: r.id === 'me' ? 9 : 5 - i }}>
            <Face name={r.name} photo={r.photo} look={r.look} size={30} />
          </span>
        ))}
      </div>
      <div className="race-foot">
        <p className="t-caption c-2 race-legend">{riders.slice().reverse().slice(0, 3).map(r => `${r.name.split(' ')[0]} ${r.done} of ${r.total}`).join('  ·  ')}</p>
        <Link href="/leaderboard" className="race-link t-body-s">Leaderboard<span aria-hidden>›</span></Link>
      </div>
      {ahead && <p className="t-caption c-3 race-ahead">{ahead}</p>}
    </section>
  );
}
