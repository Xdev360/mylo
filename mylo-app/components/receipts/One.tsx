'use client';

import '@/styles/receipts.css';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import ScreenHeader from '@/components/ui/ScreenHeader';
import Sheet from '@/components/ui/Sheet';
import { RoomBadge } from '@/components/rooms/ui';
import { savePicture } from '@/lib/core/picture';
import { receiptOf, spanOf, useReceiptData, type Kind, type Receipt } from '@/lib/goals/receipts';
import { errText, msgs, useRooms } from '@/lib/rooms';
import { fileToDataUrl, uid, useMe, usePosts } from '@/lib/social';
import { useSession } from '@/lib/account/session';
import { EASE, calm, tap } from '@/lib/core/spring';
import { BACKDROPS, poster } from './draw';
import { Paper, useKit } from './Paper';

/* One receipt: it prints, you tear it off, then you choose what happens to it
   (Figma "App · 1 Day done" and "App · 3 Share"). */
const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
const Ico = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" width="22" height="22" {...P} aria-hidden><path d={d} /></svg>;
const SAVE = 'M12 4v11m0 0 4-4m-4 4-4-4M5 20h14', UP = 'M12 15V4m0 0 4 4m-4-4L8 8M5 12v7h14v-7', HEART = 'M19 14c1.500-1.500 3-3.200 3-5.500A5.500 5.500 0 0 0 16.500 3c-1.800 0-3 .5-4.500 2-1.500-1.500-2.700-2-4.500-2A5.500 5.500 0 0 0 2 8.500c0 2.300 1.500 4 3 5.500l7 7Z', CHAT = 'M7.900 20A9 9 0 1 0 4 16.100L2 22Z';
const NAMES = ['White', 'Black', 'Blue', 'Green', 'Purple', 'Yellow', 'Red'];

const line = (r: Receipt) => r.kind !== 'day' ? 'Your receipt is printing.' : r.stamp ? 'All done. Your receipt is printing.' : 'Your receipt is printing.';

