'use client';
import MyloFace from '@/components/mylo/MyloFace';
import { MYLO_ID, faceOf } from '@/lib/rooms/remote';
import { useLinger } from '@/lib/core/linger';
import { useSeen } from '@/lib/core/seen';
import { DEFAULT_LOOK, type Look } from '@/lib/mylo';
import Mylo from '@/components/mylo/Mylo';
import { useHydrated } from '@/lib/core/local';

import Link from 'next/link';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Icon from '@/components/ui/Icon';
import Skeleton from '@/components/ui/Skeleton';
import StatusScreen from '@/components/ui/StatusScreen';
import { setNext } from '@/lib/account/signin';
import { COVER_COLOURS, ME, initial, sticker, tone, type Cover, type Member, type Room } from '@/lib/rooms';

/* Small pieces every rooms screen shares. */

export const RIcon = ({ name, size = 22, className = '' }: { name: string; size?: number; className?: string }) =>
  <Icon name={`rooms/${name}`} size={size} className={className} />;

/* Full-colour icons (the heart, the flame, the star): drawn as they are. */
export const ArtIcon = ({ name, size = 22 }: { name: string; size?: number }) =>
  <img src={`/figma/rooms/${name}.svg`} alt="" width={size} height={size} className="r-art-icon" />;

/* A face we only know is there (a room seen from outside): a plain disc, not a "?". */
export function Avatar({ name, size = 32, colour, ring = false, me = false, id }: { name: string; size?: number; colour?: string; ring?: boolean; me?: boolean; id?: string }) {
  const blank = !name.trim();
  // With an id: the person's own picture, a photo or their Mylo, when they set one.
  // Mylo speaks with the app icon.
  if (id === MYLO_ID) return <span className={`avatar r-avatar has-face is-mylo-ai${ring ? ' is-ring' : ''}`} style={{ width: size, height: size }}><img src="/icon-192.png?v=20261214" alt="" /></span>;
  const face = id || me ? faceOf(id ?? ME) : null;
  if (face?.photo || face?.look) return (
    <span className={`avatar r-avatar has-face${ring ? ' is-ring' : ''}`} style={{ width: size, height: size }}>
      {face.photo === 'mylo' || !face.photo ? <MyloFace look={face.look as Partial<Look> | null} /> : <img src={face.photo} alt="" />}
    </span>
  );
  return (
    <span className={`avatar r-avatar${ring ? ' is-ring' : ''}${blank ? ' is-blank' : ''}`}
          style={{ width: size, height: size, background: blank ? undefined : colour ?? (me ? '#2B3150' : tone(name)), fontSize: Math.round(size * 0.38) }}>
      {blank ? null : initial(name)}
    </span>
  );
}

/* Opening a room from a list grows it out of its row, and going back folds
   it into the same row (the view transition named r-open in rooms.css).
   The row being opened, and the room to fold back into, live here. */
const roomFx = { back: null as string | null };
const canMorph = () => typeof document !== 'undefined' && 'startViewTransition' in document && !matchMedia('(prefers-reduced-motion: reduce)').matches;
export function morphOpen(row: HTMLElement) {
  if (!canMorph() || matchMedia('(min-width: 1024px)').matches) return;
  document.querySelectorAll<HTMLElement>('[style*="r-open"]').forEach(el => { el.style.viewTransitionName = ''; });
  row.style.viewTransitionName = 'r-open';
  document.documentElement.dataset.nav = 'room';
  setTimeout(() => { if (document.documentElement.dataset.nav === 'room') document.documentElement.dataset.nav = 'push'; }, 900);
}
export function morphBack(roomId: string, chat: HTMLElement | null) {
  if (!canMorph() || !chat || matchMedia('(min-width: 1024px)').matches) return;
  roomFx.back = roomId;
  chat.style.viewTransitionName = 'r-open';
  document.documentElement.dataset.nav = 'room-back';
  // The history step stamps "pop" as it lands; this fold wins over it.
  window.addEventListener('popstate', () => { document.documentElement.dataset.nav = 'room-back'; }, { once: true });
  setTimeout(() => { roomFx.back = null; if (document.documentElement.dataset.nav === 'room-back') document.documentElement.dataset.nav = 'pop'; }, 900);
}

export function Avatars({ members, size = 24 }: { members: Member[]; size?: number }) {
  return (
    <span className="r-avatars">
      {members.slice(0, 4).map(m => <Avatar key={m.id} name={m.name} size={size} me={m.id === 'me'} ring id={m.id} />)}
    </span>
  );
}

