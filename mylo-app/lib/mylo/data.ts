/* Mylo's look data with no client code, so the server can draw a
   person's Mylo too (emails, link cards). lib/mylo/index.ts re-exports it. */

export type Colour = { id: string; label: string; body: string; shade: string; locked?: boolean };
export const COLOURS: Colour[] = [
  { id: 'cloud', label: 'Cloud', body: '#FFFFFF', shade: '#E5E8F0' },
  { id: 'peach', label: 'Peach', body: '#FFE0D1', shade: '#F2B79F' },
  { id: 'butter', label: 'Butter', body: '#FFF2C2', shade: '#EED58A' },
  { id: 'mint', label: 'Mint', body: '#D6F5E8', shade: '#A9DFC8' },
  { id: 'sky', label: 'Sky', body: '#D8E9FF', shade: '#A9C8F2' },
  { id: 'lilac', label: 'Lilac', body: '#E9E0FF', shade: '#C3B2F2' },
  { id: 'blush', label: 'Blush', body: '#FFDCE8', shade: '#F2A9C3' },
  { id: 'sage', label: 'Sage', body: '#E3ECD3', shade: '#BCCB9F' },
  { id: 'sand', label: 'Sand', body: '#F3E7D7', shade: '#D9C2A3' },
  { id: 'gold', label: 'Gold', body: '#FFE9A8', shade: '#E8B84A', locked: true }
];

/* The twelve expressions of the "Mylo" component set, in M2's order. */
export const FACES = ['smile', 'happy', 'laugh', 'wink', 'love', 'starry', 'wow', 'calm', 'focused', 'proud', 'sleepy', 'sad'] as const;
export type Face = typeof FACES[number];

/* "Mylo/Outfit" pieces: each drawn on Mylo's 300 x 360 box, some reaching
   past its top or right edge (w, h are their own drawing's size). */
export const WEAR: Record<string, { w: number; h: number }> = {
  beanie: { w: 300, h: 360 }, bow: { w: 300, h: 360 }, builder: { w: 300, h: 360 }, cap: { w: 307, h: 360 },
  chef: { w: 300, h: 376 }, crown: { w: 300, h: 360 }, flowers: { w: 300, h: 360 }, glasses: { w: 300, h: 360 },
  graduate: { w: 300, h: 360 }, headphones: { w: 300, h: 360 }, nightcap: { w: 306, h: 360 }, party: { w: 300, h: 405 },
  scarf: { w: 300, h: 360 }, shades: { w: 300, h: 360 }, sporty: { w: 300, h: 360 }, wizard: { w: 316, h: 460 }
};
export type Piece = { id: string; label: string; locked?: boolean };
/* M3, in order; the first tile is Mylo with nothing on. */
export const OUTFITS: (Piece | null)[] = [
  null,
  { id: 'beanie', label: 'Beanie' }, { id: 'cap', label: 'Cap' }, { id: 'headphones', label: 'Headphones' },
  { id: 'chef', label: 'Chef' }, { id: 'builder', label: 'Builder' }, { id: 'sporty', label: 'Sporty' },
  { id: 'party', label: 'Party' }, { id: 'graduate', label: 'Graduate', locked: true }, { id: 'nightcap', label: 'Nightcap' },
  { id: 'wizard', label: 'Wizard', locked: true }, { id: 'crown', label: 'Crown', locked: true }
];
/* M4: glasses, scarves, flowers. More than one can be on. */
export const EXTRAS: Piece[] = [
  { id: 'glasses', label: 'Glasses' }, { id: 'shades', label: 'Shades' }, { id: 'scarf', label: 'Scarf' },
  { id: 'bow', label: 'Bow' }, { id: 'flowers', label: 'Flowers' }, { id: 'headphones', label: 'Headphones' },
  { id: 'party', label: 'Party', locked: true }, { id: 'crown', label: 'Crown', locked: true }
];
/* M5's stage backgrounds. */
export const SCENES = [
  { id: 'cloud', label: 'Cloud', from: '#ECECF1', to: '#F5F5F7' },
  { id: 'dawn', label: 'Dawn', from: '#FDF3EC', to: '#FFE9DD' },
  { id: 'mint', label: 'Mint', from: '#F1FBF6', to: '#DDF5EA' },
  { id: 'sky', label: 'Sky', from: '#F1F7FF', to: '#DCEBFF' },
  { id: 'dusk', label: 'Dusk', from: '#F7F3FF', to: '#E9E1FF' },
  { id: 'night', label: 'Night', from: '#2B2B3D', to: '#1C1C27' }
] as const;

