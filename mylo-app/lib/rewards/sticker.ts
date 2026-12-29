import { ARM_PATHS, BODY_PATH } from '@/lib/mylo/shape';
import { GEMS, GLYPH, HEX_IN, HEX_OUT, SPARKLE, WINGS, glass, markFace, markShape, pressFilter, type GemId } from './gem';
import { armShade, lightSvg, lookFace, skinOf } from '@/lib/mylo/parts';
import { COLOURS, STYLES, WEAR, DEFAULT_LOOK, type Look } from '@/lib/mylo/data';

/* Badges: the gem of the levels, with the Mylo mark pressed into it (wearing
   your own eyes and smile) and, at the edge, one small sign of what it is for.
   Not earned yet: clear grey glass, asleep. One string draws it on every
   screen and in the picture you download. */
/* Which gem, and the small sign at its edge. Colours come from the levels. */
type Art = { gem: GemId; sign: keyof typeof GLYPH | '25' | '5K' | '10K'; wings?: boolean };
const STICKER_ART: Record<string, Art> = {
  streak_3: { gem: 'spark', sign: 'flame' }, streak_7: { gem: 'beacon', sign: 'crown' }, first_goal: { gem: 'teal', sign: 'flag' }, room_duo: { gem: 'blaze', sign: 'heart' },
  streak_14: { gem: 'flame', sign: 'bolt' }, goals_25: { gem: 'blue', sign: '25' }, streak_21: { gem: 'wildfire', sign: 'flame' }, streak_30: { gem: 'nova', sign: 'star', wings: true },
  // Stride
  st_first: { gem: 'green', sign: 'shoe' }, st_early: { gem: 'spark', sign: 'sun' }, st_five: { gem: 'blue', sign: '5K' }, st_night: { gem: 'wildfire', sign: 'moon' },
  st_three: { gem: 'blaze', sign: 'bolt' }, st_ten: { gem: 'beacon', sign: '10K' }, st_far: { gem: 'flame', sign: 'peak' }, st_streak: { gem: 'nova', sign: 'flame', wings: true }
};

export const wearFiles = (look: Look) => {
  const st = look.style ? STYLES.find(s => s.id === look.style) : null;
  if (st) return [`/figma/world/style/${st.art}.svg`];
  return [...look.extras.filter(e => e !== look.outfit), ...(look.outfit ? [look.outfit] : [])].filter(id => WEAR[id]).map(id => `/figma/world/mylo/wear-${id}.svg`);
};

/* A person's Mylo as svg parts in its own 300 x 360 box, outlined in white
   like a cut-out sticker so it stands off any colour. */
export function myloPart(raw: Partial<Look> | null | undefined, u: string, o: { asleep?: boolean; art?: (p: string) => string; face?: string; outline?: boolean } = {}) {
  const look = { ...DEFAULT_LOOK, ...(raw ?? {}), extras: raw?.extras ?? [] } as Look;
  const art = o.art ?? (p => p);
  const st = look.style && !o.asleep ? STYLES.find(s => s.id === look.style) : null;
  if (st) return `<image href="${art(`/figma/world/style/${st.art}.svg`)}" width="300" height="360"/>`;
  const sk = o.asleep ? null : skinOf(look.skin);
  const c = o.asleep ? { body: '#F4F4F8', shade: '#D3D3DE' } : sk ?? COLOURS.find(x => x.id === look.colour) ?? COLOURS[0];
  const arm = sk?.arm ?? c.body;
  let s = `<defs><clipPath id="b${u}"><path d="${BODY_PATH}"/></clipPath>${armShade(u, arm, c.shade)}</defs>`;
  if (o.outline !== false) s += `<g fill="#fff" stroke="#fff" stroke-width="15" stroke-linejoin="round"><path d="${BODY_PATH}"/><g transform="scale(3)" stroke-width="5">${ARM_PATHS.map(a => `<path d="${a}"/>`).join('')}</g></g>`;
  s += `<g transform="scale(3)">${ARM_PATHS.map(a => `<path d="${a}" fill="url(#ag${u})" stroke="${arm}" stroke-width=".3"/>`).join('')}</g>`;
  s += `<path d="${BODY_PATH}" fill="${c.body}"/><g clip-path="url(#b${u})">${sk ? sk.pattern : ''}${lightSvg(u, c.shade)}</g>`;
  s += o.asleep ? `<g fill="none" stroke="#8E8E9B" stroke-width="8" stroke-linecap="round"><path d="M96 208c8 10 20 10 28 0M176 208c8 10 20 10 28 0M138 238c7 6 17 6 24 0"/></g>` : o.face ? lookFace({ face: o.face }) : lookFace(look);
  if (!o.asleep) for (const w of wearFiles(look)) {
    const size = WEAR[w.match(/wear-(.+)\.svg$/)![1]];
    s += `<image href="${art(w)}" y="${360 - size.h}" width="${size.w}" height="${size.h}"/>`;
  }
  return s;
}