/* Before a rooms screen has its data: the sign-in state when there is no
   account (rooms live on it), a retry when the server did not answer, and
   the chats skeleton while it loads. */
export function Gate({ signedOut, error, retry, className = 'screen on-desk' }: { signedOut?: boolean; error?: string | null; retry?: () => void; className?: string }) {
  if (signedOut) {
    return (
      <main className={`${className} r-gate`}>
        <span className="r-sent-disc"><img src="/figma/rooms/mylo-sent.svg" alt="" /></span>
        <h1 className="r-sent-title">Sign in to use rooms</h1>
        <p className="t-body c-2 r-center">Your rooms and chats live on your Mylo account.</p>
        <Link href="/signin" className="btn-primary r-bottom-btn" onClick={() => setNext(window.location.pathname + window.location.search)}>Sign in</Link>
      </main>
    );
  }
  if (error) return <main className={`${className} r-gate`}><StatusScreen kind="error" onRetry={retry} cover={false} /></main>;
  return <main className={`${className} r-gate is-loading`} aria-busy="true"><Skeleton variant="chats" /></main>;
}

/* A room's picture: a Mylo room, a photo, or a colour with its letter. */
export function CoverArt({ cover, name, className = '', letter = true }: { cover: Cover; name: string; className?: string; letter?: boolean }) {
  if (cover.kind === 'colour') {
    return (
      <span className={`r-cover is-colour ${className}`} style={{ '--c': cover.colour } as React.CSSProperties}>
        {letter && <span className="r-cover-letter">{initial(name)}</span>}
      </span>
    );
  }
  const src = cover.kind === 'scene' ? `/figma/rooms/scene-${cover.scene}.svg` : cover.src;
  const z = cover.zoom ?? 1;
  return (
    <span className={`r-cover ${className}`}>
      <img src={src} alt="" style={{ transform: `translate(${cover.x ?? 0}%, ${cover.y ?? 0}%) scale(${z})` }} />
    </span>
  );
}

/* The round room badge in a chat header (CT1, CT18): the room's letter on
   amber, as the frames draw it, or the photo when the admin set one. */
export function RoomBadge({ room, size = 40 }: { room: Room; size?: number }) {
  if (room.cover.kind === 'photo') {
    return <span className="r-badge has-art" style={{ width: size, height: size }}><CoverArt cover={room.cover} name={room.name} letter={false} /></span>;
  }
  return <span className="r-badge" style={{ width: size, height: size, fontSize: size * 0.4 }}>{initial(room.name)}</span>;
}

/* A room in a list (CT0 rows, DT5 rows): its letter on the room's colour, or
   its photo. Mylo rooms (scenes) are for the cards and the hero, not rows. */
