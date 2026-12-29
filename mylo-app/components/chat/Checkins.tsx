'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '@/lib/account/supabase';
import Link from 'next/link';
import Mylo from '@/components/mylo/Mylo';
import { useLook } from '@/lib/mylo';
import { ME, type Room } from '@/lib/rooms';
import { Avatar, RIcon } from '@/components/rooms/ui';

/* Check-ins: the proof photos people in the room take when they tick a
   task, one at a time like Instagram's Instants, with the task on the
   photo. Tap the photo and it flies off to show the next one underneath;
   tap the left edge to go back. Everyone can react; the owner is notified.
   The page sits on the chat's own theme. */

type Row = { id: string; user_id: string; photo_url: string; title: string; created_at: string };
type Rx = { proof_id: string; user_id: string; emoji: string };

const ago = (iso: string, now: number) => {
  const s = Math.max(0, (now - Date.parse(iso)) / 1000);
  if (s < 60) return 'now';
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
};
// Five reactions in the Instants arc, as 3D art (Microsoft Fluent, MIT).
type ReactionKey = 'hearteyes' | 'heart' | 'fire' | 'clap' | 'joy';
const RING: { key: ReactionKey; label: string }[] = [
  { key: 'hearteyes', label: 'Love it' }, { key: 'heart', label: 'Heart' }, { key: 'fire', label: 'Fire' },
  { key: 'clap', label: 'Well done' }, { key: 'joy', label: 'Haha' }
];
const reactionArt = (k: string) => `/figma/rooms/rx-${RING.some(r => r.key === k) ? k : 'heart'}.png`;