export function stickerSvg(id: string, look: Partial<Look> | null | undefined, u: string, o: { earned?: boolean } = {}) {
  const earned = o.earned !== false, a = STICKER_ART[id] ?? STICKER_ART.streak_3;
  const g = earned ? GEMS[a.gem] : GEMS.off, text = !(a.sign in GLYPH);
  const wing = a.wings ? `<g filter="url(#pr${u})"><path d="${WINGS}" fill="${g.deep}" fill-opacity=".8"/></g>` : '';
  const twinkle = [[47, 53, 1.1], [117, 58, .95], [40, 108, .7], [106, 32, .7]].map(([x, y, k], i) => `<g transform="translate(${x} ${y}) scale(${k})"><path class="gem-spark" style="animation-delay:-${i * .8}s" d="${SPARKLE}" fill="#fff"/></g>`).join('');
  return `<defs>${pressFilter(`pr${u}`, g.deep)}<linearGradient id="ro${u}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="${g.rim}"/></linearGradient><linearGradient id="cg${u}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${earned ? g.tone : '#B4B4BF'}"/><stop offset=".85" stop-color="${earned ? g.deep : '#8C8C98'}"/></linearGradient></defs>`
    + `<path d="${HEX_OUT}" fill="url(#ro${u})"/>` + glass(u, g, `<path d="${HEX_IN}"/>`, 26, 21, 108, 118)
    + wing + `<g class="stk-mylo"><g filter="url(#pr${u})"><g transform="translate(${a.wings ? '49.500 47' : '46 42.500'}) scale(${a.wings ? .203   : .226})">${markShape(earned ? '#fff' : '#F7F7F9').replace('<g ', `<g fill-opacity="${earned ? .62 : .8}" `)}</g></g>`
    + `<g transform="translate(${a.wings ? '49.500 47' : '46 42.500'}) scale(${a.wings ? .203   : .226})">${markFace(look, g.deep, !earned)}</g></g>`
    + (earned ? twinkle : '')
    + `<g class="stk-prop"><g transform="translate(125 123)"><g transform="scale(.33) translate(-80 -80)"><path d="${HEX_OUT}" fill="#fff"/><path d="${HEX_IN}" fill="url(#cg${u})"/></g>${text ? `<text y="${a.sign.length > 2 ? 3.6 : 4.2}" text-anchor="middle" font-size="${a.sign.length > 2 ? 10 : 12.500}" font-weight="600" letter-spacing="-.4" fill="#fff">${a.sign}</text>` : `<g transform="scale(.86) translate(-12 -12)"><path d="${GLYPH[a.sign as keyof typeof GLYPH]}" fill="#fff"/></g>`}</g></g>`
    + `<g clip-path="url(#gc${u})"><rect class="stk-shine" x="-60" y="-10" width="30" height="200" fill="#fff" opacity="0" transform="rotate(22 80 80)"/></g>`;
}

/* Just the gem with the mark, for the back of a card. */
export function gemMark(look: Partial<Look> | null | undefined, u: string, gem: GemId = 'nova') {
  const g = GEMS[gem], at = 'translate(46 42.500) scale(.226)';
  return `<defs>${pressFilter(`pr${u}`, g.deep)}</defs><path d="${HEX_OUT}" fill="#fff" fill-opacity=".92"/>${glass(u, g, `<path d="${HEX_IN}"/>`, 26, 21, 108, 118)}<g filter="url(#pr${u})"><g transform="${at}">${markShape('#fff').replace('<g ', '<g fill-opacity=".62" ')}</g></g><g transform="${at}">${markFace(look, g.deep)}</g>`;
}
