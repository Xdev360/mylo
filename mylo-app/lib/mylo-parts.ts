/* Mylo's skins and face parts, as SVG markup on Mylo's 300 x 360 box.
   The same strings draw the figure on screen (components/world/Mylo.tsx),
   the small tiles in Customise and the shared picture (compose.ts), so all
   three always match.

   Rules the parts keep, so nothing clashes:
   - Skins are tonal: every pattern is a deeper or lighter tone of the body
     colour, never black on white. The face is always drawn in the same ink.
   - Nothing in a skin crosses the face area (FACE_ZONE): eyes, cheeks and
     mouth always sit on plain body colour.
   - Every eye and mouth shares one stroke weight, one ink and one highlight
     style, so any eyes go with any mouth. */

export const INK = '#1D1D22';
const W = '#FFFFFF';
/* Where the face sits. Skins keep out of it. */
export const FACE_ZONE = { x1: 70, x2: 232, y1: 176, y2: 292 };

/* ── Little helpers ─────────────────────────────────────────────────────── */
function rng(seed: number) {
  let s = seed;
  return () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const r1 = (v: number) => Math.round(v * 10) / 10;
const inFace = (x: number, y: number, pad: number) =>
  x > FACE_ZONE.x1 - pad && x < FACE_ZONE.x2 + pad && y > FACE_ZONE.y1 - pad && y < FACE_ZONE.y2 + pad;
const E = (x: number, y: number, rx: number, ry: number, fill: string, rot = 0, op = 1) =>
  `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"${rot ? ` transform="rotate(${rot} ${x} ${y})"` : ''} fill="${fill}"${op < 1 ? ` opacity="${op}"` : ''}/>`;
const P = (d: string, fill: string, op = 1) => `<path d="${d}" fill="${fill}"${op < 1 ? ` opacity="${op}"` : ''}/>`;

/* Spots spread over the body, none touching each other or the face. */
function scatter(n: number, min: number, max: number, seed: number) {
  const R = rng(seed); const out: [number, number, number][] = [];
  for (let t = 0; out.length < n && t < 5000; t++) {
    const x = 18 + R() * 264, y = 62 + R() * 285, r = min + R() * (max - min);
    if (inFace(x, y, r + 6)) continue;
    if (out.some(([a, b, c]) => Math.hypot(x - a, y - b) < r + c + 10)) continue;
    out.push([x, y, r]);
  }
  return out;
}
const dots = (c: string, n: number, min: number, max: number, seed: number, squish = 0.8, op = 1) => {
  const R = rng(seed + 7);
  return scatter(n, min, max, seed).map(([x, y, r]) => E(r1(x), r1(y), r1(r), r1(r * squish), c, Math.round(R() * 60 - 30), op)).join('');
};
const rosettes = (c: string, n: number, min: number, max: number, seed: number, centre?: string, sw = 5) =>
  scatter(n, min, max, seed).map(([x, y, r]) =>
    `<ellipse cx="${r1(x)}" cy="${r1(y)}" rx="${r1(r)}" ry="${r1(r * 0.8)}" fill="none" stroke="${c}" stroke-width="${sw}" stroke-dasharray="${Math.round(r * 1.4)} ${Math.round(r * 0.55)}" stroke-linecap="round"/>`
    + (centre ? E(r1(x), r1(y), r1(r * 0.45), r1(r * 0.36), centre) : '')).join('');
/* Tapered stripes coming in from both sides; `l` is how far in they reach. */
const sideStripes = (c: string, rows: [number, number][], w = 12) => rows.map(([y, l]) =>
  P(`M-6 ${y - w / 2} C${l * 0.6} ${y - w / 2 + 4} ${l} ${y + 6} ${l + 8} ${y + 14} C${l * 0.7} ${y + 12} ${l * 0.4} ${y + w / 2 + 4} -6 ${y + w / 2 + 2}Z`, c)
  + P(`M306 ${y - w / 2} C${300 - l * 0.6} ${y - w / 2 + 4} ${300 - l} ${y + 6} ${292 - l} ${y + 14} C${300 - l * 0.7} ${y + 12} ${300 - l * 0.4} ${y + w / 2 + 4} 306 ${y + w / 2 + 2}Z`, c)).join('');
const band = (c: string, y: number, w = 22, curve = 24, op = 1) =>
  `<path d="M-20 ${y} C70 ${y - curve} 230 ${y - curve} 320 ${y}" stroke="${c}" stroke-width="${w}" fill="none"${op < 1 ? ` opacity="${op}"` : ''}/>`;
/* A belly patch that starts under the mouth. */
const belly = (c: string, cy = 352, rx = 96, ry = 58) => E(150, cy, rx, ry, c);
const crown = (c: string) => P('M150 44 C126 46 118 92 150 104 C182 92 174 46 150 44Z', c);

/* ── Skins ──────────────────────────────────────────────────────────────── */
export type Skin = {
  id: string; label: string;
  body: string; shade: string; arm: string;
  /* Markup drawn inside the body, under the shading. */
  pattern: string;
  /* The level index (lib/rewards LEVELS) that opens it; 0 is free. */
  level: number;
};

export const SKINS: Skin[] = [
  { id: 'berry', label: 'Berry', body: '#A98BF0', shade: '#7D60D6', arm: '#9C7DEB', level: 0,
    pattern: dots('#8768E0', 11, 7, 16, 21, 0.75) },
  { id: 'leopard', label: 'Leopard', body: '#F6D58C', shade: '#DDAE5A', arm: '#EFC878', level: 0,
    pattern: rosettes('#C9973F', 11, 11, 17, 1, '#E8BE6A') },
  { id: 'zebra', label: 'Zebra', body: '#F1F0F6', shade: '#C9C7D8', arm: '#C4C2D4', level: 0,
    pattern: sideStripes('#C4C2D4', [[140, 64], [196, 46], [300, 70], [336, 96]], 13) + crown('#C4C2D4') },
  { id: 'cheetah', label: 'Cheetah', body: '#F6CD80', shade: '#DCA54C', arm: '#F0C06C', level: 0,
    pattern: dots('#CB9640', 34, 3.5, 6, 2) },
  { id: 'panda', label: 'Panda', body: '#F5F5F8', shade: '#CCCED9', arm: '#B6B8C6', level: 0,
    pattern: crown('#B6B8C6') + E(66, 96, 26, 22, '#B6B8C6', -24) + E(236, 96, 26, 22, '#B6B8C6', 24) + belly('#E6E7EE', 360, 100, 50) },
  { id: 'tiger', label: 'Tiger', body: '#F9B46C', shade: '#E38E40', arm: '#F3A659', level: 0,
    pattern: sideStripes('#E58F3F', [[132, 60], [168, 44], [306, 66], [338, 90]], 11) + belly('#FCE2C4') + '<path d="M134 62 L150 100 L166 62" stroke="#E58F3F" stroke-width="9" fill="none" stroke-linecap="round" stroke-linejoin="round"/>' },
  { id: 'chameleon', label: 'Chameleon', body: '#A9DE8A', shade: '#79BE5A', arm: '#98D378', level: 0,
    pattern: band('#8ECD6E', 148, 16, 22) + band('#8ECD6E', 324, 16, 22) + [128, 304].flatMap(y => [40, 80, 120, 160, 200, 240].map(x => E(x, y, 5, 5, '#CDEDB7'))).join('') },
  { id: 'bee', label: 'Bee', body: '#FFDE7A', shade: '#EDBB45', arm: '#E8B84A', level: 0,
    pattern: band('#EDBE4F', 140, 26, 22) + band('#EDBE4F', 330, 26, 22) },
  { id: 'frog', label: 'Dart frog', body: '#8DB8F5', shade: '#5E8FE0', arm: '#7CABF0', level: 0,
    pattern: dots('#6596E6', 16, 5, 11, 5) },
  { id: 'flamingo', label: 'Flamingo', body: '#FFB7C9', shade: '#F08EA9', arm: '#FBA6BC', level: 0,
    pattern: belly('#FFD6E1', 352, 100, 62) },
  /* Ember */
  { id: 'giraffe', label: 'Giraffe', body: '#F7DDA0', shade: '#E2B765', arm: '#F1D08A', level: 1,
    pattern: ([[16, 116, 52, 44, 8], [234, 108, 54, 48, -6], [10, 300, 56, 48, -8], [238, 296, 56, 50, 10], [96, 312, 50, 40, 4], [158, 310, 48, 42, -6], [118, 64, 46, 34, 6], [14, 200, 40, 52, 0], [248, 196, 40, 52, 0]] as const)
      .map(([x, y, w, h, r]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="13" transform="rotate(${r} ${x + w / 2} ${y + h / 2})" fill="#E5B86C"/>`).join('') },
  { id: 'cow', label: 'Cow', body: '#F6F3F0', shade: '#D6CEC6', arm: '#D9D0C8', level: 1,
    pattern: P('M10 120 C40 100 80 115 76 150 C72 172 40 178 20 170 C2 162 -4 138 10 120Z', '#D9D0C8') + P('M226 300 C252 284 300 290 306 316 C310 340 270 350 246 340 C226 332 214 312 226 300Z', '#D9D0C8') + P('M196 82 C212 68 244 76 238 98 C234 114 210 116 202 106 C194 98 190 90 196 82Z', '#D9D0C8') },
  { id: 'dalmatian', label: 'Dalmatian', body: '#F4F4F7', shade: '#CDCED9', arm: '#E8E8EE', level: 1,
    pattern: dots('#C7C8D4', 22, 4, 9, 3) },
  { id: 'koi', label: 'Koi', body: '#FBF6F2', shade: '#E4D9D0', arm: '#F6CDB2', level: 1,
    pattern: P('M150 44 C112 48 98 96 130 116 C158 130 198 104 190 76 C186 58 170 46 150 44Z', '#F8C3A0') + P('M4 296 C40 278 80 296 74 326 C68 350 30 358 4 346Z', '#F8C3A0') + P('M248 120 C272 112 302 126 302 150 L302 168 C282 172 252 160 248 142Z', '#F8C3A0') },
  { id: 'peacock', label: 'Peacock', body: '#6CC5BE', shade: '#3FA39C', arm: '#5DBAB3', level: 1,
    pattern: ([[44, 136], [256, 136], [36, 312], [264, 312], [150, 78], [96, 336], [204, 336]] as const).map(([x, y]) => E(x, y, 13, 15, '#4AAAA4') + E(x, y, 6, 7, '#A5E0DA')).join('') },
  /* Kindle */
  { id: 'python', label: 'Python', body: '#D6D090', shade: '#B3AC64', arm: '#CCC67F', level: 2,
    pattern: [112, 156, 312, 350].flatMap(y => Array.from({ length: 7 }, (_, k) => `<path d="M${-10 + k * 46} ${y} l18 -15 l18 15 l-18 15Z" fill="#BDB66E"/>`)).join('') },
  { id: 'turtle', label: 'Turtle', body: '#A8D58C', shade: '#7DB862', arm: '#98CB7A', level: 2,
    pattern: ([[20, 116], [236, 116], [-4, 156], [260, 156], [18, 304], [238, 304], [84, 322], [172, 322], [128, 300]] as const).map(([x, y]) => `<path d="M${x} ${y} l22 -13 l22 13 v26 l-22 13 l-22 -13Z" fill="none" stroke="#8CC56F" stroke-width="5" stroke-linejoin="round"/>`).join('') },
  { id: 'fox', label: 'Fox', body: '#F7A867', shade: '#DE8442', arm: '#E38E4F', level: 2,
    pattern: belly('#FDE4CF', 356, 98, 58) + crown('#EE9A55') },
  { id: 'penguin', label: 'Penguin', body: '#9AA6C8', shade: '#7280A8', arm: '#8794BC', level: 2,
    pattern: E(150, 300, 96, 124, '#E6EAF5') },
  { id: 'axolotl', label: 'Axolotl', body: '#FFC4D6', shade: '#F39DBA', arm: '#FDB3CA', level: 2,
    pattern: dots('#F7A5C0', 16, 3, 6, 9) + E(30, 120, 10, 22, '#F7A5C0', -30) + E(270, 120, 10, 22, '#F7A5C0', 30) },
  /* Flame */
  { id: 'raccoon', label: 'Raccoon', body: '#C9CAD3', shade: '#A1A2B0', arm: '#A7A8B6', level: 3,
    pattern: belly('#E8E8EE', 358, 90, 52) + crown('#B1B2BF') + [112, 140, 168].map(y => `<path d="M-10 ${y} C20 ${y - 8} 40 ${y - 6} 56 ${y}" stroke="#B1B2BF" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M310 ${y} C280 ${y - 8} 260 ${y - 6} 244 ${y}" stroke="#B1B2BF" stroke-width="9" fill="none" stroke-linecap="round"/>`).join('') },
  { id: 'skunk', label: 'Skunk', body: '#9093AA', shade: '#6E7190', arm: '#82859E', level: 3,
    pattern: P('M150 44 C132 62 130 104 134 150 C136 168 164 168 166 150 C170 104 168 62 150 44Z', '#DEDFE8') },
  { id: 'ladybug', label: 'Ladybug', body: '#F7938B', shade: '#E06A62', arm: '#F0827A', level: 3,
    pattern: `<rect x="147" y="40" width="6" height="134" rx="3" fill="#E57068"/><rect x="147" y="296" width="6" height="80" rx="3" fill="#E57068"/>` + dots('#E57068', 12, 9, 13, 4, 1) },
  { id: 'monarch', label: 'Monarch', body: '#FBB867', shade: '#E59340', arm: '#F5A955', level: 3,
    pattern: band('#EE9E4A', 350, 30, 8) + Array.from({ length: 9 }, (_, k) => E(30 + k * 30, 344, 4, 4, '#FFE2BC')).join('') + `<rect x="147" y="40" width="6" height="134" rx="3" fill="#EE9E4A"/>` },
  /* Blaze */
  { id: 'jaguar', label: 'Jaguar', body: '#EEC069', shade: '#CE9A3C', arm: '#E7B55A', level: 4,
    pattern: rosettes('#C99240', 10, 13, 19, 6, '#DDAA52') },
  { id: 'snow-leopard', label: 'Snow leopard', body: '#EFF1F5', shade: '#C7CCD8', arm: '#E3E6ED', level: 4,
    pattern: rosettes('#C5CAD6', 12, 11, 17, 8, undefined, 4) },
  { id: 'okapi', label: 'Okapi', body: '#B08B78', shade: '#8D6A58', arm: '#A27E6B', level: 4,
    pattern: [300, 322, 344].map(y => P(`M-6 ${y} C30 ${y - 4} 60 ${y + 2} 82 ${y + 10} C60 ${y + 14} 30 ${y + 12} -6 ${y + 12}Z`, '#D8C4B7') + P(`M306 ${y} C270 ${y - 4} 240 ${y + 2} 218 ${y + 10} C240 ${y + 14} 270 ${y + 12} 306 ${y + 12}Z`, '#D8C4B7')).join('') },
  /* Beacon */
  { id: 'owl', label: 'Owl', body: '#CDA27F', shade: '#A67D5A', arm: '#C09371', level: 5,
    pattern: belly('#ECD5C0', 352, 96, 58) + [318, 340].flatMap(y => [96, 122, 148, 174, 200].map(x => `<path d="M${x - 8} ${y} q8 8 16 0" stroke="#D3AE8D" stroke-width="4" fill="none" stroke-linecap="round"/>`)).join('') + E(70, 112, 20, 14, '#DDBC9F', -20) + E(230, 112, 20, 14, '#DDBC9F', 20) },
  { id: 'clownfish', label: 'Clownfish', body: '#FFA866', shade: '#E8823E', arm: '#F89A55', level: 5,
    pattern: [56, 266].map(x => `<path d="M${x} -10 C${x - 20} 120 ${x - 20} 260 ${x} 400" stroke="#EE904D" stroke-width="30" fill="none"/><path d="M${x} -10 C${x - 20} 120 ${x - 20} 260 ${x} 400" stroke="#FFEFE0" stroke-width="20" fill="none"/>`).join('') },
  /* Wildfire */
  { id: 'calico', label: 'Calico cat', body: '#F8F4F0', shade: '#DDD3CA', arm: '#F3E6DA', level: 6,
    pattern: P('M18 104 C58 66 108 76 112 114 C116 150 78 164 40 160 C10 156 0 128 18 104Z', '#F6C597') + P('M214 66 C248 56 288 86 284 124 C280 150 246 150 226 132 C206 114 200 82 214 66Z', '#D3C6BA') + P('M196 304 C236 290 290 302 300 330 L300 380 L188 380 C184 342 184 316 196 304Z', '#F6C597') }
];
export const skinOf = (id: string | null | undefined) => SKINS.find(s => s.id === id) ?? null;

/* ── Eyes ───────────────────────────────────────────────────────────────── */
/* Left eye centre (113, 218), right (188, 218). */
const EL = 113, ER = 188, EY = 218;
const shine = (x: number, y: number, big = 1) => E(x - 3 * big, y - 4 * big, 3.2 * big, 3.2 * big, W) + E(x + 3.5 * big, y + 3.5 * big, 1.5 * big, 1.5 * big, W);
const pair = (f: (x: number) => string) => f(EL) + f(ER);
const arcUp = (x: number, w = 7) => `<path d="M${x - 12} ${EY + 4}C${x - 4} ${EY - 9} ${x + 4} ${EY - 9} ${x + 12} ${EY + 4}" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" fill="none"/>`;
const arcDown = (x: number) => `<path d="M${x - 12} ${EY - 2}C${x - 4} ${EY + 8} ${x + 4} ${EY + 8} ${x + 12} ${EY - 2}" stroke="${INK}" stroke-width="6" stroke-linecap="round" fill="none"/>`;
const dot = (x: number, rx = 9.5, ry = 11.5) => E(x, EY, rx, ry, INK) + shine(x, EY, rx / 10);
const brow = (x: number, tilt: number) => `<path d="M${x - 11} ${EY - 20 + tilt}L${x + 11} ${EY - 20 - tilt}" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`;
const heart = (x: number, y: number, s: number, c: string) =>
  `<path d="M${x} ${y + 9 * s}C${x - 20 * s} ${y - 4 * s} ${x - 14 * s} ${y - 19 * s} ${x} ${y - 9 * s}C${x + 14 * s} ${y - 19 * s} ${x + 20 * s} ${y - 4 * s} ${x} ${y + 9 * s}Z" fill="${c}"/>`;
const star = (x: number, y: number, r: number, c: string) => {
  const pts = Array.from({ length: 8 }, (_, i) => { const a = (Math.PI / 4) * i - Math.PI / 2, rr = i % 2 ? r * 0.42 : r; return `${r1(x + Math.cos(a) * rr)} ${r1(y + Math.sin(a) * rr)}`; });
  return `<path d="M${pts.join('L')}Z" fill="${c}" stroke="${c}" stroke-width="2" stroke-linejoin="round"/>`;
};

export type Part = { id: string; label: string; svg: string; level: number };
export const EYES: Part[] = [
  /* Mylo's original eyes: two rounded pills joined by a line. */
  { id: 'linked', label: 'Original', level: 0, svg: pair(x => `<rect x="${x - 8}" y="${EY - 12}" width="16" height="24" rx="8" fill="${INK}"/>`) + `<path d="M${EL + 8} ${EY}H${ER - 8}" stroke="${INK}" stroke-width="4.5" stroke-linecap="round"/>` },
  { id: 'dot', label: 'Dot', level: 0, svg: pair(x => dot(x)) },
  { id: 'happy', label: 'Happy', level: 0, svg: pair(x => arcUp(x)) },
  { id: 'big', label: 'Big', level: 0, svg: pair(x => E(x, EY, 13, 15, INK) + shine(x, EY, 1.35)) },
  { id: 'closed', label: 'Content', level: 0, svg: pair(x => arcDown(x)) },
  { id: 'wink', label: 'Wink', level: 0, svg: dot(EL) + arcUp(ER) },
  { id: 'sleepy', label: 'Sleepy', level: 0, svg: pair(x => `<path d="M${x - 11} ${EY - 1}H${x + 11}C${x + 11} ${EY + 8} ${x + 6} ${EY + 12} ${x} ${EY + 12}C${x - 6} ${EY + 12} ${x - 11} ${EY + 8} ${x - 11} ${EY - 1}Z" fill="${INK}"/><path d="M${x - 14} ${EY - 2}H${x + 14}" stroke="${INK}" stroke-width="4" stroke-linecap="round"/>`) },
  { id: 'love', label: 'Love', level: 0, svg: pair(x => heart(x, EY, 1, '#F2664B') + E(x - 5, EY - 5, 3, 2.4, W, -30, 0.8)) },
  { id: 'starry', label: 'Starry', level: 1, svg: pair(x => star(x, EY, 14, INK) + E(x - 3, EY - 4, 2.4, 2.4, W)) },
  { id: 'sparkle', label: 'Sparkly', level: 1, svg: pair(x => E(x, EY, 12, 14, INK) + E(x - 4, EY - 5, 4.5, 4.5, W) + E(x + 4, EY + 4, 2.4, 2.4, W) + E(x + 5, EY - 6, 1.4, 1.4, W)) },
  { id: 'sly', label: 'Sly', level: 1, svg: pair(x => `<path d="M${x - 11} ${EY - 2}H${x + 11}V${EY + 2}C${x + 11} ${EY + 10} ${x + 6} ${EY + 13} ${x} ${EY + 13}C${x - 6} ${EY + 13} ${x - 11} ${EY + 10} ${x - 11} ${EY + 2}Z" fill="${INK}"/>` + E(x - 3, EY + 4, 2.4, 2.4, W)) },
  { id: 'wide', label: 'Surprised', level: 1, svg: pair(x => E(x, EY, 13, 14, W) + `<ellipse cx="${x}" cy="${EY}" rx="13" ry="14" fill="none" stroke="${INK}" stroke-width="4.5"/>` + E(x, EY + 1, 6, 6.5, INK) + E(x - 2, EY - 1.5, 2, 2, W)) },
  { id: 'teary', label: 'Teary', level: 2, svg: pair(x => E(x, EY, 12, 14, INK) + `<path d="M${x - 10} ${EY + 4}C${x - 6} ${EY + 12} ${x + 6} ${EY + 12} ${x + 10} ${EY + 4}C${x + 6} ${EY + 7} ${x - 6} ${EY + 7} ${x - 10} ${EY + 4}Z" fill="#8FC8FF"/>` + shine(x, EY - 2, 1.2)) },
  { id: 'sad', label: 'Sad', level: 2, svg: dot(EL, 8, 10) + dot(ER, 8, 10) + brow(EL, 4) + brow(ER, -4) },
  { id: 'cross', label: 'Grumpy', level: 2, svg: dot(EL, 8, 10) + dot(ER, 8, 10) + brow(EL, -5) + brow(ER, 5) },
  { id: 'lashes', label: 'Lashes', level: 3, svg: pair(x => dot(x)) + [EL, ER].map((x, i) => { const s = i ? 1 : -1; return `<path d="M${x + s * 9} ${EY - 8}l${s * 6} -5M${x + s * 4} ${EY - 11}l${s * 3} -6" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`; }).join('') },
  { id: 'dizzy', label: 'Dizzy', level: 3, svg: pair(x => `<path d="M${x} ${EY}m-2 0a2 2 0 1 1 4 0a5 5 0 1 1 -9 0a8 8 0 1 1 15 0a11 11 0 1 1 -20 2" stroke="${INK}" stroke-width="3.5" stroke-linecap="round" fill="none"/>`) },
  { id: 'cool', label: 'Chill', level: 4, svg: pair(x => `<path d="M${x - 12} ${EY + 2}C${x - 12} ${EY - 6} ${x + 12} ${EY - 6} ${x + 12} ${EY + 2}" stroke="${INK}" stroke-width="5" stroke-linecap="round" fill="none"/>` + E(x + 2, EY + 4, 6, 6.5, INK)) },
  { id: 'side', label: 'Side eye', level: 4, svg: pair(x => E(x, EY, 12, 13, W) + `<ellipse cx="${x}" cy="${EY}" rx="12" ry="13" fill="none" stroke="${INK}" stroke-width="4"/>` + E(x + 5, EY + 1, 5.5, 6, INK)) }
];

/* ── Mouths ─────────────────────────────────────────────────────────────── */
/* Centre (151, 254). */
const MX = 151, MY = 254;
const tongue = '#FB7A89';
const mouthLine = (d: string, w = 6) => `<path d="${d}" stroke="${INK}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
export const MOUTHS: Part[] = [
  { id: 'smile', label: 'Smile', level: 0, svg: mouthLine(`M${MX - 13} ${MY - 4}C${MX - 5} ${MY + 6} ${MX + 5} ${MY + 6} ${MX + 13} ${MY - 4}`) },
  { id: 'grin', label: 'Grin', level: 0, svg: mouthLine(`M${MX - 20} ${MY - 6}C${MX - 8} ${MY + 10} ${MX + 8} ${MY + 10} ${MX + 20} ${MY - 6}`) },
  { id: 'laugh', label: 'Laugh', level: 0, svg: P(`M${MX - 20} ${MY - 10}H${MX + 20}C${MX + 20} ${MY + 9} ${MX + 12} ${MY + 18} ${MX} ${MY + 18}C${MX - 12} ${MY + 18} ${MX - 20} ${MY + 9} ${MX - 20} ${MY - 10}Z`, INK) + P(`M${MX - 11} ${MY + 10}C${MX - 4} ${MY + 4} ${MX + 4} ${MY + 4} ${MX + 11} ${MY + 10}C${MX + 8} ${MY + 15} ${MX + 4} ${MY + 17} ${MX} ${MY + 17}C${MX - 4} ${MY + 17} ${MX - 8} ${MY + 15} ${MX - 11} ${MY + 10}Z`, tongue) },
  { id: 'cat', label: 'Cat', level: 0, svg: mouthLine(`M${MX - 16} ${MY - 4}C${MX - 13} ${MY + 6} ${MX - 3} ${MY + 6} ${MX} ${MY - 3}C${MX + 3} ${MY + 6} ${MX + 13} ${MY + 6} ${MX + 16} ${MY - 4}`, 5) },
  { id: 'tiny', label: 'Tiny', level: 0, svg: E(MX, MY, 6, 5, INK) },
  { id: 'tongue', label: 'Cheeky', level: 0, svg: P(`M${MX + 1} ${MY + 2}H${MX + 15}V${MY + 10}C${MX + 15} ${MY + 15} ${MX + 12} ${MY + 18} ${MX + 8} ${MY + 18}C${MX + 4} ${MY + 18} ${MX + 1} ${MY + 15} ${MX + 1} ${MY + 10}Z`, tongue) + mouthLine(`M${MX - 15} ${MY - 3}C${MX - 6} ${MY + 6} ${MX + 6} ${MY + 6} ${MX + 17} ${MY - 2}`) },
  { id: 'flat', label: 'Hmm', level: 1, svg: mouthLine(`M${MX - 11} ${MY}H${MX + 11}`) },
  { id: 'ooh', label: 'Ooh', level: 1, svg: E(MX, MY + 2, 8, 11, INK) + E(MX, MY + 8, 5, 3.5, tongue) },
  { id: 'teeth', label: 'Toothy', level: 1, svg: P(`M${MX - 20} ${MY - 8}H${MX + 20}C${MX + 20} ${MY + 8} ${MX + 12} ${MY + 15} ${MX} ${MY + 15}C${MX - 12} ${MY + 15} ${MX - 20} ${MY + 8} ${MX - 20} ${MY - 8}Z`, INK) + `<rect x="${MX - 15}" y="${MY - 6}" width="30" height="7" rx="3" fill="${W}"/>` },
  { id: 'smirk', label: 'Smirk', level: 1, svg: mouthLine(`M${MX - 12} ${MY + 2}C${MX - 2} ${MY + 6} ${MX + 8} ${MY + 3} ${MX + 15} ${MY - 7}`) },
  { id: 'wavy', label: 'Wobbly', level: 2, svg: mouthLine(`M${MX - 18} ${MY + 1}C${MX - 14} ${MY - 5} ${MX - 9} ${MY - 5} ${MX - 6} ${MY + 1}C${MX - 3} ${MY + 6} ${MX + 3} ${MY + 6} ${MX + 6} ${MY + 1}C${MX + 9} ${MY - 5} ${MX + 14} ${MY - 5} ${MX + 18} ${MY + 1}`, 5) },
  { id: 'frown', label: 'Frown', level: 2, svg: mouthLine(`M${MX - 13} ${MY + 6}C${MX - 5} ${MY - 4} ${MX + 5} ${MY - 4} ${MX + 13} ${MY + 6}`) },
  { id: 'fang', label: 'Fang', level: 2, svg: mouthLine(`M${MX - 16} ${MY - 4}C${MX - 6} ${MY + 7} ${MX + 6} ${MY + 7} ${MX + 16} ${MY - 4}`) + `<path d="M${MX + 4} ${MY + 3}L${MX + 7} ${MY + 11}L${MX + 10} ${MY + 2}Z" fill="${W}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>` },
  { id: 'kiss', label: 'Kiss', level: 3, svg: mouthLine(`M${MX - 3} ${MY - 9}C${MX + 8} ${MY - 9} ${MX + 8} ${MY - 1} ${MX} ${MY - 1}C${MX + 9} ${MY - 1} ${MX + 9} ${MY + 9} ${MX - 3} ${MY + 9}`, 5) + heart(MX + 24, MY - 14, 0.45, '#F2664B') },
  { id: 'yawn', label: 'Yawn', level: 3, svg: E(MX, MY + 4, 13, 16, INK) + E(MX, MY + 12, 8, 6, tongue) },
  { id: 'beam', label: 'Beam', level: 4, svg: P(`M${MX - 26} ${MY - 10}H${MX + 26}C${MX + 26} ${MY + 12} ${MX + 14} ${MY + 22} ${MX} ${MY + 22}C${MX - 14} ${MY + 22} ${MX - 26} ${MY + 12} ${MX - 26} ${MY - 10}Z`, INK) + `<rect x="${MX - 20}" y="${MY - 8}" width="40" height="7" rx="3" fill="${W}"/>` + E(MX, MY + 15, 10, 5, tongue) }
];

/* ── Little extras: small marks around the face, as many as you like ───── */
export const BITS: Part[] = [
  { id: 'blush', label: 'Blush', level: 0, svg: E(96, 252, 14, 8, '#FFB4A6', 0, 0.8) + E(206, 252, 14, 8, '#FFB4A6', 0, 0.8) },
  { id: 'freckles', label: 'Freckles', level: 0, svg: [[88, 246], [96, 252], [104, 246], [198, 246], [206, 252], [214, 246]].map(([x, y]) => E(x, y, 2.4, 2.4, '#C98A5E', 0, 0.75)).join('') },
  { id: 'sweat', label: 'Sweat', level: 0, svg: `<path d="M222 166C222 166 212 180 212 186C212 192 216 196 222 196C228 196 232 192 232 186C232 180 222 166 222 166Z" fill="#9CD3FF"/>` + E(219, 186, 2.5, 4, W, 0, 0.8) },
  { id: 'tear', label: 'Tear', level: 0, svg: `<path d="M196 232C196 232 189 242 189 247C189 251 192 254 196 254C200 254 203 251 203 247C203 242 196 232 196 232Z" fill="#9CD3FF"/>` },
  { id: 'sparkles', label: 'Sparkles', level: 0, svg: star(236, 128, 11, '#FFC94A') + star(258, 156, 6, '#FFC94A') + star(62, 140, 7, '#FFC94A') },
  { id: 'heart', label: 'Heart', level: 0, svg: heart(242, 142, 0.8, '#F2664B') + heart(262, 120, 0.45, '#F7958A') },
  { id: 'mole', label: 'Beauty mark', level: 1, svg: E(178, 270, 3, 3, INK) },
  { id: 'plaster', label: 'Plaster', level: 1, svg: `<g transform="rotate(-24 210 248)"><rect x="194" y="240" width="32" height="14" rx="7" fill="#F6CFA4"/><rect x="205" y="240" width="10" height="14" fill="#EDB98A"/></g>` },
  { id: 'zzz', label: 'Zzz', level: 1, svg: `<path d="M228 128h14l-14 16h14M250 104h10l-10 12h10" stroke="#8E93B8" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none"/>` },
  { id: 'note', label: 'Music', level: 2, svg: `<path d="M244 108v32" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><path d="M244 108l14 4v8l-14 -4Z" fill="${INK}"/>` + E(238, 142, 7, 5.5, INK, -20) },
  { id: 'anger', label: 'Fuming', level: 2, svg: `<path d="M236 146c6 0 8 2 8 8M256 146c-6 0 -8 2 -8 8M236 166c6 0 8 -2 8 -8M256 166c-6 0 -8 -2 -8 -8" stroke="#F2664B" stroke-width="4" stroke-linecap="round" fill="none"/>` },
  { id: 'whiskers', label: 'Whiskers', level: 3, svg: `<path d="M74 246H48M74 256L50 262M228 246H254M228 256L252 262" stroke="${INK}" stroke-width="3" stroke-linecap="round" opacity=".7"/>` },
  { id: 'bulb', label: 'Idea', level: 4, svg: E(244, 128, 13, 13, '#FFD95A') + `<rect x="238" y="140" width="12" height="9" rx="3" fill="#C9CBD6"/><path d="M244 104v-8M224 112l-6 -5M264 112l6 -5" stroke="#FFC94A" stroke-width="3.5" stroke-linecap="round"/>` }
];

const byId = (list: Part[], id: string | null | undefined) => list.find(p => p.id === id) ?? null;
/* The face for a look's parts, or null when it uses a ready-made face. */
export function faceSvg(eyes: string | null | undefined, mouth: string | null | undefined, bits: string[] = []) {
  if (!eyes && !mouth) return null;
  const e = byId(EYES, eyes) ?? byId(EYES, 'happy')!;
  const m = byId(MOUTHS, mouth) ?? MOUTHS[0];
  // Blush and freckles go under the eyes and mouth, the rest on top.
  const under = BITS.filter(b => bits.includes(b.id) && (b.id === 'blush' || b.id === 'freckles' || b.id === 'mole'));
  const over = BITS.filter(b => bits.includes(b.id) && !under.includes(b));
  return under.map(b => b.svg).join('') + e.svg + m.svg + over.map(b => b.svg).join('');
}
export const PARTS = { eyes: EYES, mouth: MOUTHS, bits: BITS };

/* The ready-made faces, built from the same parts so they match every
   built face. Keyed by the old face names, so saved looks keep their face. */
export const READY: Record<string, { eyes: string; mouth: string; bits: string[] }> = {
  smile: { eyes: 'linked', mouth: 'smile', bits: ['blush'] },
  happy: { eyes: 'happy', mouth: 'smile', bits: ['blush'] },
  laugh: { eyes: 'happy', mouth: 'laugh', bits: ['blush'] },
  wink: { eyes: 'wink', mouth: 'tongue', bits: ['blush'] },
  love: { eyes: 'love', mouth: 'smile', bits: ['blush'] },
  starry: { eyes: 'starry', mouth: 'grin', bits: ['blush', 'sparkles'] },
  wow: { eyes: 'wide', mouth: 'ooh', bits: ['blush'] },
  calm: { eyes: 'closed', mouth: 'smile', bits: ['blush'] },
  focused: { eyes: 'dot', mouth: 'flat', bits: [] },
  proud: { eyes: 'closed', mouth: 'grin', bits: ['blush', 'sparkles'] },
  sleepy: { eyes: 'sleepy', mouth: 'tiny', bits: ['blush', 'zzz'] },
  sad: { eyes: 'sad', mouth: 'frown', bits: ['tear'] }
};
/* The face to draw for a look: its built parts, or its ready-made face. */
export function lookFace(look: { face?: string; eyes?: string | null; mouth?: string | null; bits?: string[] }) {
  if (look.eyes || look.mouth) return faceSvg(look.eyes, look.mouth, look.bits ?? [])!;
  const r = READY[look.face ?? 'smile'] ?? READY.smile;
  return faceSvg(r.eyes, r.mouth, r.bits)!;
}

/* ── Light: makes Mylo round instead of flat ────────────────────────────── */
/* Drawn inside the body clip, on top of the colour and pattern. `id` keeps
   filter ids apart when several Mylos share a page. */
export function lightSvg(id: string, shade: string) {
  return `<defs>`
    + `<filter id="ls${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="22"/></filter>`
    + `<filter id="lt${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="14"/></filter>`
    + `<filter id="lh${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="16"/></filter>`
    + `<filter id="lp${id}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4"/></filter>`
    + `</defs>`
    // Core shadow on the far side and the floor-facing bottom.
    + `<ellipse cx="300" cy="236" rx="104" ry="196" fill="${shade}" opacity=".95" filter="url(#ls${id})"/>`
    + `<ellipse cx="150" cy="372" rx="176" ry="50" fill="${shade}" opacity=".85" filter="url(#lt${id})"/>`
    // A little bounce light on the near edge so the side does not go flat.
    + `<ellipse cx="10" cy="260" rx="26" ry="90" fill="${shade}" opacity=".35" filter="url(#lt${id})"/>`
    // Key light from the top left, and a small soft highlight.
    + `<ellipse cx="116" cy="138" rx="78" ry="58" fill="#FFFFFF" opacity=".42" filter="url(#lh${id})"/>`
    + `<ellipse cx="96" cy="118" rx="20" ry="11" transform="rotate(-28 96 118)" fill="#FFFFFF" opacity=".55" filter="url(#lp${id})"/>`;
}

/* The arms, with their own shading so they read as round too. */
export function armShade(id: string, arm: string, shade: string) {
  return `<linearGradient id="ag${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${arm}"/><stop offset="1" stop-color="${shade}"/></linearGradient>`;
}
