'use client';

/* Sharp pictures and saving them where photos go.

   Drawing an SVG onto a canvas: iPhones paint it at the SVG's own small
   size first and then stretch it, which is why saved Mylos came out soft.
   crispImage gives the SVG a big width and height before it is drawn, so
   it is painted at full detail.

   Saving: a web app cannot write into the gallery by itself. On an iPhone
   or iPad the share sheet's "Save Image" puts it in Photos, so we open that
   (a plain download lands in Files). On Android a download goes into the
   gallery's Download album, so we download. On a computer, a download. */

const isSvg = (src: string) => /^data:image\/svg\+xml/.test(src) || /\.svg(\?|#|$)/i.test(src);

async function svgText(src: string) {
  if (src.startsWith('data:')) {
    const i = src.indexOf(',');
    const head = src.slice(0, i); const body = src.slice(i + 1);
    return head.includes(';base64') ? atob(body) : decodeURIComponent(body);
  }
  const r = await fetch(src);
  return r.text();
}

export function loadImg(src: string) {
  return new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.decoding = 'async'; i.onload = () => ok(i); i.onerror = no; i.src = src; });
}

/* An SVG painted at `px` on its longer side; anything else as it is. */
export async function crispImage(src: string, px = 2400): Promise<HTMLImageElement> {
  if (!isSvg(src)) return loadImg(src);
  try {
    const text = await svgText(src);
    const vb = text.match(/viewBox\s*=\s*["']\s*[-\d.]+[\s,]+[-\d.]+[\s,]+([\d.]+)[\s,]+([\d.]+)/i);
    const vw = vb ? parseFloat(vb[1]) : 300, vh = vb ? parseFloat(vb[2]) : 300;
    const k = px / Math.max(vw, vh);
    const w = Math.round(vw * k), h = Math.round(vh * k);
    const sized = text.replace(/<svg\b([^>]*)>/i, (_m, attrs: string) =>
      `<svg${attrs.replace(/\s(width|height)\s*=\s*["'][^"']*["']/gi, '')} width="${w}" height="${h}">`);
    const url = URL.createObjectURL(new Blob([sized], { type: 'image/svg+xml' }));
    const img = await loadImg(url);
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    return img;
  } catch { return loadImg(src); }
}

const ios = () => typeof navigator !== 'undefined' && (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));

/* Saves a picture: Photos on iPhone (through Save Image), the gallery on
   Android, Downloads on a computer. Returns 'shared' when the sheet opened. */
export async function savePicture(blob: Blob, name: string, title?: string): Promise<'shared' | 'saved' | 'closed'> {
  const file = new File([blob], name, { type: blob.type || 'image/png' });
  if (ios() && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title }); return 'shared'; }
    catch (e) { if ((e as Error).name === 'AbortError') return 'closed'; }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return 'saved';
}
