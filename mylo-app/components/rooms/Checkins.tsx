'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { ME, type Room } from '@/lib/rooms';
import { REACTIONS, reactionArt, type ReactionKey } from '@/lib/social';
import { Avatar, RIcon } from './ui';

/* Check-ins: photos people post into the room (not goal proofs), shown one
   at a time like Instagram's Instants. Tap the photo and it flies off to
   show the next one underneath; tap the left edge to go back. Everyone can
   react; the poster is notified. The page sits on the chat's own theme. */

type Row = { id: string; room_id: string; user_id: string; photo_url: string; caption: string | null; created_at: string };
type Rx = { checkin_id: string; user_id: string; emoji: string };

const ago = (iso: string, now: number) => {
  const s = Math.max(0, (now - Date.parse(iso)) / 1000);
  if (s < 60) return 'now';
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
};
// Four reactions around the + that posts your own, as in Instants.
const RING: ReactionKey[] = ['love', 'letsgo', 'laughing', 'proud'];

export default function Checkins({ room }: { room: Room }) {
  const [list, setList] = useState<Row[] | null>(null);
  const [rx, setRx] = useState<Rx[]>([]);
  const [me, setMe] = useState<string | null>(null);
  const [idx, setIdx] = useState(0);
  const [out, setOut] = useState<{ id: string; dir: 1 | -1 } | null>(null);
  const [grid, setGrid] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
  const [burst, setBurst] = useState<{ k: number; key: ReactionKey } | null>(null);
  const [menu, setMenu] = useState(false);
  const [now] = useState(() => Date.now());
  const bursts = useRef(0);
  const file = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    try {
      const sb = supabase();
      const { data: u } = await sb.auth.getUser();
      setMe(u.user?.id ?? null);
      const { data, error } = await sb.from('checkins').select('*').eq('room_id', room.id).order('created_at', { ascending: false }).limit(100);
      if (error) throw error;
      const rows = (data ?? []) as Row[];
      setList(rows);
      if (rows.length) {
        const { data: r } = await sb.from('checkin_reactions').select('checkin_id,user_id,emoji').in('checkin_id', rows.map(x => x.id));
        setRx((r ?? []) as Rx[]);
      }
    } catch { setList(l => l ?? []); }
  }, [room.id]);

  useEffect(() => {
    const first = setTimeout(() => void load(), 0);
    let ch: ReturnType<ReturnType<typeof supabase>['channel']> | null = null;
    try {
      ch = supabase().channel(`checkins-${room.id}`)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'checkins', filter: `room_id=eq.${room.id}` }, p => {
          const row = p.new as Row; setList(l => (l && !l.some(x => x.id === row.id) ? [row, ...l] : l));
        })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'checkin_reactions' }, () => void load())
        .subscribe();
    } catch { /* offline */ }
    return () => { clearTimeout(first); if (ch) void supabase().removeChannel(ch); };
  }, [room.id, load]);

  const who = (uid: string) => (uid === me ? room.members.find(m => m.id === ME) : room.members.find(m => m.id === uid));
  const nameOf = (uid: string) => (uid === me ? 'You' : who(uid)?.name ?? 'Someone');
  const cur = list?.length ? list[(out ? idx + 1 : idx) % list.length] : undefined;
  const mine = !!cur && cur.user_id === me;
  const curRx = useMemo(() => (cur ? rx.filter(r => r.checkin_id === cur.id) : []), [rx, cur]);

  const go = (dir: 1 | -1) => {
    if (!list?.length || out) return;
    const next = idx + dir;
    if (next < 0) return;
    navigator.vibrate?.(6);
    if (dir === 1) {
      setOut({ id: list[idx].id, dir });
      window.setTimeout(() => { setIdx(next >= list.length ? 0 : next); setOut(null); }, 420);
    } else setIdx(next);
    setMenu(false);
  };

  const react = async (key: ReactionKey) => {
    if (!cur || !me) return;
    setBurst({ k: ++bursts.current, key }); navigator.vibrate?.(10);
    const row = { checkin_id: cur.id, user_id: me, emoji: key };
    setRx(all => all.some(r => r.checkin_id === cur.id && r.user_id === me && r.emoji === key) ? all : [...all, row]);
    try { await supabase().from('checkin_reactions').insert(row); } catch { /* already reacted */ }
  };

  const remove = async () => {
    if (!cur) return;
    setMenu(false);
    const id = cur.id;
    setList(l => (l ?? []).filter(x => x.id !== id)); setIdx(i => Math.max(0, Math.min(i, (list?.length ?? 1) - 2)));
    try { await supabase().from('checkins').delete().eq('id', id); } catch { /* retry later */ }
  };

  const pick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]; e.target.value = '';
    if (f) setDraft(URL.createObjectURL(f));
  };

  const bar = (
    <div className="ck-bar">
      <span className="ck-title">Check-ins</span>
      {!!list?.length && (
        <button type="button" className="ck-round" aria-pressed={grid} aria-label={grid ? 'One at a time' : 'See all'} onClick={() => setGrid(g => !g)}>
          <RIcon name={grid ? 'close-20' : 'grid'} size={20} />
        </button>
      )}
      <button type="button" className="ck-round" aria-label="Check in with a photo" onClick={() => file.current?.click()}><RIcon name="camera" size={20} /></button>
      <input ref={file} type="file" accept="image/*" hidden onChange={pick} />
    </div>
  );

  let body: React.ReactNode;
  if (list === null) body = <div className="ck-deck"><span className="ck-card is-wait" /></div>;
  else if (!list.length) body = (
    <div className="ck-empty">
      <div className="ck-deck is-empty" aria-hidden><span className="ck-card" data-pos="2" /><span className="ck-card" data-pos="1" /><span className="ck-card"><RIcon name="camera" size={34} /></span></div>
      <p className="t-title-s">No check-ins yet</p>
      <p className="t-body-s c-2">Show the room what you&apos;re up to. Everyone here sees it.</p>
      <button type="button" className="r-pill-dark" onClick={() => file.current?.click()}>Check in</button>
    </div>
  );
  else if (grid) body = (
    <div className="ck-grid">
      {list.map((c, i) => (
        <button key={c.id} type="button" className="ck-thumb" style={{ animationDelay: `${Math.min(i, 12) * 25}ms` }}
                onClick={() => { setIdx(i); setGrid(false); }} aria-label={`${nameOf(c.user_id)}, ${ago(c.created_at, now)}`}>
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
          if (pos > 0 && list.length <= pos) return null;
          const c = list[(base + pos) % list.length];
          if (!c || (out && pos === 2 && list.length <= 3)) return null;
          return (
            <figure key={c.id} className="ck-card" data-pos={pos}>
              <img src={c.photo_url} alt={pos === 0 ? `${nameOf(c.user_id)}${c.caption ? `: ${c.caption}` : ''}` : ''} draggable={false} />
              {pos === 0 && c.caption && <figcaption>{c.caption}</figcaption>}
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
          {mine && (
            <span className="ck-more">
              <button type="button" aria-label="More" aria-expanded={menu} onClick={() => setMenu(m => !m)}><RIcon name="more" size={18} /></button>
              {menu && <button type="button" className="ck-pop" onClick={() => void remove()}><RIcon name="trash" size={18} />Delete check-in</button>}
            </span>
          )}
        </div>
      )}

      {cur && mine ? (
        <div className="ck-seen" key={`s-${cur.id}`}>
          {curRx.length ? (
            <div className="ck-seen-row">
              {curRx.slice(0, 8).map(r => (
                <span key={`${r.user_id}-${r.emoji}`} className="ck-seen-one" title={nameOf(r.user_id)}>
                  <Avatar name={nameOf(r.user_id)} size={34} id={r.user_id} />
                  <img src={reactionArt(r.emoji as ReactionKey)} alt={r.emoji} />
                </span>
              ))}
            </div>
          ) : <p className="t-body-s c-2">No reactions yet</p>}
          <button type="button" className="ck-orb is-plus" aria-label="Check in again" onClick={() => file.current?.click()}><RIcon name="plus" size={26} /></button>
        </div>
      ) : cur && (
        <div className="ck-ring" key={`r-${cur.id}`}>
          {RING.map((k, i) => {
            const on = curRx.some(r => r.user_id === me && r.emoji === k);
            return (
              <button key={k} type="button" className={`ck-orb is-${i}${on ? ' is-on' : ''}`} aria-pressed={on}
                      aria-label={REACTIONS.find(r => r.key === k)?.label} onClick={() => void react(k)}>
                <img src={reactionArt(k)} alt="" />
              </button>
            );
          })}
          <button type="button" className="ck-orb is-plus" aria-label="Check in with a photo" onClick={() => file.current?.click()}><RIcon name="plus" size={26} /></button>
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
      {bar}
      <div className="ck-body">{body}</div>
      {draft && <CropSheet src={draft} room={room} onClose={posted => { URL.revokeObjectURL(draft); setDraft(null); if (posted) { setIdx(0); setGrid(false); void load(); } }} />}
    </section>
  );
}

/* Fit the photo to the frame: drag to move it, pinch or slide to zoom. What
   sits inside the rounded frame is what gets posted. */
function CropSheet({ src, room, onClose }: { src: string; room: Room; onClose: (posted: boolean) => void }) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [z, setZ] = useState(1);
  const [p, setP] = useState({ x: 0, y: 0 });
  const [caption, setCaption] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const frame = useRef<HTMLDivElement>(null);
  const pts = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ d: number; z: number } | null>(null);
  const [side, setSide] = useState(300);

  useEffect(() => { const i = new Image(); i.onload = () => setImg(i); i.src = src; }, [src]);
  useEffect(() => {
    const el = frame.current; if (!el) return;
    const ro = new ResizeObserver(() => setSide(el.clientWidth || 300)); ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // The photo covers the frame at zoom 1; the offset may never show an edge.
  const box = () => side;
  const clamp = (q: { x: number; y: number }, zz: number) => {
    if (!img) return q;
    const s = box(), k = Math.max(s / img.naturalWidth, s / img.naturalHeight) * zz;
    const mx = Math.max(0, (img.naturalWidth * k - s) / 2), my = Math.max(0, (img.naturalHeight * k - s) / 2);
    return { x: Math.max(-mx, Math.min(mx, q.x)), y: Math.max(-my, Math.min(my, q.y)) };
  };
  const down = (e: React.PointerEvent) => { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.current.size === 2) { const [a, b] = [...pts.current.values()]; pinch.current = { d: Math.hypot(a.x - b.x, a.y - b.y), z }; } };
  const move = (e: React.PointerEvent) => {
    const was = pts.current.get(e.pointerId); if (!was) return;
    pts.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pts.current.size === 2 && pinch.current) {
      const [a, b] = [...pts.current.values()];
      const nz = Math.max(1, Math.min(4, pinch.current.z * Math.hypot(a.x - b.x, a.y - b.y) / pinch.current.d));
      setZ(nz); setP(q => clamp(q, nz));
    } else if (pts.current.size === 1) setP(q => clamp({ x: q.x + e.clientX - was.x, y: q.y + e.clientY - was.y }, z));
  };
  const up = (e: React.PointerEvent) => { pts.current.delete(e.pointerId); if (pts.current.size < 2) pinch.current = null; };

  const post = async () => {
    if (!img || busy) return;
    setBusy(true); setErr('');
    try {
      const OUT = 1440, s = box(), k = Math.max(s / img.naturalWidth, s / img.naturalHeight) * z, f = OUT / s;
      const c = document.createElement('canvas'); c.width = OUT; c.height = OUT;
      const ctx = c.getContext('2d')!; ctx.imageSmoothingQuality = 'high';
      const w = img.naturalWidth * k * f, h = img.naturalHeight * k * f;
      ctx.drawImage(img, (OUT - w) / 2 + p.x * f, (OUT - h) / 2 + p.y * f, w, h);
      const blob = await new Promise<Blob>((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('photo'))), 'image/jpeg', .9));
      const sb = supabase();
      const { data: u } = await sb.auth.getUser();
      if (!u.user) throw new Error('Sign in to check in');
      const path = `${u.user.id}/checkins/${crypto.randomUUID()}.jpg`;
      const { error } = await sb.storage.from('vibe').upload(path, blob, { contentType: 'image/jpeg' });
      if (error) throw error;
      const url = sb.storage.from('vibe').getPublicUrl(path).data.publicUrl;
      const { error: e2 } = await sb.from('checkins').insert({ room_id: room.id, user_id: u.user.id, photo_url: url, caption: caption.trim() || null });
      if (e2) throw e2;
      onClose(true);
    } catch (e) { setErr((e as Error)?.message?.includes('Sign in') ? 'Sign in to check in.' : 'Could not post that. Try again.'); setBusy(false); }
  };

  const s = side;
  const k = img ? Math.max(s / img.naturalWidth, s / img.naturalHeight) * z : 1;
  return (
    <div className="ck-crop" role="dialog" aria-modal="true" aria-label="New check-in">
      <div className="ck-crop-top">
        <button type="button" className="ck-round" aria-label="Cancel" onClick={() => onClose(false)}><RIcon name="close-20" size={20} /></button>
        <span className="ck-title">New check-in</span>
        <span style={{ width: 40 }} />
      </div>
      <div ref={frame} className="ck-crop-frame" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
           onWheel={e => { const nz = Math.max(1, Math.min(4, z - e.deltaY * .002)); setZ(nz); setP(q => clamp(q, nz)); }}>
        {img && <img src={src} alt="" draggable={false} style={{ width: img.naturalWidth * k, height: img.naturalHeight * k, translate: `calc(-50% + ${p.x}px) calc(-50% + ${p.y}px)` }} />}
        <span className="ck-crop-grid" aria-hidden />
      </div>
      <p className="ck-crop-hint">Drag to move, pinch to zoom</p>
      <label className="ck-zoom">
        <span className="sr-only">Zoom</span>
        <input type="range" min={1} max={4} step={0.01} value={z} onChange={e => { const nz = Number(e.target.value); setZ(nz); setP(q => clamp(q, nz)); }} />
      </label>
      <input className="ck-caption" value={caption} maxLength={140} onChange={e => setCaption(e.target.value)} placeholder="Add a caption" aria-label="Caption" />
      {err && <p className="ck-err" role="alert">{err}</p>}
      <button type="button" className="ck-post" onClick={() => void post()} disabled={!img || busy} aria-busy={busy}>{busy ? 'Posting' : 'Check in'}</button>
    </div>
  );
}
