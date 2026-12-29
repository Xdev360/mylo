import { Resvg } from '@resvg/resvg-js';
import { GIFEncoder, quantize, nearestColorIndex } from 'gifenc';
import { writeFileSync, existsSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { myloSvg, type Parts } from '@/lib/mylo/svg';
import type { Look } from '@/lib/mylo/data';
import { FIGTREE_500, FIGTREE_600 } from './email-fonts';

/* The picture at the top of every Mylo email: a soft card with a dot grid,
   sparkles, glass chips and the person's own Mylo waving in the middle.
   It follows the "03 · Emails" design in Figma. Emails can't layer things,
   so the whole scene is one GIF; only Mylo's arm moves, and the frames after
   the first carry just the pixels that changed, which keeps the file small. */

export type HeroKind = 'welcome' | 'launch' | 'thanks' | 'code' | 'password' | 'confirm' | 'email';

type Chip = { x: number; y: number; label: string; sub?: string; icon: keyof typeof ICONS; color: string };
type Scene = { h: number; mylo: { cx: number; bottom: number; scale: number }; chips: Chip[]; sparkles: [number, number, number, string, string][] };

const W = 504;
const SCALE = 2;

const ICONS = {
  flame: '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  key: '<path d="m15.5 7.5 2.3 2.3a1 1 0 0 0 1.4 0l2.1-2.1a1 1 0 0 0 0-1.4L19 4"/><path d="m21 2-9.6 9.6"/><circle cx="7.5" cy="15.5" r="5.5"/>',
  lock: '<rect width="18" height="11" x="3" y="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  mail: '<rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>',
  rocket: '<path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"/><path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/>',
  hand: '<path d="M18 11V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2"/><path d="M14 10V4a2 2 0 0 0-2-2a2 2 0 0 0-2 2v2"/><path d="M10 10.5V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2v8"/><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15"/>'
} as const;

const ORANGE: [string, string] = ['#FFC86B', '#FF7A59'];
const PURPLE: [string, string] = ['#B9A6FF', '#7C5CFF'];
const GREEN: [string, string] = ['#8FE3C0', '#2BB673'];
const sp = (x: number, y: number, s: number, c: [string, string]): [number, number, number, string, string] => [x, y, s, c[0], c[1]];

function scene(kind: HeroKind, name: string | null): Scene {
  const hi = name ? `Hi ${name}!` : 'Hi there!';
  switch (kind) {
    case 'welcome': return {
      h: 260, mylo: { cx: 382, bottom: 240, scale: 1.05 },
      chips: [
        { x: 28, y: 30, label: hi, icon: 'hand', color: '#7C5CFF' },
        { x: 28, y: 90, label: 'Day 1', sub: 'Your streak starts today', icon: 'flame', color: '#F0710F' },
        { x: 28, y: 160, label: 'Your room', sub: 'Bring your people', icon: 'users', color: '#7C5CFF' }
      ],
      sparkles: [sp(300, 34, 22, ORANGE), sp(470, 70, 14, PURPLE), sp(262, 214, 12, GREEN)]
    };
    case 'launch': return {
      h: 300, mylo: { cx: 386, bottom: 280, scale: 1.15 },
      chips: [
        { x: 28, y: 96, label: 'Mylo is live', sub: 'Doors are open', icon: 'rocket', color: '#E5484D' },
        { x: 28, y: 166, label: hi, sub: 'Your room is waiting', icon: 'users', color: '#2BB673' }
      ],
      sparkles: [sp(250, 40, 26, ORANGE), sp(468, 96, 16, PURPLE), sp(36, 52, 12, GREEN), sp(250, 250, 10, ORANGE)]
    };
    case 'thanks': return {
      h: 300, mylo: { cx: 386, bottom: 280, scale: 1.15 },
      chips: [
        { x: 28, y: 66, label: name ? `Thank you, ${name}` : 'Thank you', icon: 'hand', color: '#7C5CFF' },
        { x: 28, y: 122, label: 'Mylo is live', sub: 'You helped build it', icon: 'rocket', color: '#E5484D' },
        { x: 28, y: 188, label: 'A letter for you', sub: 'It is waiting in Mylo', icon: 'mail', color: '#2BB673' }
      ],
      sparkles: [sp(262, 40, 26, ORANGE), sp(468, 96, 16, PURPLE), sp(262, 256, 12, GREEN)]
    };
    default: {
      const chip: Record<string, [string, keyof typeof ICONS, string]> = {
        code: ['Sign-in code', 'key', '#0F0F12'], password: ['Password change', 'lock', '#7C5CFF'],
        confirm: ['Confirm your email', 'mail', '#2BB673'], email: ['New email address', 'mail', '#7C5CFF']
      };
      const [label, icon, color] = chip[kind] ?? chip.code;
      return {
        h: 210, mylo: { cx: 252, bottom: 192, scale: 0.9 },
        chips: [{ x: 0, y: 40, label, icon, color }],
        sparkles: [sp(130, 46, 18, kind === 'password' ? PURPLE : ORANGE), sp(96, 132, 12, kind === 'password' ? ORANGE : PURPLE)]
      };
    }
  }
}

let fontFiles: string[] | null = null;
function fonts() {
  if (fontFiles && fontFiles.every(existsSync)) return fontFiles;
  const dir = tmpdir();
  fontFiles = [['Figtree-500.ttf', FIGTREE_500], ['Figtree-600.ttf', FIGTREE_600]].map(([f, b]) => {
    const p = join(dir, `mylo-${f}`);
    if (!existsSync(p)) writeFileSync(p, Buffer.from(b, 'base64'));
    return p;
  });
  return fontFiles;
}
const fontOpts = () => ({ fontFiles: fonts(), loadSystemFonts: false, defaultFontFamily: 'Figtree' });

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/* How wide a line of text is, measured with the real font. */
function textWidth(s: string, size: number, weight: number) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="60"><text x="0" y="40" font-family="Figtree" font-weight="${weight}" font-size="${size}">${esc(s)}</text></svg>`;
  const box = new Resvg(svg, { font: fontOpts() }).getBBox();
  return box ? box.width : s.length * size * 0.56;
}

function chipSvg(c: Chip, centerIn?: number) {
  const twoLines = !!c.sub;
  const tile = twoLines ? 32 : 24;
  const tw = Math.max(textWidth(c.label, 14, 600), c.sub ? textWidth(c.sub, 12, 500) : 0);
  const w = 12 + tile + 10 + tw + 16;
  const h = twoLines ? 52 : 42;
  const x = centerIn ? centerIn - w - 24 : c.x;
  const icon = `<g transform="translate(${x + 12 + (tile - 18) / 2} ${c.y + (h - 18) / 2}) scale(0.75)" fill="none" stroke="${c.color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[c.icon]}</g>`;
  const tileBg = twoLines ? `<rect x="${x + 12}" y="${c.y + (h - tile) / 2}" width="${tile}" height="${tile}" rx="10" fill="#FFFFFF"/>` : '';
  const tx = x + 12 + tile + 10;
  const label = twoLines
    ? `<text x="${tx}" y="${c.y + 23}" font-family="Figtree" font-weight="600" font-size="14" fill="#0F0F12">${esc(c.label)}</text><text x="${tx}" y="${c.y + 39}" font-family="Figtree" font-weight="500" font-size="12" fill="#6B6B76">${esc(c.sub!)}</text>`
    : `<text x="${tx}" y="${c.y + 26}" font-family="Figtree" font-weight="600" font-size="14" fill="#0F0F12">${esc(c.label)}</text>`;
  return `<rect x="${x}" y="${c.y}" width="${w}" height="${h}" rx="${twoLines ? 18 : h / 2}" fill="#FFFFFF" fill-opacity="0.82" stroke="#FFFFFF" stroke-width="1.5" filter="url(#chip)"/>${tileBg}${icon}${label}`;
}

