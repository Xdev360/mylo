'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import ScreenHeader from '@/components/ui/ScreenHeader';
import Face from './Face';
import { ranked, useBoard, type DayPerson, type Range } from '@/lib/goals/day-circle';
import { useRooms } from '@/lib/rooms';
import { useSession } from '@/lib/account/session';
import { useLook } from '@/lib/mylo';
import { SlidePill, useSlidePill } from '@/components/ui/SlidePill';

/* The leaderboard, for this week or this month: number one in the middle of
   the podium, two and three beside, everyone else under it, and where you
   stand pinned at the bottom. Everyone you share a room or chat with, or one
   room (?room=). */
/* Tap anyone and their profile opens; your own opens yours. */
const toProfile = (p: DayPerson) => (p.me ? '/profile' : p.username ? `/u/${p.username}` : null);
function Tap({ p, className, children }: { p: DayPerson; className: string; children: React.ReactNode }) {
  const href = toProfile(p);
  return href ? <Link href={href} className={className} aria-label={p.me ? 'Your profile' : `${p.name}'s profile`}>{children}</Link> : <span className={className}>{children}</span>;
}
const first = (p: DayPerson) => (p.me ? 'You' : p.name.split(' ')[0]);

export default function Leaderboard() {
  const room = useSearchParams().get('room');
  // Where you stand shows for five seconds each visit, then slides away.
  const [youGone, setYouGone] = useState(false);
  useEffect(() => { const t = setTimeout(() => setYouGone(true), 5000); return () => clearTimeout(t); }, []);
  const { rooms } = useRooms();
  const { profile } = useSession();
  const [look] = useLook();
  const [range, setRange] = useState<Range>('week');
  const seg = useSlidePill<HTMLDivElement>(range);
  const list = useBoard(range, room);
  const people = ranked((list ?? []).filter(p => p.total > 0 || p.me))
    .map(p => (p.me ? { ...p, photo: profile?.avatar_url ?? p.photo, look: look as unknown as Record<string, unknown> } : p));
  const spaces = rooms.filter(r => !r.privateWith);
  const next = new Date(); if (range === 'month') next.setMonth(next.getMonth() + 1, 1); else next.setDate(next.getDate() + 7 - ((next.getDay() + 6) % 7));
  const resets = next.toLocaleDateString('en-GB', range === 'month' ? { day: 'numeric', month: 'long' } : { weekday: 'long' });
  const podium = [people[1], people[0], people[2]];
  const rest = people.slice(3);
  const myAt = people.findIndex(p => p.me);
  const me = people[myAt];
  const above = myAt > 0 ? people[myAt - 1] : null;
  const gap = me && above ? Math.max(1, above.done - me.done + (above.done === me.done ? 1 : 0)) : 0;
  return (
    <main className="screen on-desk lb">
      <ScreenHeader title="Leaderboard" fallback="/today" />
      <div ref={seg} className="g-seg slide-track lb-range" role="tablist" aria-label="Weekly or monthly">
        <SlidePill />
        {(['week', 'month'] as const).map(r => <button key={r} type="button" role="tab" aria-selected={range === r} className="g-seg-btn" onClick={() => setRange(r)}>{r === 'week' ? 'This week' : 'This month'}</button>)}
      </div>
      {spaces.length > 0 && <nav className="lb-scope" aria-label="Whose board">
        <Link href="/leaderboard" className={`lb-chip${!room ? ' is-on' : ''}`} replace>Everyone</Link>
        {spaces.map(r => <Link key={r.id} href={`/leaderboard?room=${encodeURIComponent(r.id)}`} className={`lb-chip${room === r.id ? ' is-on' : ''}`} replace>{r.name}</Link>)}
      </nav>}
      <p className="lb-when t-body-s c-2">Most tasks done wins. Starts again {range === 'month' ? 'on ' : ''}{resets}.</p>

      {list === null ? <div className="lb-stage is-loading" aria-busy="true" /> : (
        <section key={`${range}:${room ?? ''}`} className="lb-stage" aria-label="Top three">
          {podium.map((p, i) => {
            const place = i === 1 ? 1 : i === 0 ? 2 : 3;
            if (!p) return <div key={place} className={`lb-step is-${place} is-empty`}><span className="lb-plinth"><span className="lb-place">{place}</span></span></div>;
            return (
              <div key={p.id} className={`lb-step is-${place}${p.me ? ' is-me' : ''}`}>
                {place === 1 && p.done > 0 && <span className="lb-crown" aria-hidden><svg viewBox="0 0 24 16" width="26" height="18"><path d="M2 14 4 3l5 5 3-7 3 7 5-5 2 11z" fill="#F5B13D" stroke="#C8901A" strokeWidth="1.2" strokeLinejoin="round" /></svg></span>}
                <Tap p={p} className="lb-tap">
                  <Face name={p.name} photo={p.photo} look={p.look} size={place === 1 ? 72 : 56} className="lb-face" />
                  <span className="lb-step-name">{first(p)}</span>
                  <span className="lb-step-n">{p.done} done</span>
                </Tap>
                <span className="lb-plinth"><span className="lb-place">{place}</span><span className="lb-xp">+{(p.done * 20).toLocaleString('en-GB')} XP</span></span>
              </div>
            );
          })}
        </section>
      )}

      {rest.length > 0 && (
        <ol className="lb-list" start={4}>
          {rest.map((p, i) => (
            <li key={p.id} className="lb-li" style={{ '--i': i } as React.CSSProperties}><Tap p={p} className={`lb-row${p.me ? ' is-me' : ''}`}>
              <span className="lb-rank">{i + 4}</span>
              <Face name={p.name} photo={p.photo} look={p.look} size={36} />
              <span className="lb-who"><span className="t-title-s">{p.me ? 'You' : p.name}</span><span className="lb-bar"><span style={{ width: `${people[0].done ? (p.done / people[0].done) * 100 : 0}%` }} /></span></span>
              <span className="lb-count">{p.done} <span className="c-3">done</span></span>
            </Tap></li>
          ))}
        </ol>
      )}

      {list !== null && people.length < 2 && <p className="lb-alone t-body-s c-2">It&rsquo;s just you on the board so far. Bring a friend into a room and race them.</p>}

      {me && (
        <div className={`lb-you${youGone ? ' is-gone' : ''}`}>
          <Face name="You" photo={me.photo} look={me.look} size={40} />
          <span className="lb-you-text">
            <span className="t-title-s">You&rsquo;re {myAt === 0 ? 'first' : `#${myAt + 1}`}</span>
            <span className="t-caption c-2">{myAt === 0 ? (people.length > 1 ? 'Keep ticking to stay there' : 'First tick takes the top') : `${gap} more ${gap === 1 ? 'tick' : 'ticks'} to pass ${first(above!)}`}</span>
          </span>
          <Link href="/today" className="lb-you-go">Today</Link>
        </div>
      )}
    </main>
  );
}
