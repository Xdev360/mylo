'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { ME, type Room } from '@/lib/rooms';
import type { Proof } from '@/lib/proof';
import { Avatar } from './ui';

/* Instants: everyone in the room's proof photos, newest first, one big
   photo at a time like Locket and Instagram's Instants. A goal ticked with
   a photo lands here; the pill on the photo says which. Grid shows them all. */
const ago = (iso: string) => {
  const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
  if (s < 60) return 'now';
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
};

export default function Instants({ room }: { room: Room }) {
  const ids = useMemo(() => room.members.map(m => m.id === ME ? null : m.id).filter(Boolean) as string[], [room.members]);
  const [list, setList] = useState<Proof[] | null>(null);
  const [grid, setGrid] = useState(false);
  const [me, setMe] = useState<string | null>(null);
  const key = ids.join(',');
  useEffect(() => {
    let live = true;
    void (async () => {
      const sb = supabase();
      const { data: u } = await sb.auth.getUser();
      const mine = u.user?.id ?? null;
      const who = [...ids, ...(mine ? [mine] : [])];
      if (!who.length) { if (live) setList([]); return; }
      const { data } = await sb.from('proofs').select('*').in('user_id', who).order('created_at', { ascending: false }).limit(80);
      if (live) { setMe(mine); setList((data ?? []) as Proof[]); }
    })();
    return () => { live = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  const who = (id: string) => (id === me ? room.members.find(m => m.id === ME) : room.members.find(m => m.id === id));
  if (list === null) return <section className="r-inst is-wait" aria-busy="true"><span className="r-inst-ph" /></section>;
  if (!list.length) return (
    <section className="r-inst is-empty">
      <span className="r-inst-ph is-empty" aria-hidden />
      <p className="t-title-s">No Instants yet</p>
      <p className="t-body-s c-2">Tick a goal and snap it. Everyone here sees it on this page.</p>
      <Link href="/goals" className="r-pill-dark">Go to your goals</Link>
    </section>
  );
  return (
    <section className={`r-inst${grid ? ' is-grid' : ''}`} aria-label="Instants">
      <div className="r-inst-bar">
        <span className="r-inst-count">{list.length} {list.length === 1 ? 'Instant' : 'Instants'}</span>
        <div className="r-inst-mode" role="radiogroup" aria-label="View">
          <button type="button" role="radio" aria-checked={!grid} className={!grid ? 'is-on' : ''} onClick={() => setGrid(false)} aria-label="One at a time">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="4" y="3" width="16" height="18" rx="4" /></svg>
          </button>
          <button type="button" role="radio" aria-checked={grid} className={grid ? 'is-on' : ''} onClick={() => setGrid(true)} aria-label="Grid">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><rect x="3" y="3" width="7" height="7" rx="1.5" /><rect x="14" y="3" width="7" height="7" rx="1.5" /><rect x="3" y="14" width="7" height="7" rx="1.5" /><rect x="14" y="14" width="7" height="7" rx="1.5" /></svg>
          </button>
        </div>
      </div>
      {grid ? (
        <div className="r-inst-grid">
          {list.map((p, i) => (
            <button key={p.id} type="button" className="r-inst-thumb" onClick={() => { setGrid(false); requestAnimationFrame(() => document.getElementById(`inst-${p.id}`)?.scrollIntoView({ block: 'center' })); }} aria-label={`${p.title}, open`} style={{ animationDelay: `${Math.min(i, 12) * 25}ms` }}>
              <img src={p.photo_url} alt="" loading="lazy" />
            </button>
          ))}
        </div>
      ) : (
        <div className="r-inst-feed">
          {list.map(p => {
            const m = who(p.user_id);
            const name = p.user_id === me ? 'You' : m?.name ?? 'Someone';
            return (
              <article key={p.id} id={`inst-${p.id}`} className="r-inst-card">
                <div className="r-inst-photo">
                  <img src={p.photo_url} alt={`${name}: ${p.title}`} loading="lazy" />
                  <span className="r-inst-pill">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M20 6 9 17l-5-5" /></svg>
                    {p.title}
                  </span>
                </div>
                <div className="r-inst-who">
                  <Avatar name={name} id={m?.id} me={p.user_id === me} size={30} />
                  <span className="r-inst-name">{name}</span>
                  <span className="r-inst-time">{ago(p.created_at)}</span>
                  {p.tag && <span className="r-inst-tag">{p.tag}</span>}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
