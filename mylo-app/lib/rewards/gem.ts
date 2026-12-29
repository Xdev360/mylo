import { ARM_PATHS, BODY_PATH } from '@/lib/mylo/shape';
import { faceSvg, READY } from '@/lib/mylo/parts';

/* The Mylo gem: the glossy look of the level badges (Spark to Supernova in
   Figma), as one material that badges and cards share. Light at the top, the
   level's colour pooling at the bottom, and marks pressed into the glass. */
export type Gem = { rim: string; hi: string; mid: string; tone: string; deep: string; nova?: boolean };
export const GEMS = {
  spark: { rim: '#FFF8E6', hi: '#FFF8E6', mid: '#F8E09A', tone: '#E2AC2C', deep: '#8A6206' },
  ember: { rim: '#FFF1DC', hi: '#FFF1DC', mid: '#FBD19A', tone: '#E39A48', deep: '#8F5312' },
  flame: { rim: '#FFE3D2', hi: '#FFE3D2', mid: '#FDB78D', tone: '#F97316', deep: '#A33F00' },
  blaze: { rim: '#FFE1DD', hi: '#FFE1DD', mid: '#F8AFA6', tone: '#EF5B4C', deep: '#A3241A' },
  beacon: { rim: '#FDE4F0', hi: '#FDE4F0', mid: '#F6B5D4', tone: '#EC4899', deep: '#A11562' },
  wildfire: { rim: '#F2E6FE', hi: '#F2E6FE', mid: '#D8BDF8', tone: '#A855F7', deep: '#6A1FB8' },
  teal: { rim: '#DDF7F2', hi: '#DDF7F2', mid: '#A6E9DE', tone: '#2DD4BF', deep: '#0B7568' },
  blue: { rim: '#E1ECFE', hi: '#E1ECFE', mid: '#AFC9FA', tone: '#3B82F6', deep: '#1849A9' },
  green: { rim: '#E0F7E6', hi: '#E0F7E6', mid: '#A8E6BC', tone: '#2FBF6B', deep: '#0E6B38' },
  nova: { rim: '#E8EAFB', hi: '#FFE7A3', mid: '#F3B6E6', tone: '#9C8BFF', deep: '#4A56B8', nova: true },
  off: { rim: '#F1F1F4', hi: '#FAFAFB', mid: '#E6E6EB', tone: '#C6C6CF', deep: '#8C8C98' }
} satisfies Record<string, Gem>;
export type GemId = keyof typeof GEMS;

export const HEX_OUT = 'M65 13.660C74.282 8.301 85.718 8.301 95 13.660L129.952 33.840C139.234 39.199 144.952 49.103 144.952 59.821V100.179C144.952 110.897 139.234 120.801 129.952 126.160L95 146.340C85.718 151.699 74.282 151.699 65 146.340L30.048 126.160C20.766 120.801 15.048 110.897 15.048 100.179V59.821C15.048 49.103 20.766 39.199 30.048 33.840L65 13.660Z';
export const HEX_IN = 'M68 24.928C75.426 20.641 84.574 20.641 92 24.928L121.694 42.072C129.119 46.359 133.694 54.282 133.694 62.856V97.144C133.694 105.718 129.119 113.641 121.694 117.928L92 135.072C84.574 139.359 75.426 139.359 68 135.072L38.306 117.928C30.881 113.641 26.306 105.718 26.306 97.144V62.856C26.306 54.282 30.881 46.359 38.306 42.072L68 24.928Z';
export const SPARKLE = 'M0-5C.5-1.700 1.700-.5 5 0 1.700.5.5 1.700 0 5-.5 1.700-1.700.5-5 0-1.700-.5-.5-1.700 0-5Z';

/* Pressed into the glass: shade along the top inside, light along the bottom. */
export const pressFilter = (id: string, deep: string, k = 1) =>
  `<filter id="${id}" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB"><feComponentTransfer in="SourceAlpha" result="a"><feFuncA type="linear" slope="6"/></feComponentTransfer><feOffset in="a" dy="${2.4 * k}" result="o"/><feGaussianBlur in="o" stdDeviation="${1.5 * k}" result="b"/><feComposite in="a" in2="b" operator="out" result="i"/><feFlood flood-color="${deep}" flood-opacity=".5"/><feComposite in2="i" operator="in" result="shade"/><feOffset in="a" dy="${1.4 * k}" result="l"/><feGaussianBlur in="l" stdDeviation="${.3 * k}" result="lb"/><feFlood flood-color="#fff" flood-opacity=".95"/><feComposite in2="lb" operator="in" result="r0"/><feComposite in="r0" in2="a" operator="out" result="rim"/><feMerge><feMergeNode in="rim"/><feMergeNode in="SourceGraphic"/><feMergeNode in="shade"/></feMerge></filter>`;

/* The coloured glass inside any shape: gradient, a soft window of light, a
   bright lip on top and the colour gathering below. w and h are the box. */
