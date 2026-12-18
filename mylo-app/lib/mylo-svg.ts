/* A person's Mylo as one SVG string, drawn the same way as on screen
   (components/world/Mylo.tsx) but with no client code, so the server can
   turn it into a picture for emails and link cards. `wave` raises the right
   arm at an angle (the waving GIF steps it back and forth). */
import { BODY_PATH, ARM_PATHS } from './mylo-shape';
import { armShade, lightSvg, lookFace, skinOf } from './mylo-parts';
import { COLOURS, STYLES, WEAR, DEFAULT_LOOK, type Look } from './world-data';

export type Parts = Record<string, string>; // wear or style id -> its SVG file text

export function partsNeeded(look: Look) {
  const style = look.style ? STYLES.find(s => s.id === look.style) : null;
  if (style) return [`/figma/world/style/${style.art}.svg`];
  return [...look.extras.filter(e => e !== look.outfit), ...(look.outfit ? [look.outfit] : [])].filter(id => WEAR[id]).map(id => `/figma/world/mylo/wear-${id}.svg`);
}

const b64 = (s: string) => Buffer.from(s, 'utf8').toString('base64');

export function myloSvg(raw: Partial<Look> | null | undefined, parts: Parts, opts: { wave?: number; face?: string; shadow?: boolean } = {}) {
  const look: Look = { ...DEFAULT_LOOK, ...(raw ?? {}), extras: raw?.extras ?? [] } as Look;
  const style = look.style ? STYLES.find(s => s.id === look.style) : null;
  const open = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 360" width="300" height="360">';
  if (style) {
    const art = parts[`/figma/world/style/${style.art}.svg`];
    return art ? `${open}<image href="data:image/svg+xml;base64,${b64(art)}" x="0" y="0" width="300" height="360"/></svg>` : `${open}</svg>`;
  }
  const id = 'm';
  const sk = skinOf(look.skin);
  const c = sk ?? COLOURS.find(x => x.id === look.colour) ?? COLOURS[0];
  const arm = sk?.arm ?? c.body;
  const face = opts.face ? lookFace({ face: opts.face }) : lookFace(look);
  const waving = typeof opts.wave === 'number';
  let s = open + `<defs><clipPath id="b${id}"><path d="${BODY_PATH}"/></clipPath>${armShade(id, arm, c.shade)}</defs>`;
  if (opts.shadow !== false) s += `<ellipse cx="150" cy="347" rx="95" ry="11" fill="#1D1D22" fill-opacity="0.1"/>`;
  if (waving) s += `<g transform="rotate(${opts.wave} 258 246)"><path d="${ARM_PATHS[1]}" transform="matrix(3 0 0 -3 0 480)" fill="${arm}" stroke="${arm}" stroke-width=".5"/></g>`;
  s += `<g transform="scale(3)">${ARM_PATHS.map((a, i) => (waving && i === 1 ? '' : `<path d="${a}" fill="url(#ag${id})" stroke="${arm}" stroke-width=".3"/>`)).join('')}</g>`;
  s += `<path d="${BODY_PATH}" fill="${c.body}"/>`;
  s += `<g clip-path="url(#b${id})">${sk ? sk.pattern : ''}${lightSvg(id, c.shade)}</g>`;
  s += face;
  for (const w of [...look.extras.filter(e => e !== look.outfit), ...(look.outfit ? [look.outfit] : [])]) {
    const size = WEAR[w]; const art = parts[`/figma/world/mylo/wear-${w}.svg`];
    if (!size || !art) continue;
    s += `<image href="data:image/svg+xml;base64,${b64(art)}" x="0" y="${360 - size.h}" width="${size.w}" height="${size.h}"/>`;
  }
  return s + '</svg>';
}