function sceneSvg(kind: HeroKind, name: string | null, look: Partial<Look> | null, parts: Parts, wave: number) {
  const s = scene(kind, name);
  const H = s.h;
  let dots = '';
  for (let y = 18; y < H; y += 22) for (let x = 18; x < W; x += 22) dots += `<circle cx="${x}" cy="${y}" r="1.2"/>`;
  const mw = 150 * s.mylo.scale, mh = 180 * s.mylo.scale;
  const mx = s.mylo.cx - mw / 2, my = s.mylo.bottom - mh;
  const mylo = myloSvg(look, parts, { wave, face: 'happy', shadow: false });
  const sparkles = s.sparkles.map(([x, y, z, a, b], i) =>
    `<linearGradient id="s${i}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>` +
    `<path transform="translate(${x} ${y}) scale(${z / 24})" d="M12 0C12.9 7.5 16.5 11.1 24 12C16.5 12.9 12.9 16.5 12 24C11.1 16.5 7.5 12.9 0 12C7.5 11.1 11.1 7.5 12 0Z" fill="url(#s${i})"/>`).join('');
  const single = s.chips.length === 1 && s.chips[0].x === 0;
  const chips = s.chips.map(c => chipSvg(c, single ? W : undefined)).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
<defs>
<clipPath id="card"><rect width="${W}" height="${H}" rx="28"/></clipPath>
<filter id="chip" x="-30%" y="-40%" width="160%" height="200%"><feDropShadow dx="0" dy="10" stdDeviation="12" flood-color="#0F0F1F" flood-opacity="0.10"/></filter>
<filter id="glow" x="-50%" y="-200%" width="200%" height="500%"><feGaussianBlur stdDeviation="12"/></filter>
<filter id="floor" x="-50%" y="-200%" width="200%" height="500%"><feGaussianBlur stdDeviation="5"/></filter>
</defs>
<rect width="${W}" height="${H}" fill="#FFFFFF"/>
<g clip-path="url(#card)">
<rect width="${W}" height="${H}" fill="#EEF0F5"/>
<g fill="#C8CBD6" fill-opacity="0.55">${dots}</g>
<ellipse cx="${s.mylo.cx}" cy="${s.mylo.bottom - 6}" rx="${mw * 0.72}" ry="${mw * 0.16}" fill="#FFFFFF" fill-opacity="0.95" filter="url(#glow)"/>
<ellipse cx="${s.mylo.cx}" cy="${s.mylo.bottom - 4}" rx="${mw * 0.42}" ry="${mw * 0.05}" fill="#1D1D22" fill-opacity="0.10" filter="url(#floor)"/>
${mylo.replace(/^<svg[^>]*>/, `<svg x="${mx}" y="${my}" width="${mw}" height="${mh}" viewBox="0 0 300 360">`)}
${sparkles}
${chips}
</g>
<rect x="1" y="1" width="${W - 2}" height="${H - 2}" rx="27" fill="none" stroke="#FFFFFF" stroke-width="2"/>
</svg>`;
}

const render = (svg: string) => new Resvg(svg, { fitTo: { mode: 'width', value: W * SCALE }, font: fontOpts() }).render();

export function heroPng(kind: HeroKind, name: string | null, look: Partial<Look> | null, parts: Parts) {
  return render(sceneSvg(kind, name, look, parts, 22)).asPng();
}

/* The waving GIF. Frame 1 is a full picture (Outlook on a computer shows only
   that one, so it is the arm-raised pose); later frames hold only the pixels
   that changed and leave the rest see-through. */
export function heroGif(kind: HeroKind, name: string | null, look: Partial<Look> | null, parts: Parts) {
  const angles = [22, 12, 2, 12, 22, 30, 22, 12, 2, 12, 22];
  const frames = angles.map(a => render(sceneSvg(kind, name, look, parts, a)));
  const w = frames[0].width, h = frames[0].height;
  const px = frames.map(f => new Uint8Array(f.pixels));
  const palette = quantize(px[0], 255);
  while (palette.length < 255) palette.push([0, 0, 0]);
  const T = 255; palette.push([255, 0, 255]);
  const gif = GIFEncoder();
  let prev = dither(px[0], w, h, palette, null, null);
  gif.writeFrame(prev, w, h, { palette, delay: 900 });
  for (let i = 1; i < px.length; i++) {
    const cur = dither(px[i], w, h, palette, px[i - 1], T);
    gif.writeFrame(cur, w, h, { palette, delay: i === px.length - 1 ? 1100 : 80, transparent: true, transparentIndex: T, dispose: 1 });
    prev = cur;
  }
  gif.finish();
  return gif.bytes();
}

/* Floyd-Steinberg over the pixels that differ from the previous frame (all
   of them for the first frame); unchanged pixels take index `skip`. */
function dither(px: Uint8Array, w: number, h: number, palette: number[][], before: Uint8Array | null, skip: number | null) {
  const buf = new Float32Array(w * h * 3);
  for (let i = 0, j = 0; i < px.length; i += 4, j += 3) { buf[j] = px[i]; buf[j + 1] = px[i + 1]; buf[j + 2] = px[i + 2]; }
  const out = new Uint8Array(w * h);
  const usable = skip === null ? palette : palette.slice(0, skip);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = y * w + x, i4 = p * 4;
    if (before && skip !== null && px[i4] === before[i4] && px[i4 + 1] === before[i4 + 1] && px[i4 + 2] === before[i4 + 2]) { out[p] = skip; continue; }
    const j = p * 3;
    const r = Math.max(0, Math.min(255, buf[j])), g = Math.max(0, Math.min(255, buf[j + 1])), b = Math.max(0, Math.min(255, buf[j + 2]));
    const k = nearestColorIndex(usable, [r, g, b]); out[p] = k;
    const [pr, pg, pb] = palette[k]; const er = r - pr, eg = g - pg, eb = b - pb;
    const add = (xx: number, yy: number, f: number) => { if (xx < 0 || xx >= w || yy >= h) return; const q = (yy * w + xx) * 3; buf[q] += er * f; buf[q + 1] += eg * f; buf[q + 2] += eb * f; };
    add(x + 1, y, 7 / 16); add(x - 1, y + 1, 3 / 16); add(x, y + 1, 5 / 16); add(x + 1, y + 1, 1 / 16);
  }
  return out;
}
