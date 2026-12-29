import { Resvg } from '@resvg/resvg-js';
import { GIFEncoder, quantize, nearestColorIndex } from 'gifenc';
import { myloSvg, partsNeeded, type Parts } from '@/lib/mylo/svg';
import type { Look } from '@/lib/mylo/data';

/* Pictures of a person's Mylo for places outside the app (emails, link
   cards): a still PNG, or a GIF of Mylo waving (GIFs play in almost every
   email app; Outlook on a computer shows the first frame, so that frame is a
   good still on its own). */

export async function loadParts(look: Partial<Look> | null | undefined, origin: string): Promise<Parts> {
  const out: Parts = {};
  const urls = partsNeeded({ extras: [], ...(look ?? {}) } as Look);
  await Promise.all(urls.map(async u => { try { const r = await fetch(origin + u); if (r.ok) out[u] = await r.text(); } catch { /* skip that piece */ } }));
  return out;
}

const raster = (svg: string, width: number, bg?: string) => new Resvg(svg, { fitTo: { mode: 'width', value: width }, ...(bg ? { background: bg } : {}) }).render();

export function myloPng(look: Partial<Look> | null | undefined, parts: Parts, width = 600, opts: { wave?: number; face?: string } = {}) {
  return raster(myloSvg(look, parts, opts), width).asPng();
}

/* Mylo waving: the arm swings up and back with a small bounce. */
export function myloWaveGif(look: Partial<Look> | null | undefined, parts: Parts, width = 240, bg = '#ECEEF4') {
  const angles = [0, 9, 18, 27, 18, 9, 0, 9, 18, 27, 18, 9];
  const frames = angles.map(a => raster(myloSvg(look, parts, { wave: a, face: 'happy' }), width, bg));
  const w = frames[0].width, h = frames[0].height;
  const gif = GIFEncoder();
  // One palette from a middle frame keeps colours steady between frames;
  // dithering keeps Mylo's soft shading smooth instead of banded.
  const palette = quantize(new Uint8Array(frames[3].pixels), 256);
  const idx = frames.map(f => dither(new Uint8Array(f.pixels), w, h, palette));
  idx.forEach(ix => gif.writeFrame(ix, w, h, { palette, delay: 90 }));
  // A pause with the arm down between waves.
  gif.writeFrame(idx[0], w, h, { palette, delay: 900 });
  gif.finish();
  return gif.bytes();
}

/* Floyd-Steinberg: each pixel takes the nearest palette colour and passes
   the difference on to its neighbours. */
function dither(px: Uint8Array, w: number, h: number, palette: number[][]) {
  const buf = new Float32Array(w * h * 3);
  for (let i = 0, j = 0; i < px.length; i += 4, j += 3) { buf[j] = px[i]; buf[j + 1] = px[i + 1]; buf[j + 2] = px[i + 2]; }
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const j = (y * w + x) * 3;
    const r = Math.max(0, Math.min(255, buf[j])), g = Math.max(0, Math.min(255, buf[j + 1])), b = Math.max(0, Math.min(255, buf[j + 2]));
    const k = nearestColorIndex(palette, [r, g, b]); out[y * w + x] = k;
    const [pr, pg, pb] = palette[k]; const er = r - pr, eg = g - pg, eb = b - pb;
    const add = (xx: number, yy: number, f: number) => { if (xx < 0 || xx >= w || yy >= h) return; const q = (yy * w + xx) * 3; buf[q] += er * f; buf[q + 1] += eg * f; buf[q + 2] += eb * f; };
    add(x + 1, y, 7 / 16); add(x - 1, y + 1, 3 / 16); add(x, y + 1, 5 / 16); add(x + 1, y + 1, 1 / 16);
  }
  return out;
}