/* Mylo style (MS1, MS2, MS4). Rarity sets the dot and the collection shelf. */
export type Rarity = 'common' | 'rare' | 'epic' | 'legendary' | 'special';
export const RARITY: Record<Rarity, { label: string; color: string }> = {
  legendary: { label: 'Legendary', color: '#D99A1E' },
  epic: { label: 'Epic', color: '#7A5CD9' },
  rare: { label: 'Rare', color: '#3E7BFA' },
  common: { label: 'Common', color: '#8E95A6' },
  special: { label: 'Special', color: '#2FA36B' }
};
export type Backdrop = { id: string; label: string; rarity: Rarity; from?: string; hero?: string };
/* `from` is where a locked one comes from, as its card says. */
export const BACKDROPS: Backdrop[] = [
  { id: 'sunrise', label: 'Sunrise', rarity: 'common' },
  { id: 'sky', label: 'Sky', rarity: 'common', hero: 'hero-sky' },
  { id: 'forest', label: 'Forest', rarity: 'common' },
  { id: 'beach', label: 'Beach', rarity: 'rare' },
  { id: 'city', label: 'City night', rarity: 'rare', hero: 'hero-city' },
  { id: 'snow', label: 'Snow', rarity: 'rare', from: 'Silver chest, wk 3' },
  { id: 'space', label: 'Space', rarity: 'epic' },
  { id: 'aurora', label: 'Aurora', rarity: 'epic', from: 'Gold chest, wk 4' },
  { id: 'golden', label: 'Golden hour', rarity: 'legendary', from: 'Gold chest, very rare' }
];
export type Style = { id: string; label: string; rarity: Rarity; from?: string; art: string };
export const STYLES: Style[] = [
  { id: 'gala', label: 'Gala Night', rarity: 'epic', art: 'gala' },
  { id: 'studio', label: 'Studio Vibes', rarity: 'rare', art: 'studio' },
  { id: 'winter', label: 'Winter Cozy', rarity: 'common', art: 'winter' },
  { id: 'party', label: 'Party Host', rarity: 'epic', art: 'party' },
  { id: 'queen', label: 'Mylo Queen', rarity: 'legendary', art: 'queen' },
  { id: 'space-cadet', label: 'Space Cadet', rarity: 'legendary', from: 'Gold chest, wk 4', art: 'plain' },
  { id: 'galaxy', label: 'Galaxy Drip', rarity: 'epic', from: 'Gold chest, wk 4', art: 'plain' },
  { id: 'birthday', label: 'Birthday Bash', rarity: 'special', from: 'Your birthday week only', art: 'plain' },
  { id: 'ballet', label: 'Ballet Day', rarity: 'rare', art: 'ballet' }
];

export type Look = {
  name: string;
  colour: string;
  face: Face;
  outfit: string | null;
  extras: string[];
  scene: string;
  shine: boolean;
  backdrop: string;
  style: string | null;
  /* An animal skin (lib/mylo/parts SKINS); when set it is the body colour. */
  skin: string | null;
  /* A face built from parts. When eyes and mouth are both empty the
     ready-made `face` is drawn instead. */
  eyes: string | null;
  mouth: string | null;
  bits: string[];
};
/* The Mylo everyone meets first: white, calm smile, nothing on. */
export const DEFAULT_LOOK: Look = {
  name: 'Mylo', colour: 'cloud', face: 'smile', outfit: null, extras: [], scene: 'cloud', shine: true, backdrop: 'sky', style: null,
  skin: null, eyes: null, mouth: null, bits: []
};

