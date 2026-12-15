'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import ScreenHeader from '@/components/ScreenHeader';
import Face from './Face';
import { dayXp, ranked, useDayCircle } from '@/lib/day-circle';
import { useRooms } from '@/lib/rooms';

/* Today's leaderboard: who did the most of what they set out to do. Everyone
   you share a room or chat with, or one room (?room=). It settles at
   midnight; after 8pm it reads as the day's result. */
export default function Leaderboard() {
  const room = useSearchParams().get('room');
  const { rooms } = useRooms();
  const list = useDayCircle(room);
  const people = ranked((list ?? []).filter(p => p.total > 0 || p.me));
  const top = people[0];
  const late = new Date().getHours() >= 20;
  const scope = room ? rooms.find(r => r.id === room)?.name ?? 'This room' : 'Everyone';
  const spaces = rooms.filter(r => !r.privateWith);
  return (
    <main className="screen on-desk lb">
      <ScreenHeader title="Leaderboard" fallback="/today" />
      <nav className="lb-scope" aria-label="Whose board">
        <Link href="/leaderboard" className={`lb-chip${!room ? ' is-on' : ''}`} replace>Everyone</Link>
        {spaces.map(r => <Link key={r.id} href={`/leaderboard?room=${encodeURIComponent(r.id)}`} className={`lb-chip${room === r.id ? ' is-on' : ''}`} replace>{r.name}</Link>)}
      </nav>
      {list === null ? <div className="card lb-hero is-loading" aria-busy="true" /> : top && top.done > 0 ? (
        <section className="lb-hero" aria-label="Today's leader">
          <div className="lb-hero-text">
            <p className="t-label lb-hero-label">{late ? 'Today’s winner' : 'Today’s leader'}</p>
            <p className="lb-hero-n">{top.me ? 'You' : top.name.split(' ')[0]} · {top.done} of {top.total}</p>
            <p className="t-body-s lb-hero-sub">{late ? 'Most done today. Final at midnight.' : 'Most done so far. It settles at midnight.'}</p>
          </div>
          <span className="lb-crown"><Face name={top.name} photo={top.photo} look={top.look} size={64} /></span>
        </section>
      ) : (
        <section className="lb-hero" aria-label="Today's leader">
          <div className="lb-hero-text">
            <p className="t-label lb-hero-label">Today</p>
            <p className="lb-hero-n">Nobody has ticked yet</p>
            <p className="t-body-s lb-hero-sub">The first tick takes the top spot.</p>
          </div>
        </section>
      )}
      <div className="section-head"><h2 className="t-title-s">{scope}</h2><span className="t-body-s c-2">Tasks done today</span></div>
      <ol className="lb-list">
        {people.map((p, i) => (
          <li key={p.id} className={`lb-row${p.me ? ' is-me' : ''}`} style={{ '--i': i } as React.CSSProperties}>
            <span className={`lb-rank${i === 0 ? ' is-first' : ''}`}>{i + 1}</span>
            <Face name={p.name} photo={p.photo} look={p.look} size={40} />
            <span className="lb-who">
              <span className="t-title-s">{p.me ? 'You' : p.name}{i === 0 && p.done > 0 && <span className="lb-tag">Leader</span>}</span>
              <span className="t-caption c-2">+{dayXp(p)} XP today</span>
            </span>
            <span className="lb-count t-body-s">{p.done} of {p.total}</span>
            <span className="lb-bar"><span style={{ width: `${p.total ? (p.done / p.total) * 100 : 0}%` }} /></span>
          </li>
        ))}
      </ol>
      <p className="t-caption c-3 lb-note">Ranked by tasks done today. Private tasks count, their names stay hidden. Ties go to the larger share.</p>
    </main>
  );
}
