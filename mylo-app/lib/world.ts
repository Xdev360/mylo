'use client';

import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';
import { useLocal } from './local';
import { iso, todayIso } from './dates';
import type { Item } from './store';
import { EYES, MOUTHS, SKINS } from './mylo-parts';

/* Mylo's world: the saved look, the house, the egg and pet, walks, photos
   and the app theme. Everything is the person's own and starts empty; keys,
   levels and chests are the server's to give, so nobody has any yet. */

export const KEYS = {
  look: 'mylo.world.look.v1',
  theme: 'mylo.world.theme.v1',
  mode: 'mylo.world.mode.v1',
  chatTheme: 'mylo.world.chat-theme.v1',
  egg: 'mylo.world.egg.v1',
  house: 'mylo.world.house.v1',
  walks: 'mylo.world.walks.v1',
  photos: 'mylo.world.photos.v1',
  visits: 'mylo.world.visits.v1'
} as const;

/* ── The look ──────────────────────────────────────────────────────────── */

export * from './world-data';
import type { Face, Look } from './world-data';
import { COLOURS, FACES, OUTFITS, EXTRAS, DEFAULT_LOOK } from './world-data';

export function useLook() {
  const [look, setLook] = useLocal<Look>(KEYS.look, DEFAULT_LOOK);
  // The same object until the look really changes, so drawings are not redone on every render.
  const full = useMemo(() => ({ ...DEFAULT_LOOK, ...look }), [look]);
  return [full, setLook] as const;
}

const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];
export function shuffleLook(look: Look): Look {
  const outfit = pick(OUTFITS.filter(o => !o?.locked));
  const extras = EXTRAS.filter(e => !e.locked && e.id !== outfit?.id);
  return {
    ...look,
    colour: pick(COLOURS.filter(c => !c.locked)).id,
    face: pick([...FACES]),
    // Half the time an animal skin, and sometimes a face built from parts (free ones only).
    skin: Math.random() < 0.5 ? pick(SKINS.filter(k => k.level === 0)).id : null,
    ...(Math.random() < 0.5
      ? { eyes: pick(EYES.filter(e => e.level === 0)).id, mouth: pick(MOUTHS.filter(m => m.level === 0)).id, bits: Math.random() < 0.7 ? ['blush'] : [] }
      : { eyes: null, mouth: null }),
    outfit: outfit?.id ?? null,
    extras: Math.random() < 0.5 ? [pick(extras).id] : [],
    style: null
  };
}

/* ── App theme (T3) ────────────────────────────────────────────────────
   A theme is a style (Classic, Web, Petals ...) worn in light or dark.
   The style is stamped as data-theme, the light or dark as data-mode, on
   <html>; Auto follows the phone and changes with it. Classic keeps its old
   stamps (data-theme="light"/"dark", none when following the phone). */