/* The Testers room's gold badge, next to its name everywhere it shows. */
export function RoomSeal({ room, size = 16 }: { room: Pick<Room, 'name' | 'privateWith'>; size?: number }) {
  if (room.privateWith || room.name !== 'Testers') return null;
  return (
    <svg width={size} height={size} viewBox="0 0 22 22" role="img" aria-label="Official Mylo testers room" className="r-room-seal" style={{ flex: 'none' }}>
      <defs><linearGradient id="r-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#FFD75E" /><stop offset=".55" stopColor="#F2B01E" /><stop offset="1" stopColor="#D98E0B" /></linearGradient></defs>
      <path d="M11 0l2.888 2.108 3.575-.009 1.1 3.401 2.896 2.099L20.35 11l1.109 3.401-2.896 2.099-1.1 3.4-3.575-.008L11 22l-2.888-2.108-3.575.009-1.1-3.401L.541 14.401 1.65 11 .541 7.599 3.437 5.5l1.1-3.401 3.575.009L11 0z"
            fill="url(#r-gold)" stroke="#D98E0B" strokeWidth={0.8} strokeLinejoin="round" />
      <path d="M6.967 11.275l2.75 2.658 5.316-5.5" fill="none" stroke="#fff" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const roomColour = (room: Room) => room.cover.kind === 'colour' ? room.cover.colour : tone(room.name, COVER_COLOURS);
export function RoomTile({ room, className = '' }: { room: Room; className?: string }) {
  const cover: Cover = room.cover.kind === 'photo' ? room.cover : { kind: 'colour', colour: roomColour(room) };
  return <CoverArt cover={cover} name={room.name} className={className} />;
}

/* A sticker is the sender's own Mylo (their colour, outfit and extras)
   pulling the face of the feeling, with a few effects around it: hearts,
   tears from its eyes, z's, confetti, steam. Angry turns it red and queasy
   turns it green, arms and all. A full-body style look falls back to the
   drawn sticker. */
type Recipe = { eyes: string; mouth: string; bits?: string[]; tint?: { body: string; shade: string }; wave?: boolean; wear?: string };
const RECIPES: Record<string, Recipe> = {
  angry: { eyes: 'cross', mouth: 'teeth', bits: ['anger'], tint: { body: '#FF7A6B', shade: '#E2483A' } },
  love: { eyes: 'love', mouth: 'smile', bits: ['blush'] },
  sad: { eyes: 'sad', mouth: 'frown' },
  crying: { eyes: 'teary', mouth: 'wavy' },
  laughing: { eyes: 'happy', mouth: 'laugh', bits: ['blush'] },
  vomit: { eyes: 'closed', mouth: 'wavy', tint: { body: '#BDE7A1', shade: '#8CC86F' } },
  shocked: { eyes: 'wide', mouth: 'ooh' },
  cool: { eyes: 'cool', mouth: 'smirk', wear: 'shades' },
  sleepy: { eyes: 'sleepy', mouth: 'yawn' },
  party: { eyes: 'happy', mouth: 'beam', wear: 'party', bits: ['blush'] },
  proud: { eyes: 'closed', mouth: 'grin', bits: ['blush'] },
  thinking: { eyes: 'side', mouth: 'flat' },
  dizzy: { eyes: 'dizzy', mouth: 'wavy' },
  hi: { eyes: 'big', mouth: 'grin', wave: true, bits: ['blush'] },
  letsgo: { eyes: 'starry', mouth: 'laugh', wave: true },
  wink: { eyes: 'wink', mouth: 'tongue', bits: ['blush'] }
};
function myLookLocal(): Partial<Look> | null {
  try { return JSON.parse(localStorage.getItem('mylo.world.look.v1') ?? 'null'); } catch { return null; }
}
const FX: Record<string, number> = { love: 3, crying: 2, sad: 1, sleepy: 3, party: 6, proud: 4, thinking: 2, dizzy: 3, laughing: 3, letsgo: 3, angry: 3, shocked: 3, hi: 2, cool: 3, wink: 1, vomit: 2 };
export function StickerArt({ id, cell, who }: { id: string; cell: number; who?: string }) {
  const s = sticker(id);
  const mounted = useHydrated();
  const seen = useSeen();
  const raw = (!mounted ? null : !who || who === ME ? myLookLocal() : faceOf(who).look) as Partial<Look> | null;
  const look: Look = { ...DEFAULT_LOOK, ...(raw ?? {}) };
  const r = RECIPES[s.id] ?? RECIPES.hi;
  const w = Math.round(cell * 0.78);
  const fx = cell >= 80 && FX[s.id] ? (
    <span className="r-sticker-fx" aria-hidden>{Array.from({ length: FX[s.id] }, (_, i) => <i key={i} style={{ '--k': i } as React.CSSProperties} />)}</span>
  ) : null;
  if (look.style) {
    const w2 = Math.round(s.size * cell / 120);
    return (
      <span ref={seen} className={`r-sticker is-${s.id}`} style={{ width: cell, height: cell }}>
        <img src={`/figma/rooms/sticker-${s.id}.svg`} alt={s.label} width={w2} height={w2} draggable={false} />{fx}
      </span>
    );
  }
  const face: Look = { ...look, eyes: r.eyes, mouth: r.mouth, bits: r.bits ?? [], extras: r.wear ? [...look.extras.filter(e => e !== r.wear), r.wear] : look.extras };
  return (
    <span ref={seen} className={`r-sticker is-${s.id} is-mylo`} style={{ width: cell, height: cell }} role="img" aria-label={s.label}>
      <span className={`r-sticker-mylo${r.wave ? ' is-wave' : ''}`} style={{ width: w, height: w * 1.2 }}>
        <Mylo look={face} tint={r.tint} shadow={false} />
        {fx}
      </span>
    </span>
  );
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} className={`r-toggle${on ? ' is-on' : ''}`} onClick={() => onChange(!on)}>
      <span />
    </button>
  );
}

/* A bottom sheet without the title row, for CT10, CT14 and CT21: grabber,
   then the content. Same layer, dim and motion as Sheet. */
