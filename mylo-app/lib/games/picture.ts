'use client';

import { crispImage } from '@/lib/core/picture';
import { backSvg, cardSvg } from '@/lib/rewards/card-art';
import { tileValue } from './scrabble';
import type { Card } from './rush';
import type { Look } from '@/lib/mylo/data';
import { L, dressed, myloUrl } from '@/components/home3d/kit';

/* The picture you get when a game ends: what happened, big, with your own
   Mylo and the way to play. 9:16 for a story or a square for a post. */
type Words = { title: string; line: string; sub?: string };
export type Pic = Words & (
  | { game: 'chess'; board: (string | null)[]; last?: readonly number[]; flip?: boolean }
  | { game: 'rush'; card?: Card; won: boolean }
  | { game: 'scrabble'; word: string }
  | { game: 'hide' });
export type Shape = 'story' | 'square';
export const PLAY_AT = 'staymylo.com/play';
const BG: Record<Pic['game'], [string, string, string]> = { chess: ['#111114', '#ffffff', '#a9a9b3'], rush: ['#ffffff', '#0f0f12', '#5a5a62'], scrabble: ['#e6e4ec', '#0f0f12', '#5a5a62'], hide: ['#1c1f4a', '#ffffff', '#c3c6ec'] };
const svg = (vb: string, body: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" font-family="Figtree, sans-serif">${body}</svg>`)}`;

export async function drawPic(p: Pic, shape: Shape, raw: Partial<Look> | Record<string, unknown> | null): Promise<HTMLCanvasElement> {
  const W = 1080, H = shape === 'story' ? 1920 : 1080, tall = shape === 'story', c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d')!, font = getComputedStyle(document.body).fontFamily || 'Figtree, sans-serif', [bg, ink, soft] = BG[p.game], look = L(raw);
  await Promise.all([document.fonts?.load(`600 40px ${font}`).catch(() => []), dressed(look)]);
  const img = (src: string, px: number) => crispImage(src, px), M = 72;
  const text = (s: string, x: number, y: number, size: number, col: string, w = 600, align: CanvasTextAlign = 'left') => { g.font = `${w} ${size}px ${font}`; g.fillStyle = col; g.textAlign = align; g.fillText(s, x, y); return g.measureText(s).width; };
  const lines = (s: string, max: number, size: number) => { g.font = `600 ${size}px ${font}`; const out: string[] = []; let l = ''; for (const w of s.split(' ')) { const t = l ? `${l} ${w}` : w; if (g.measureText(t).width > max && l) { out.push(l); l = w; } else l = t; } out.push(l); return out; };
  const round = (x: number, y: number, w: number, h: number, r: number, col: string) => { g.fillStyle = col; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
  g.fillStyle = bg; g.fillRect(0, 0, W, H);

  // Top: the mark, then what happened.
  const top = tall ? 130 : 54, mark = await img('/brand/mylo-logo-96.webp?v=20261214', 96);
  g.drawImage(mark, M - 6, top, 76, 76); text('mylo', M + 84, top + 54, 46, ink);
  const size = tall ? 96 : 66, say = lines(p.title, W - M * 2, size).slice(0, 3); let y = top + (tall ? 190 : 148);
  g.letterSpacing = '-0.03em'; for (const l of say) { text(l, M, y, size, ink); y += size * 1.08; } g.letterSpacing = '0px';
  const foot = H - (tall ? 380 : 196), room = foot - y + size * .5; y -= size * .5;

  // Middle: the game itself.
  const mid = y + room / 2;
  if (p.game === 'chess') {
    const S = Math.min(W - M * 2, room - 40), x0 = (W - S) / 2, y0 = mid - S / 2, q = S / 8;
    g.save(); g.beginPath(); g.roundRect(x0, y0, S, S, 30); g.clip();
    const kinds = [...new Set(p.board.filter(Boolean) as string[])], art = new Map(await Promise.all(kinds.map(async k => [k, await img(`/figma/apps/piece-${k}.svg`, 300)] as const)));
    for (let i = 0; i < 64; i++) { const v = p.flip ? 63 - i : i, x = x0 + (i % 8) * q, yy = y0 + Math.floor(i / 8) * q; g.fillStyle = (i + Math.floor(i / 8)) % 2 ? '#a08568' : '#f0e6d2'; g.fillRect(x, yy, q + 1, q + 1); if (p.last?.includes(v)) { g.fillStyle = 'rgba(255,150,70,.6)'; g.fillRect(x, yy, q + 1, q + 1); } const a = p.board[v] ? art.get(p.board[v]!) : null; if (a) g.drawImage(a, x + q * .08, yy + q * .08, q * .84, q * .84); }
    g.restore();
  } else if (p.game === 'rush') {
    const h = Math.min(room - 30, 860), w = h * 2 / 3, back = await img(svg('0 0 200 300', backSvg('')), 1200), face = p.card ? await img(svg('0 0 200 300', cardSvg({ id: '', colour: p.card.colour, n: p.card.n, k: p.card.k } as Parameters<typeof cardSvg>[0], 'pic')), 1400) : back;
    const put = (i: CanvasImageSource, dx: number, rot: number, k = 1) => { g.save(); g.translate(W / 2 + dx, mid); g.rotate(rot); g.shadowColor = 'rgba(15,15,30,.28)'; g.shadowBlur = 60; g.shadowOffsetY = 26; g.drawImage(i, -w * k / 2, -h * k / 2, w * k, h * k); g.restore(); };
    put(back, -w * .42, -.16, .9); put(back, w * .42, .16, .9); put(face, 0, -.03);
  } else if (p.game === 'scrabble') {
    const word = p.word.toUpperCase().slice(0, 12), per = word.length > 4 ? Math.ceil(word.length / 2) : word.length, rows = word.length > 4 ? 2 : 1, t = Math.min((W - M * 2) / per - 22, (room - 40) / rows - 22, 300);
    [...word].forEach((ch, i) => { const r = Math.floor(i / per), n = r ? word.length - per : per, x = W / 2 + (i % per - (n - 1) / 2) * (t + 22), yy = mid + (r - (rows - 1) / 2) * (t + 26), end = i === word.length - 1;
      g.save(); g.translate(x, yy); g.rotate(((i * 37) % 7 - 3) * .016); g.shadowColor = 'rgba(30,25,60,.2)'; g.shadowBlur = 34; g.shadowOffsetY = 14; round(-t / 2, -t / 2, t, t, t * .2, end ? '#111114' : '#fff'); g.shadowColor = 'transparent'; g.textBaseline = 'middle'; text(ch, 0, t * .02, t * .54, end ? '#fff' : '#111114', 600, 'center'); g.textBaseline = 'alphabetic'; text(String(tileValue({ letter: ch })), t * .4, t * .4, t * .15, end ? '#cfcfd6' : '#5a5a62', 600, 'right'); g.restore(); });
  } else {
    g.save(); g.beginPath(); g.moveTo(W * .3, y + 10); g.lineTo(W, y + 10); g.lineTo(W, foot - 130); g.lineTo(0, foot - 20); g.closePath(); g.fillStyle = '#edc566'; g.fill(); g.restore();
    const m = await img(myloUrl(look, 'laugh'), 1200), mh = Math.min(room * .7, 760); g.drawImage(m, W * .5 - mh * .18, foot - 60 - mh, mh * 300 / 360, mh);
    g.fillStyle = '#2d7a4f'; g.beginPath(); for (const [x, r] of [[.42, 120], [.56, 170], [.74, 190], [.92, 150], [1.02, 120]] as const) { g.moveTo(W * x + r, foot - 30); g.arc(W * x, foot - 30, r, 0, 7); } g.fill(); g.fillStyle = bg; g.fillRect(0, foot - 22, W, H - foot + 22);
  }

  // Foot: who, and where to play them.
  const fy = foot + (tall ? 20 : 8), av = tall ? 116 : 84; g.save(); g.beginPath(); g.arc(M + av / 2, fy + av / 2, av / 2, 0, 7); g.fillStyle = p.game === 'chess' || p.game === 'hide' ? 'rgba(255,255,255,.16)' : 'rgba(15,15,18,.07)'; g.fill(); g.clip();
  const me = await img(myloUrl(look, 'happy'), 400), mw = av * .72; g.drawImage(me, M + (av - mw) / 2, fy + av * .1, mw, mw * 1.2); g.restore();
  text(p.line, M + av + 24, fy + av * (p.sub ? .44 : .6), tall ? 42 : 34, ink); if (p.sub) text(p.sub, M + av + 24, fy + av * .84, tall ? 32 : 26, soft, 500);
  const dark = p.game === 'chess' || p.game === 'hide', bw = tall ? W - M * 2 : 0, by = fy + av + 44;
  if (tall) { round(M, by, bw, 112, 56, dark ? '#fff' : '#0f0f12'); text(`Play me: ${PLAY_AT}`, W / 2, by + 71, 40, dark ? '#0f0f12' : '#fff', 600, 'center'); }
  else { text(`Play me: ${PLAY_AT}`, M, H - 46, 30, soft, 600); }
  return c;
}
export const asBlob = (c: HTMLCanvasElement, type = 'image/png') => new Promise<Blob>((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error('No picture'))), type, .92));
