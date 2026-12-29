import { crispImage } from '@/lib/core/picture';
import { myloPart, stickerSvg, wearFiles } from './sticker';
import { DEFAULT_LOOK, type Look } from '@/lib/mylo/data';

/* The same drawings as pictures, for downloads: clothes go inside the file,
   since a picture cannot fetch anything by itself. */
const cache = new Map<string, Promise<string>>();
const asData = (p: string) => { let c = cache.get(p); if (!c) { c = fetch(p).then(r => r.text()).then(t => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(t).replace(/'/g, '%27')}`); cache.set(p, c); } return c; };
async function artOf(look: Partial<Look>) {
  const files = wearFiles({ ...DEFAULT_LOOK, ...look, extras: look.extras ?? [] } as Look);
  const map = new Map(await Promise.all(files.map(async f => [f, await asData(f)] as const)));
  return (p: string) => map.get(p) ?? p;
}
const toImg = (inner: string, box: string, px: number) => crispImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" font-family="Figtree, sans-serif">${inner}</svg>`)}`, px);
export const stickerPicture = async (id: string, look: Partial<Look>) => toImg(stickerSvg(id, look, 'p'), '4 4 152 152', 1600);
export const myloPicture = async (look: Partial<Look>, face?: string, px = 900) => toImg(myloPart(face ? { ...look, eyes: null, mouth: null } : look, 'p', { art: await artOf(look), face, outline: false }), '-20 -60 340 420', px);