export const APP_STYLES = ['classic', 'web', 'doomsday', 'blush', 'gym', 'study', 'ocean', 'petals', 'fireflies', 'rain', 'snow', 'autumn', 'candle', 'winter', 'summer', 'beach', 'forest', 'spring'] as const;
export type StyleId = typeof APP_STYLES[number];
export type Mode = 'system' | 'light' | 'dark';
/* Old saves held 'light', 'dark' or 'system' in the theme key. */
export function readTheme(): { style: StyleId; mode: Mode } {
  let style: StyleId = 'classic', mode: Mode = 'system';
  try {
    const t = JSON.parse(localStorage.getItem(KEYS.theme) ?? 'null');
    const m = JSON.parse(localStorage.getItem(KEYS.mode) ?? 'null');
    if ((APP_STYLES as readonly string[]).includes(t)) style = t;
    if (t === 'light' || t === 'dark') mode = t;
    if (m === 'light' || m === 'dark' || m === 'system') mode = m;
  } catch { /* storage blocked */ }
  return { style, mode };
}
const phoneDark = () => typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches;
export function stampTheme(style: StyleId, mode: Mode) {
  const root = document.documentElement;
  const dark = mode === 'dark' || (mode === 'system' && phoneDark());
  root.dataset.mode = dark ? 'dark' : 'light';
  if (style === 'classic') { if (mode === 'system') delete root.dataset.theme; else root.dataset.theme = mode; }
  else root.dataset.theme = style;
}
export function useTheme() {
  const [stored, setStored] = useLocal<string>(KEYS.theme, 'classic');
  const [modeStored, setModeStored] = useLocal<Mode | null>(KEYS.mode, null);
  const style: StyleId = (APP_STYLES as readonly string[]).includes(stored) ? (stored as StyleId) : 'classic';
  const mode: Mode = modeStored ?? (stored === 'light' || stored === 'dark' ? stored : 'system');
  const setStyle = useCallback((x: StyleId) => { setStored(x); setModeStored(mode); stampTheme(x, mode); }, [setStored, setModeStored, mode]);
  const setMode = useCallback((m: Mode) => { setModeStored(m); setStored(style); stampTheme(style, m); }, [setModeStored, setStored, style]);
  return { style, mode, setStyle, setMode };
}
/* Keeps the stamps right on every screen, and follows the phone in Auto. */
export function useStampedTheme() {
  useEffect(() => {
    const apply = () => { const t = readTheme(); stampTheme(t.style, t.mode); };
    apply();
    const m = window.matchMedia('(prefers-color-scheme: dark)');
    m.addEventListener('change', apply);
    window.addEventListener('storage', apply);
    return () => { m.removeEventListener('change', apply); window.removeEventListener('storage', apply); };
  }, []);
}
const media = () => window.matchMedia('(prefers-color-scheme: dark)');
export function usePhoneIsDark() {
  return useSyncExternalStore(
    cb => { const m = media(); m.addEventListener('change', cb); return () => m.removeEventListener('change', cb); },
    () => media().matches, () => false
  );
}

/* ── Egg and pet (EG1, EG2, PT2) ───────────────────────────────────────── */

export type Egg = { foundOn: string | null; named?: string };
export const HATCH_DAYS = 5;
/* Active days are days something got ticked, from the day the egg was kept
   warm. Missed days pause it; they never take a day back. */
export function activeDays(items: Item[], since: string | null) {
  if (!since) return { days: 0, today: false };
  const days = new Set(items.filter(i => i.done && i.doneAt).map(i => iso(new Date(i.doneAt!))).filter(d => d >= since));
  return { days: days.size, today: days.has(todayIso()) };
}

/* ── House (H1 to H7) ──────────────────────────────────────────────────── */

export type RoomId = 'bedroom' | 'photo' | 'kitchen' | 'living' | 'gym' | 'garden';
export const ROOMS: { id: RoomId; label: string; art: string; sub: string }[] = [
  { id: 'bedroom', label: 'Bedroom', art: 'bedroom', sub: 'Sleep streak' },
  { id: 'photo', label: 'Photo studio', art: 'photo-locked', sub: 'Shared win needed' },
  { id: 'kitchen', label: 'Kitchen', art: 'kitchen', sub: 'Cook together' },
  { id: 'living', label: 'Living room', art: 'living-day', sub: 'Treats to claim' },
  { id: 'gym', label: 'Gym', art: 'gym', sub: 'Workout day' },
  { id: 'garden', label: 'Garden', art: 'garden', sub: 'Walk 20 min' }
];
export const ROOM_STYLES = [
  { id: 'classic', label: 'Classic', art: 'bedroom' },
  { id: 'cozy', label: 'Cozy pink', short: 'Cozy', art: 'cozy', pitch: 'Pink walls, fairy lights and a teddy for Mylo.', keys: 1 },
  { id: 'gamer', label: 'Gamer', short: 'Gamer', art: 'gamer', keys: 1 },
  { id: 'summer', label: 'Summer', art: 'beach', season: true }
] as const;
export type House = { here: RoomId; bedroom: string; owned: string[]; flipped: boolean; keys: number; treats: { id: string; title: string; at: string }[] };
export const DEFAULT_HOUSE: House = { here: 'bedroom', bedroom: 'classic', owned: ['classic'], flipped: false, keys: 0, treats: [] };
export function useHouse() {
  const [house, setHouse] = useLocal<House>(KEYS.house, DEFAULT_HOUSE);
  return [{ ...DEFAULT_HOUSE, ...house }, setHouse] as const;
}
export const roomArt = (house: House, id: RoomId) =>
  id === 'bedroom' ? (ROOM_STYLES.find(s => s.id === house.bedroom)?.art ?? 'bedroom') : ROOMS.find(r => r.id === id)!.art;

