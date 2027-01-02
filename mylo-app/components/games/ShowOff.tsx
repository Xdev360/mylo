'use client';

import '@/styles/show-off.css';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useSession } from '@/lib/account/session';
import { savePicture } from '@/lib/core/picture';
import { useLook } from '@/lib/mylo';
import { uid, useMe, usePosts, type Post } from '@/lib/social';
import type { Pic, Shape } from '@/lib/games/picture';

/* When a game ends: a picture of it to keep, send or post. */
const P = { down: 'M12 3v12m0 0 5-5m-5 5-5-5M4 20h16', share: 'M12 15V3m0 0L7.500 7.500M12 3l4.500 4.500M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7', link: 'M10 13.500a4.500 4.500 0 0 0 6.400.400l3-3a4.500 4.500 0 0 0-6.400-6.400l-1.500 1.500M14 10.500a4.500 4.500 0 0 0-6.400-.400l-3 3a4.500 4.500 0 0 0 6.400 6.400l1.500-1.500', x: 'M18 6 6 18M6 6l12 12', vibe: 'M20.800 4.600a5.500 5.500 0 0 0-7.800 0L12 5.700l-1-1.100a5.500 5.500 0 0 0-7.800 7.800l1 1L12 21l7.800-7.600 1-1a5.500 5.500 0 0 0 0-7.800Z' };
const Ic = ({ d, s = 24 }: { d: string; s?: number }) => <svg viewBox="0 0 24 24" width={s} height={s} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>;

export default function ShowOff({ pic, className = 'ax-btn ax-btn-soft', label = 'Show everyone' }: { pic: Pic; className?: string; label?: string }) {
  const [open, setOpen] = useState(false);
  return <><button type="button" className={className} onClick={() => setOpen(true)}>{label}</button>{open && createPortal(<Studio pic={pic} onClose={() => setOpen(false)} />, document.body)}</>;
}

function Studio({ pic, onClose }: { pic: Pic; onClose: () => void }) {
  const { user } = useSession(), [look] = useLook(), me = useMe(), [, setPosts] = usePosts();
  const [shape, setShape] = useState<Shape>('story'), [url, setUrl] = useState(''), [note, setNote] = useState(''), [posted, setPosted] = useState(false);
  const made = useRef<HTMLCanvasElement | null>(null), blob = useRef<Blob | null>(null), panel = useRef<HTMLDivElement>(null), fixed = useRef(pic);
  useEffect(() => {
    let on = true, mine = ''; setUrl('');
    void import('@/lib/games/picture').then(async m => { const c = await m.drawPic(fixed.current, shape, look), b = await m.asBlob(c); if (!on) return; made.current = c; blob.current = b; mine = URL.createObjectURL(b); setUrl(mine); }).catch(() => { if (on) setNote('The picture did not draw. Try again'); });
    return () => { on = false; if (mine) URL.revokeObjectURL(mine); };
  }, [shape, look]);
  useEffect(() => { const was = document.activeElement as HTMLElement | null; panel.current?.focus(); const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); }; window.addEventListener('keydown', k); return () => { window.removeEventListener('keydown', k); was?.focus?.(); }; }, [onClose]);
  const link = `${window.location.origin}/play?game=${pic.game}`, name = `mylo-${pic.game}-${shape}.png`, tell = (t: string) => { setNote(t); setTimeout(() => setNote(n => (n === t ? '' : n)), 2600); };
  const save = async () => { if (!blob.current) return; const r = await savePicture(blob.current, name); if (r !== 'closed') tell(r === 'saved' ? 'Saved' : 'Done'); };
  const share = async () => { if (!blob.current) return; const f = new File([blob.current], name, { type: 'image/png' }); try { if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f], text: `${pic.title} Play me: ${link}` }); return; } if (navigator.share) { await navigator.share({ text: pic.title, url: link }); return; } } catch (e) { if ((e as Error).name === 'AbortError') return; } await save(); };
  const copy = async () => { try { await navigator.clipboard.writeText(link); tell('Play link copied'); } catch { tell(link); } };
  const post = () => { if (!made.current || posted) return; const p: Post = { id: uid(), kind: 'photo', by: me, at: Date.now(), audience: 'Friends', text: pic.title, photos: [made.current.toDataURL('image/jpeg', .9)], crop: 'Original', play: pic.game, reactions: {}, comments: [], reposts: [] }; if (setPosts(l => [p, ...l])) { setPosted(true); tell('On Vibe'); } else tell('This phone is full. Save the picture instead'); };
  const ready = !!url;
  return (
    <div ref={panel} className="so" role="dialog" aria-modal="true" aria-label="Show everyone" tabIndex={-1}>
      <header><button type="button" onClick={onClose} aria-label="Close"><Ic d={P.x} s={22} /></button><h2>Show everyone</h2><span /></header>
      <div className={`so-pic is-${shape}`}>{ready ? <img src={url} alt={`${pic.title}. ${pic.line}`} /> : <i aria-label="Drawing the picture" />}</div>
      <div className="so-seg" role="radiogroup" aria-label="Shape" data-at={shape}>{(['story', 'square'] as const).map(s => <button key={s} type="button" role="radio" aria-checked={shape === s} onClick={() => setShape(s)}>{s === 'story' ? 'Story' : 'Square'}</button>)}</div>
      <footer>
        <div className="so-row">
          <button type="button" disabled={!ready} onClick={() => void save()}><i><Ic d={P.down} /></i>Save</button>
          <button type="button" disabled={!ready} onClick={() => void share()}><i><Ic d={P.share} /></i>Share</button>
          <a href={`https://x.com/intent/post?text=${encodeURIComponent(pic.title)}&url=${encodeURIComponent(link)}`} target="_blank" rel="noopener noreferrer"><i><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden><path d="M18.200 2.300h3.300l-7.200 8.200L22.800 21.700h-6.600l-5.200-6.800-6 6.800H1.700l7.700-8.800L1.300 2.300H8l4.700 6.200zm-1.200 17.500h1.800L7.100 4.100h-2z" /></svg></i>X</a>
          <button type="button" onClick={() => void copy()}><i><Ic d={P.link} /></i>Play link</button>
        </div>
        {user && <button type="button" className="so-post" disabled={!ready || posted} onClick={post}>{posted ? 'Posted on Vibe' : 'Post on Vibe'}</button>}
        <p role="status">{note || 'Share opens Snapchat, Instagram, WhatsApp and the rest'}</p>
      </footer>
    </div>
  );
}