export function glass(u: string, g: Gem, shape: string, x: number, y: number, w: number, h: number) {
  const s = w / 108;
  const fill = g.nova
    ? `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#F3C3E0"/><g class="gem-aura" filter="url(#nb${u})"><circle cx="${x + w * .2}" cy="${y + h * .14}" r="${w * .46}" fill="#FFE08A"/><circle cx="${x + w * .1}" cy="${y + h * .6}" r="${w * .4}" fill="#FFAE8C"/><circle cx="${x + w * .86}" cy="${y + h * .28}" r="${w * .4}" fill="#F49BE0"/><circle cx="${x + w * .8}" cy="${y + h * .86}" r="${w * .56}" fill="#8F86FF"/><circle cx="${x + w * .3}" cy="${y + h}" r="${w * .36}" fill="#7FB6FF"/></g>`
    : `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#gf${u})"/>`;
  return `<defs><clipPath id="gc${u}">${shape}</clipPath><linearGradient id="gf${u}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${g.hi}"/><stop offset=".52" stop-color="${g.mid}"/><stop offset="1" stop-color="${g.tone}"/></linearGradient>`
    + `<radialGradient id="gw${u}"><stop stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><linearGradient id="gl${u}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff" stop-opacity=".95"/><stop offset=".35" stop-color="#fff" stop-opacity=".1"/><stop offset=".7" stop-color="${g.tone}" stop-opacity="0"/><stop offset="1" stop-color="${g.deep}" stop-opacity=".34"/></linearGradient>`
    + `${g.nova ? `<filter id="nb${u}" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="${11 * s}"/></filter>` : ''}</defs>`
    + `<g clip-path="url(#gc${u})">${fill}<ellipse cx="${x + w * .4}" cy="${y + h * .14}" rx="${w * .48}" ry="${h * .2}" transform="rotate(-12 ${x + w * .4} ${y + h * .14})" fill="url(#gw${u})"/><g fill="none" stroke="url(#gl${u})" stroke-width="${7 * s}">${shape}</g></g>`;
}

/* The Mylo mark, hands and all, in one tone. It wears the person's own eyes
   and smile, so the gem is theirs without shouting. 300 x 360 box. */
export function markFace(look: { face?: string; eyes?: string | null; mouth?: string | null } | null | undefined, ink: string, asleep = false) {
  if (asleep) return `<g fill="none" stroke="${ink}" stroke-width="10" stroke-linecap="round"><path d="M94 212c8 11 22 11 30 0M178 212c8 11 22 11 30 0"/></g>`;
  const ready = READY[look?.face ?? 'smile'] ?? READY.smile;
  const svg = faceSvg(look?.eyes || (look?.mouth ? 'linked' : ready.eyes), look?.mouth || (look?.eyes ? 'smile' : ready.mouth), []) ?? '';
  return svg.replace(/#[0-9a-fA-F]{6}\b/g, c => (/^#f{6}$/i.test(c) ? c : ink));
}
export const markShape = (fill: string) => `<g fill="${fill}"><path d="${BODY_PATH}"/><g transform="scale(3)">${ARM_PATHS.map(a => `<path d="${a}"/>`).join('')}</g></g>`;

/* What a badge or card is about, one tone, 24 x 24. */
export const GLYPH = {
  flame: 'M12.500 2c.6 3.400-1 4.900-2.400 6.600C8.800 10.200 7 12 7 15a5.500 5.500 0 0 0 11 .3c0-3.800-2.200-5.300-3.200-7.500C14 6 13.800 4 12.500 2Z',
  crown: 'm3.500 7 4.200 3.500L12 4.500l4.300 6L20.500 7l-1.700 9.500H5.200ZM5.500 18.500h13v2h-13Z',
  flag: 'M6 3.500a1.200 1.200 0 0 1 2.300-.3c3-1.500 5.500 1.300 9.700-.2v8.500c-4.200 1.500-6.700-1.300-9.700.2v9H6Z',
  heart: 'M12 20.500C6.500 16.700 3.500 13.700 3.500 9.700 3.500 7 5.500 5 8 5c1.700 0 3.100.9 4 2.300C12.900 5.900 14.300 5 16 5c2.500 0 4.500 2 4.500 4.700 0 4-3 7-8.500 10.800Z',
  bolt: 'M14 2 4.500 13.500h6L9 22l10.500-12.500h-6.300Z',
  star: 'm12 2.500 2.900 6 6.600.9-4.800 4.600 1.200 6.500L12 17.300l-5.900 3.200 1.200-6.500L2.500 9.400l6.600-.9Z',
  shoe: 'M3 7.500c1.800 1.600 3.600 1.500 5-.5l5.500 4.800c1.400 1.200 3 1.500 4.700 1.900 2 .5 2.800 1.600 2.800 3.300H3ZM3 18.500h18v1.700H3Z',
  sun: 'M12 7.200a4.800 4.800 0 1 1 0 9.600 4.800 4.800 0 0 1 0-9.600ZM11 1.500h2v3.500h-2ZM11 19h2v3.500h-2ZM1.500 11H5v2H1.500ZM19 11h3.500v2H19ZM4 5.400 5.400 4l2.500 2.500-1.400 1.400ZM16.100 17.500l1.400-1.400L20 18.600 18.600 20ZM18.600 4 20 5.400l-2.500 2.500-1.400-1.400ZM4 18.600l2.500-2.500 1.400 1.400L5.400 20Z',
  moon: 'M20.500 14.800A9 9 0 1 1 9.200 3.500a7.300 7.300 0 0 0 11.300 11.300Z',
  peak: 'm2 20 7.200-13c.6-1 1.900-1 2.500 0l2.600 4.700 1.200-1.900c.6-.9 1.800-.9 2.300 0L23 20Z'
};
export const WINGS = 'M51.065 69.600C40.042 66.844 34.531 69.600 34.531 77.866 37.287 83.378 42.109 86.133 48.998 86.133 40.731 88.889 37.976 93.022 40.731 98.533 44.865 102.666 50.376 102.666 57.265 98.533 51.754 102.666 51.065 106.800 55.198 110.933 60.709 112.311 64.842 109.555 67.598 102.666L51.065 69.600ZM108.932 69.600C119.954 66.844 125.465 69.600 125.465 77.866 122.710 83.378 117.887 86.133 110.998 86.133 119.265 88.889 122.021 93.022 119.265 98.533 115.132 102.666 109.621 102.666 102.732 98.533 108.243 102.666 108.932 106.800 104.798 110.933 99.287 112.311 95.154 109.555 92.398 102.666L108.932 69.600Z';
