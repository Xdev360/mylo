import { GEMS, SPARKLE, WINGS, glass, markFace, markShape, pressFilter, type Gem } from './gem';
import { faceSvg } from '@/lib/mylo/parts';
import { ARM_PATHS, BODY_PATH } from '@/lib/mylo/shape';
import { COLOURS, HEX, type Card, type Colour } from '@/lib/games/rush';

/* The Mylo Cards deck, in the brand's own material: every card is a slab of
   the level badges' glass with its number pressed in, and one small Mylo
   leaning in from the edge. Any colour and Pick 4 are Supernova. */
const CARD_GEM: Record<Colour, Gem> = { red: GEMS.blaze, blue: GEMS.blue, yellow: GEMS.spark, green: GEMS.green };
const gemOf = (c: Card['colour']): Gem => (c === 'any' ? GEMS.nova : CARD_GEM[c === 'white' ? 'green' : c]);
type F = [string, string];
const FACES: F[] = [['linked', 'smile'], ['happy', 'smile'], ['wink', 'tongue'], ['happy', 'laugh'], ['wide', 'ooh'], ['love', 'smile'], ['closed', 'smile'], ['starry', 'grin'], ['wink', 'smile'], ['starry', 'laugh']];

/* The small Mylo at the edge: soft white with a breath of the card's colour. */
function peek(f: F, g: Gem, u: string, x: number, y: number, k: number, r: number, tint?: string) {
  return `<g transform="translate(${x} ${y}) rotate(${r}) scale(${k}) translate(-150 -200)"><defs><linearGradient id="pk${u}" x1=".2" y1="0" x2=".9" y2="1"><stop offset=".35" stop-color="#fff"/><stop offset="1" stop-color="${tint ?? g.mid}"/></linearGradient></defs><g fill="${g.deep}" opacity=".18" transform="translate(6 12)"><path d="${BODY_PATH}"/></g><g transform="scale(3)" fill="${tint ?? g.mid}">${ARM_PATHS.map(a => `<path d="${a}"/>`).join('')}</g><path d="${BODY_PATH}" fill="url(#pk${u})"/>${faceSvg(f[0], f[1], ['blush'])}</g>`;
}
export const kigu = (c: Colour, f: [string, string, string[]], u: string) => `<g transform="translate(0 0)">${peek([f[0], f[1]], CARD_GEM[c], u, 150, 200, 1, 0)}</g>`;