export default function OneReceipt({ kind, id }: { kind: Kind; id: string }) {
  const data = useReceiptData();
  const router = useRouter();
  const [open, setOpen] = useState(false), [ready, setReady] = useState(false), [hide, setHide] = useState(false), [bg, setBg] = useState(BACKDROPS[0]);
  const [pick, setPick] = useState(false), [busy, setBusy] = useState(false), [note, setNote] = useState('');
  const kit = useKit(hide), plain = useKit(false);
  // Kept from when the page opened: a tick arriving from another phone must
  // not start the printer again halfway.
  const fresh = useMemo(() => (data ? receiptOf(data, kind, id) : null), [data, kind, id]);
  const [r, setR] = useState<Receipt | null>(null);
  if (!r && fresh) setR(fresh);
  const wrap = useRef<HTMLDivElement>(null);
  const { user } = useSession();
  const { rooms: mine, privates } = useRooms();
  const me = useMe();
  const [, setPosts] = usePosts();

  // The full size picture is made as soon as Share opens, so the phone's share
  // sheet answers the tap at once instead of waiting for it to be drawn.
  const made = useRef<{ key: string; blob: Promise<Blob | null> } | null>(null);
  const key = r && kit ? `${r.name}|${bg}|${hide}` : '';
  const blob = () => {
    if (!r || !kit) return Promise.resolve(null);
    if (made.current?.key !== key) made.current = { key, blob: new Promise<Blob | null>(ok => poster(r, kit, bg).toBlob(ok, 'image/png')) };
    return made.current.blob;
  };
  useEffect(() => { if (!open || !key) return; const t = setTimeout(() => void blob(), 260); return () => clearTimeout(t); }, [open, key]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!data) return <main className="screen on-desk" aria-busy="true" />;
  if (!r) return <main className="screen on-desk rc"><ScreenHeader title="Receipt" fallback="/receipts" /><p className="rc-none">{spanOf(kind, id) ? 'Nothing was ticked then, so there is no receipt.' : 'This receipt does not exist.'}</p></main>;

  const tear = async () => {
    tap(18); const el = wrap.current;
    if (el && !calm()) await el.animate([{ transform: 'none' }, { transform: 'translateY(9px) rotate(-1.200deg)', offset: .3, easing: 'cubic-bezier(.4,0,1,1)' }, { transform: 'translateY(70px) rotate(5deg) scale(.96)', opacity: .0 }], { duration: 420, easing: EASE.standard }).finished.catch(() => {});
    setOpen(true); window.scrollTo({ top: 0 });
  };
  const run = async (f: () => Promise<string | void>) => { if (busy) return; setBusy(true); setNote(''); try { const m = await f(); if (m) setNote(m); } catch (e) { if ((e as Error).name !== 'AbortError') setNote(errText(e)); } finally { setBusy(false); } };
  const asPhoto = async () => { const b = await blob(); if (!b) { made.current = null; throw new Error('The picture could not be made. Try again.'); } return b; };
  // Posted inside Mylo: big enough that every line on the paper can be read.
  const asPost = async () => fileToDataUrl(new File([await asPhoto()], 'r.png', { type: 'image/png' }), 2160, .92);
  const save = () => run(async () => { const how = await savePicture(await asPhoto(), `${r.name}.png`, r.title); return how === 'saved' ? 'Saved' : undefined; });
  const more = () => run(async () => { const b = await asPhoto(), file = new File([b], `${r.name}.png`, { type: 'image/png' }); if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: r.title }); else { await savePicture(b, file.name, r.title); return 'Saved'; } });
  const vibe = () => run(async () => {
    const src = await asPost(), pid = uid();
    const ok = setPosts(all => [{ id: pid, by: me, at: Date.now(), audience: 'Friends', reactions: {}, comments: [], reposts: [], kind: 'photo', text: '', photos: [src], filter: 'Normal', crop: 'Original' }, ...all]);
    if (!ok) return 'There is no room left on this device for this post.'; router.push(`/feed?posting=${pid}`);
  });
  const send = (room: string) => run(async () => {
    setPick(false); const src = await asPost();
    await msgs.send(room, { kind: 'photo', photo: { src, once: false, openedBy: [] } }); router.push(`/chats/${room}`);
  });

  if (open) return (
    <main className="screen on-desk rc rc-share no-tabs">
      <header className="screen-header"><button type="button" className="back-btn" aria-label="Close" onClick={() => { setOpen(false); setReady(true); }}><Ico d="M18 6 6 18M6 6l12 12" /></button><h1 className="screen-header-title">Share</h1></header>
      <div className="rc-stage" style={{ background: bg === '#FFFFFF' ? undefined : bg }}><Paper r={r} kit={kit} className="is-small" /></div>
      <p className="rc-label" id="rc-bg">Background</p>
      <div className="rc-dots" role="radiogroup" aria-labelledby="rc-bg">{BACKDROPS.map((c, i) => <button key={c} type="button" role="radio" aria-checked={bg === c} aria-label={NAMES[i]} style={{ background: c }} onClick={() => { tap(); setBg(c); }} />)}</div>
      {r.lines.some(l => l.task) || (r.kind === 'week' && r.foot.small === 'is what you did most') ? <button type="button" role="switch" aria-checked={hide} className="rc-hide" onClick={() => { tap(); setHide(h => !h); }}><span><b>Hide task names</b><small>Shows only the count</small></span><i /></button> : null}
      <div className="rc-acts" aria-busy={busy}>
        <button type="button" className="is-main" onClick={save} disabled={busy || !kit}><i><Ico d={SAVE} /></i>Save</button>
        {user && <button type="button" onClick={vibe} disabled={busy || !kit}><i><Ico d={HEART} /></i>Vibe</button>}
        {user && <button type="button" onClick={() => setPick(true)} disabled={busy || !kit}><i><Ico d={CHAT} /></i>A room</button>}
        <button type="button" onClick={more} disabled={busy || !kit}><i><Ico d={UP} /></i>Story</button>
      </div>
      <p className="rc-note" role="status">{note}</p>
      <Sheet open={pick} onClose={() => setPick(false)} title="Send it to">
        <div className="rc-rooms">{[...mine, ...privates].map(x => <button key={x.id} type="button" onClick={() => send(x.id)}><RoomBadge room={x} size={44} /><span>{x.name}</span></button>)}{!mine.length && !privates.length && <p className="rc-none">You are not in a room yet.</p>}</div>
      </Sheet>
    </main>
  );

  return (
    <main className="screen on-desk rc rc-print no-tabs">
      <ScreenHeader title="" fallback="/receipts" />
      <h1 className="rc-h">{r.kind === 'day' ? 'That’s the day' : r.kind === 'week' ? 'That’s the week' : r.kind === 'month' ? 'That’s the month' : r.kind === 'quarter' ? 'That’s the quarter' : 'That’s the year'}</h1>
      <p className="rc-sub" aria-live="polite"><span key={String(ready)}>{ready ? 'Tear it off and keep it.' : line(r)}</span></p>
      <div className={`rc-machine${ready ? ' is-done' : ''}`}>
        <span className="rc-slot"><i /></span>
        <div className="rc-feed" ref={wrap}><Paper r={r} kit={plain} print={!ready} onDone={() => setReady(true)} /></div>
      </div>
      <div className={`rc-foot${ready ? ' is-on' : ''}`}><button type="button" className="btn-primary" onClick={() => (ready ? void tear() : setReady(true))}>{ready ? 'Tear it off' : 'Skip'}</button></div>
    </main>
  );
}