export function BareSheet({ open, onClose, label, children, className = '' }: { open: boolean; onClose: () => void; label: string; children: React.ReactNode; className?: string }) {
  const [drag, setDrag] = useState(0);
  const there = useLinger(open);
  const start = useRef<number | null>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);
  return (
    <div className={`sheet-root${open ? ' is-open' : ''}`} aria-hidden={!open} inert={!open}>
      <button type="button" className="scrim" aria-label="Close" onClick={onClose} tabIndex={-1} />
      <div role="dialog" aria-modal="true" aria-label={label} className={`sheet r-bare ${className}`}
           style={drag ? { translate: `0 ${drag}px`, transition: 'none' } : undefined}>
        <div className="r-bare-grab"
             onPointerDown={e => { start.current = e.clientY; (e.target as Element).setPointerCapture?.(e.pointerId); }}
             onPointerMove={e => { if (start.current !== null) setDrag(Math.max(0, e.clientY - start.current)); }}
             onPointerUp={() => { if (drag > 90) onClose(); start.current = null; setDrag(0); }}>
          <span />
        </div>
        {there ? children : null}
      </div>
    </div>
  );
}

/* A short line that floats up and goes, for "Copied" and the like. */
export function useToast() {
  const [text, setText] = useState<string | null>(null);
  const t = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = (s: string) => { setText(s); if (t.current) clearTimeout(t.current); t.current = setTimeout(() => setText(null), 2200); };
  const node = <div className={`r-toast${text ? ' is-on' : ''}`} role="status" aria-live="polite">{text}</div>;
  return [node, show] as const;
}

const mq = '(min-width: 1024px)';
export function useDesk() {
  return useSyncExternalStore(
    cb => { const m = matchMedia(mq); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb); },
    () => matchMedia(mq).matches,
    () => false
  );
}

/* A row in a settings list: icon box, label, value, chevron. */
export function Row({ icon, label, sub, value, href, onClick, danger, right, tile = 'box' }: {
  icon: string; label: string; sub?: string; value?: string; href?: string; onClick?: () => void; danger?: boolean; right?: React.ReactNode; tile?: 'box' | 'plain';
}) {
  const inner = (
    <>
      <span className={tile === 'box' ? 'r-row-box' : 'r-row-plain'}><RIcon name={icon} size={tile === 'box' ? 24 : 22} /></span>
      <span className="r-row-text"><span className="r-row-label">{label}</span>{sub && <span className="t-caption c-2">{sub}</span>}</span>
      {value && <span className="r-row-value">{value}</span>}
      {right ?? ((href || onClick) && !danger ? <RIcon name="chev" size={22} className="r-row-chev" /> : null)}
    </>
  );
  const cls = `r-row${danger ? ' is-danger' : ''}`;
  if (href) return <Link className={cls} href={href}>{inner}</Link>;
  if (onClick) return <button type="button" className={cls} onClick={onClick}>{inner}</button>;
  return <div className={cls}>{inner}</div>;
}

/* A settings group that folds: tap its heading to open or close it. */
export function Fold({ title, open: first = false, children }: { title: string; open?: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(first);
  return (
    <section className={`r-fold${open ? ' is-open' : ''}`}>
      <button type="button" className="r-fold-head" aria-expanded={open} onClick={() => setOpen(o => !o)}>
        <span>{title}</span><RIcon name="chev" size={20} className="r-fold-chev" />
      </button>
      <div className="r-fold-body"><div>{children}</div></div>
    </section>
  );
}

/* Someone's picture, big: tap a profile picture to see it full size. */
export function PhotoPreview({ id, name, open, onClose, photo, look }: { id: string; name: string; open: boolean; onClose: () => void; photo?: string | null; look?: Record<string, unknown> | null }) {
  const known = faceOf(id);
  const face = photo !== undefined ? { photo, look: look ?? null } : known;
  if (!open) return null;
  return (
    <div className="r-photo-scrim" role="dialog" aria-modal="true" aria-label={`${name}'s picture`} onClick={onClose}
         onKeyDown={e => { if (e.key === 'Escape') onClose(); }}>
      <button type="button" className="r-photo-close" aria-label="Close" onClick={onClose}><RIcon name="close-20" size={20} /></button>
      <div className="r-photo-frame" onClick={e => e.stopPropagation()}>
        {face.photo && face.photo !== 'mylo'
          ? <img src={face.photo} alt={`${name}'s picture`} />
          : face.photo === 'mylo'
            ? <MyloFace look={face.look as Partial<Look> | null} />
            : <span className="r-photo-initial" style={{ background: tone(name) }}>{initial(name)}</span>}
      </div>
      <p className="r-photo-name">{name}</p>
    </div>
  );
}