export function cardSvg(card: Card, u: string) {
  const g = gemOf(card.colour);
  const word = card.k === 'two' ? '+2' : card.k === 'four' ? '+4' : card.k ? '' : String(card.n);
  const f = FACES[Math.max(0, card.n)] ?? FACES[0], cut = (s: string) => `<g clip-path="url(#gc${u})">${s}</g>`;
  const big = word ? `<text x="${word.length > 1 ? 96 : 98}" y="${word.length > 1 ? 172 : 184}" text-anchor="middle" font-size="${word.length > 1 ? 98 : 142}" font-weight="600" letter-spacing="${word.length > 1 ? -7 : -4}" fill="${g.deep}">${word}</text>`
    : card.k === 'hold' ? `<g fill="${g.deep}"><rect x="62" y="98" width="25" height="86" rx="12.500"/><rect x="109" y="98" width="25" height="86" rx="12.500"/></g>`
    : card.k === 'back' ? `<g fill="none" stroke="${g.deep}" stroke-width="17" stroke-linecap="round" stroke-linejoin="round"><path d="M52 122h88l-22-22M148 162H60l22 22"/></g>`
    : `<g transform="translate(-26 26) scale(1.560)"><path d="${WINGS}" fill="${g.deep}" fill-opacity=".85"/><g transform="translate(49.500 47) scale(.203)">${markShape('#fff').replace('<g ', '<g fill-opacity=".62" ')}</g></g>`;
  const face = card.k === 'any' ? `<g transform="translate(-26 26) scale(1.560) translate(49.500 47) scale(.203)">${markFace({ face: 'laugh' }, g.deep)}</g>` : '';
  const edge = card.k === 'any' ? COLOURS.map((c, i) => `<circle cx="${61 + i * 26}" cy="258" r="9.500" fill="${HEX[c]}" stroke="#fff" stroke-width="3.500"/>`).join('')
    : card.k === 'four' ? cut(COLOURS.map((c, i) => peek(FACES[[1, 3, 2, 9][i]], CARD_GEM[c], `${u}${i}`, 34 + i * 44, 266 + (i % 2) * 7, .175, (i - 1.500) * 7, CARD_GEM[c].mid)).join(''))
    : card.k === 'two' ? cut(peek(FACES[1], g, `${u}a`, 118, 268, .23, -10) + peek(FACES[2], g, `${u}b`, 160, 262, .25, 10))
    : cut(peek(card.k === 'hold' ? ['closed', 'tiny'] : card.k === 'back' ? ['dizzy', 'ooh'] : f, g, `${u}p`, 154, 258, .3, -9));
  const corner = word ? `<text x="${word.length > 1 ? 22 : 24}" y="48" font-size="${word.length > 1 ? 28 : 34}" font-weight="600" letter-spacing="-1.500" fill="${g.deep}">${word}</text>`
    : card.k === 'any' ? COLOURS.map((c, i) => `<circle cx="${30 + (i % 2) * 14}" cy="${30 + Math.floor(i / 2) * 14}" r="6" fill="${HEX[c]}" stroke="#fff" stroke-width="2"/>`).join('')
    : card.k === 'hold' ? `<path d="M29 27v19M41 27v19" stroke="${g.deep}" stroke-width="7" stroke-linecap="round"/>` : `<path d="M24 31h23l-6-6M48 43H25l6 6" stroke="${g.deep}" stroke-width="4.500" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
  return `<defs>${pressFilter(`pr${u}`, g.deep, 1.700)}<linearGradient id="ro${u}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff"/><stop offset="1" stop-color="${g.rim}"/></linearGradient></defs>`
    + `<rect width="200" height="300" rx="28" fill="url(#ro${u})"/>` + glass(u, g, '<rect x="10" y="10" width="180" height="280" rx="20"/>', 10, 10, 180, 280)
    + [[160, 52, 1.700], [176, 74, .8], [30, 214, 1.300], [44, 236, .7]].map(([x, y, k]) => `<path d="${SPARKLE}" transform="translate(${x} ${y}) scale(${k})" fill="#fff"/>`).join('')
    + `<g filter="url(#pr${u})">${big}</g>${face}${edge}${corner}`;
}

/* The back: black glass, and one gem with your Mylo's face pressed in. */
export function backSvg(gem: string) {
  return `<defs><linearGradient id="bk" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#4B4B57"/><stop offset=".5" stop-color="#26262D"/><stop offset="1" stop-color="#0E0E12"/></linearGradient><radialGradient id="bw"><stop stop-color="#fff" stop-opacity=".34"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><linearGradient id="be" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".5"/><stop offset=".4" stop-color="#fff" stop-opacity=".04"/></linearGradient><clipPath id="bq"><rect x="10" y="10" width="180" height="280" rx="20"/></clipPath></defs>`
    + `<rect width="200" height="300" rx="28" fill="#fff"/><g clip-path="url(#bq)"><rect width="200" height="300" fill="url(#bk)"/><ellipse cx="76" cy="44" rx="92" ry="52" transform="rotate(-12 76 44)" fill="url(#bw)"/><rect x="10" y="10" width="180" height="280" rx="20" fill="none" stroke="url(#be)" stroke-width="7"/></g>`
    + `<g transform="translate(100 150) scale(.9) translate(-80 -80)">${gem}</g>` + [[42, 52, 1.500], [160, 246, 1.500], [150, 58, .8], [50, 240, .8]].map(([x, y, k]) => `<path d="${SPARKLE}" transform="translate(${x} ${y}) scale(${k})" fill="#fff" opacity=".8"/>`).join('');
}