/* Furniture in H5. Owned pieces came with the room; the others say how
   they are earned. */
export const DECOR: Record<string, { id: string; label: string; icon: string; tint: string; color: string; owned?: boolean; need?: string }[]> = {
  Furniture: [
    { id: 'bed', label: 'Bed', icon: 'home', tint: 'var(--tint-amber)', color: 'var(--amber)', owned: true },
    { id: 'beanbag', label: 'Bean bag', icon: 'circle', tint: 'var(--w-tint-purple)', color: '#7A5CD9', owned: true },
    { id: 'bookshelf', label: 'Bookshelf', icon: 'book', tint: 'var(--tint-blue)', color: 'var(--blue)', owned: true },
    { id: 'neon', label: 'Neon sign', icon: 'sparkle', tint: 'var(--tint-red)', color: 'var(--red)', need: 'Badge: 7 days' },
    { id: 'fairy', label: 'Fairy lights', icon: 'sun', tint: 'var(--tint-amber)', color: 'var(--amber)', need: 'Level Kindle' },
    { id: 'arcade', label: 'Arcade', icon: 'games', tint: 'var(--tint-green)', color: 'var(--green)', need: '1 key' }
  ],
  Walls: [], Floor: [], Lights: [], Plants: []
};

/* ── Garden walks (H4) ─────────────────────────────────────────────────── */

export type Walks = { days: Record<string, number>; startedAt: string | null };
export const WALK_GOAL = 20;
export function useWalks() {
  const [walks, setWalks] = useLocal<Walks>(KEYS.walks, { days: {}, startedAt: null });
  return [walks, setWalks] as const;
}

/* ── Photos (PH1 to PH5) ───────────────────────────────────────────────── */

export const PHOTO_BGS = [
  { id: 'bedroom', label: 'Your bedroom', art: 'bedroom' },
  { id: 'gym', label: 'Gym', art: 'gym' },
  { id: 'studio', label: 'Studio', art: 'studio' },
  { id: 'garden', label: 'Garden', art: 'garden' },
  { id: 'summer', label: 'Summer', art: 'beach' }
] as const;
export const POSES = ['Side by side', 'Lean in', 'Jump', 'Silly'] as const;
export const MOODS: { label: string; face: Face }[] = [
  { label: 'Excited', face: 'laugh' }, { label: 'Happy', face: 'happy' }, { label: 'Proud', face: 'proud' }, { label: 'Love', face: 'love' }
];
export type Photo = { id: string; bg: string; pose: string; face: Face; look: Look; at: string; title: string; frame: string };
export function usePhotos() {
  return useLocal<Photo[]>(KEYS.photos, []);
}

/* ── Visits (K1 to K8) ─────────────────────────────────────────────────── */

/* A visit needs a friend on the other side. Friends come from the social
   area and the server; until there are some, every list here is empty. */
export type Visit = {
  id: string; friend: string; status: 'knocking' | 'invited' | 'over' | 'ended';
  activity: string; when: string; startedAt?: string; endedAt?: string; messages: number; note?: string;
  /* The other person's account id, when the visit came from a real invite. */
  friendId?: string; host?: boolean;
};
export function useVisits() {
  return useLocal<Visit[]>(KEYS.visits, []);
}
export const ACTIVITIES = [
  { id: 'movie', label: 'Movie night', room: 'living' as RoomId, art: 'living-night-photo' },
  { id: 'study', label: 'Study together', room: 'bedroom' as RoomId, art: 'bedroom' },
  { id: 'workout', label: 'Workout', room: 'gym' as RoomId, art: 'gym' },
  { id: 'chill', label: 'Chill outside', room: 'garden' as RoomId, art: 'garden' },
  { id: 'decorate', label: 'Decorate together', room: 'bedroom' as RoomId, art: 'bedroom' },
  { id: 'hang', label: 'Hang out', room: 'living' as RoomId, art: 'living-night' }
];