export default function Checkins({ room }: { room: Room }) {
  const [list, setList] = useState<Row[] | null>(null);
  const [rx, setRx] = useState<Rx[]>([]);
  const [me, setMe] = useState<string | null>(null);
  const [idx, setIdx] = useState(0);
  const [out, setOut] = useState<{ id: string; dir: 1 | -1 } | null>(null);
  const [grid, setGrid] = useState(false);
  const [done, setDone] = useState(false);
  const [look] = useLook();
  const [burst, setBurst] = useState<{ k: number; key: ReactionKey } | null>(null);
  const [now] = useState(() => Date.now());
  const bursts = useRef(0);

  const ids = room.members.map(m => m.id).filter(id => id !== ME).join(',');
  const load = useCallback(async () => {
    try {
      const sb = supabase();
      const { data: u } = await sb.auth.getUser();
      const mine = u.user?.id ?? null;
      setMe(mine);
      const who = [...(ids ? ids.split(',') : []), ...(mine ? [mine] : [])];
      if (!who.length) { setList([]); return; }
      const { data, error } = await sb.from('proofs').select('id,user_id,photo_url,title,created_at').in('user_id', who).order('created_at', { ascending: false }).limit(100);
      if (error) throw error;
      const rows = (data ?? []) as Row[];
      setList(rows);
      if (rows.length) {
        const { data: r } = await sb.from('proof_reactions').select('proof_id,user_id,emoji').in('proof_id', rows.map(x => x.id));
        setRx((r ?? []) as Rx[]);
      }
    } catch { setList(l => l ?? []); }
  }, [ids]);

  useEffect(() => {
    const first = setTimeout(() => void load(), 0);
    let ch: ReturnType<ReturnType<typeof supabase>['channel']> | null = null;
    try {
      ch = supabase().channel(`checkins-${room.id}`)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'proofs' }, () => void load())
        .on('postgres_changes', { event: '*', schema: 'public', table: 'proof_reactions' }, () => void load())
        .subscribe();
    } catch { /* offline */ }
    return () => { clearTimeout(first); if (ch) void supabase().removeChannel(ch); };
  }, [room.id, load]);

  const who = (uid: string) => (uid === me ? room.members.find(m => m.id === ME) : room.members.find(m => m.id === uid));
  const nameOf = (uid: string) => (uid === me ? 'You' : who(uid)?.name ?? 'Someone');
  const cur = list?.length && !done ? list[out ? idx + 1 : idx] : undefined;
  const mine = !!cur && cur.user_id === me;
  const curRx = useMemo(() => (cur ? rx.filter(r => r.proof_id === cur.id) : []), [rx, cur]);

  const go = (dir: 1 | -1) => {
    if (!list?.length || out) return;
    const next = idx + dir;
    if (next < 0) return;
    navigator.vibrate?.(6);
    if (dir === 1) {
      setOut({ id: list[idx].id, dir });
      // Past the last one: you're all caught up (no looping round).
      window.setTimeout(() => { if (next >= list.length) setDone(true); else setIdx(next); setOut(null); }, 420);
    } else setIdx(next);
  };

  const react = async (key: ReactionKey) => {
    if (!cur || !me) return;
    setBurst({ k: ++bursts.current, key }); navigator.vibrate?.(10);
    const row = { proof_id: cur.id, user_id: me, emoji: key };
    setRx(all => all.some(r => r.proof_id === cur.id && r.user_id === me && r.emoji === key) ? all : [...all, row]);
    try { await supabase().from('proof_reactions').insert(row); } catch { /* already reacted */ }
  };

  let body: React.ReactNode;
  if (list === null) body = <div className="ck-deck"><span className="ck-card is-wait" /></div>;
  else if (!list.length) body = (
    <div className="ck-empty">
      <div className="ck-deck is-empty" aria-hidden>
        <span className="ck-card" data-pos="2" /><span className="ck-card" data-pos="1" />
        <span className="ck-card is-ghost"><span className="ck-empty-mylo wave-mylo"><Mylo look={look} size={84} /></span><span className="ck-faces">{room.members.slice(0, 4).map(m => <Avatar key={m.id} name={m.name} size={34} id={m.id === ME ? undefined : m.id} me={m.id === ME} />)}</span></span>
      </div>
      <p className="t-title-s">Nothing here yet</p>
      <p className="t-body-s c-2">When anyone in {room.name} ticks a task with a photo, it lands here for everyone to see and react to.</p>
      <Link href="/today" className="r-pill-dark">Go to Today</Link>
    </div>
  );
  else if (done && !grid) body = (
    <div className="ck-empty ck-done">
      <span className="ck-done-mylo wave-mylo" aria-hidden><Mylo look={{ ...look, face: 'happy', eyes: null, mouth: null }} size={110} /><span className="ck-done-mark"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></span></span>
      <p className="t-title-s">You&apos;re all caught up</p>
      <p className="t-body-s c-2">You&apos;ve seen every check-in in {room.name}. New ones show up here as people tick their tasks.</p>
      <div className="ck-done-row">
        <button type="button" className="ck-ghost-btn" onClick={() => { setIdx(0); setDone(false); }}>See them again</button>
        <Link href="/today" className="r-pill-dark">Go to Today</Link>
      </div>
    </div>
  );
  else if (grid) body = (
    <div className="ck-grid">
      {list.map((c, i) => (
        <button key={c.id} type="button" className="ck-thumb" style={{ animationDelay: `${Math.min(i, 12) * 25}ms` }}
                onClick={() => { setIdx(i); setGrid(false); setDone(false); }} aria-label={`${nameOf(c.user_id)}, ${ago(c.created_at, now)}`}>
          <img src={c.photo_url} alt="" loading="lazy" />
          <span className="ck-thumb-who"><Avatar name={nameOf(c.user_id)} size={20} id={c.user_id === me ? undefined : c.user_id} me={c.user_id === me} /></span>
        </button>
      ))}
    </div>
  );
  else body = (
    <>
      <div className="ck-deck" onClick={e => { const r = e.currentTarget.getBoundingClientRect(); go(e.clientX - r.left < r.width * .28 ? -1 : 1); }}
           role="button" tabIndex={0} aria-label="Next check-in" onKeyDown={e => { if (e.key === 'ArrowRight' || e.key === ' ') go(1); if (e.key === 'ArrowLeft') go(-1); }}>
        {[2, 1, 0].map(pos => {
          // While one flies off, the rest have already moved up a place.
          const base = out ? idx + 1 : idx;
          const c = list[base + pos];
          if (!c) return null;
          return (
            <figure key={c.id} className="ck-card" data-pos={pos}>
              <img src={c.photo_url} alt={pos === 0 ? `${nameOf(c.user_id)}: ${c.title}` : ''} draggable={false} />
              {pos === 0 && <figcaption><span className="ck-tick" aria-hidden /><span className="ck-cap">{c.title}</span></figcaption>}
            </figure>
          );
        })}
        {out && (() => { const c = list.find(x => x.id === out.id); return c ? (
          <figure key={`out-${c.id}`} className="ck-card is-out" data-pos={0} aria-hidden><img src={c.photo_url} alt="" draggable={false} /></figure>
        ) : null; })()}
        {burst && <img key={burst.k} className="ck-burst" src={reactionArt(burst.key)} alt="" onAnimationEnd={() => setBurst(null)} />}
      </div>

      {cur && (
        <div className="ck-meta" key={cur.id}>
          <Avatar name={nameOf(cur.user_id)} size={30} id={mine ? undefined : cur.user_id} me={mine} />
          <span className="ck-name">{nameOf(cur.user_id)}</span>
          <span className="ck-ago">{ago(cur.created_at, now)}</span>

        </div>
      )}

      {cur && mine ? (
        <div className="ck-seen" key={`s-${cur.id}`}>
          {curRx.length ? (
            <div className="ck-seen-row">
              {curRx.slice(0, 8).map(r => (
                <span key={`${r.user_id}-${r.emoji}`} className="ck-seen-one" title={nameOf(r.user_id)}>
                  <Avatar name={nameOf(r.user_id)} size={34} id={r.user_id} />
                  <img src={reactionArt(r.emoji)} alt={r.emoji} />
                </span>
              ))}
            </div>
          ) : <p className="t-body-s c-2">No reactions yet</p>}
        </div>
      ) : cur && (
        <div className="ck-ring" key={`r-${cur.id}`}>
          {RING.map(({ key: k, label }, i) => {
            const on = curRx.some(r => r.user_id === me && r.emoji === k);
            return (
              <button key={k} type="button" className={`ck-orb is-${i}${on ? ' is-on' : ''}`} aria-pressed={on}
                      aria-label={label} onClick={() => void react(k)}>
                <img src={reactionArt(k)} alt="" />
              </button>
            );
          })}
        </div>
      )}
      {list.length > 1 && (
        <div className="ck-dots" aria-hidden>
          {list.slice(0, 8).map((c, i) => <i key={c.id} className={i === Math.min(idx, 7) ? 'is-on' : ''} />)}
        </div>
      )}
    </>
  );

  return (
    <section className="ck" aria-label="Check-ins">
      {!!list?.length && (
        <button type="button" className="ck-round ck-gridbtn" aria-pressed={grid} aria-label={grid ? 'One at a time' : 'See all'} onClick={() => setGrid(g => !g)}>
          <RIcon name={grid ? 'close-20' : 'grid'} size={20} />
        </button>
      )}
      <div className="ck-body">{body}</div>
    </section>
  );
}
