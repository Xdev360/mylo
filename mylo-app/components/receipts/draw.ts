import { num, type Receipt } from '@/lib/goals/receipts';

/* One receipt on a canvas, 320 units wide. `t` is seconds since it started to
   print: squares pop, bars and the barcode grow, the total counts up and the
   stamp lands. Leave t out for the finished paper (sharing, saving). The same
   code draws the screen and the picture, so they always match. */
export const W = 320;
const INK = '#111114', SUB = '#6B6B73', DIM = '#7A7A84';
export type Kit = { font: string; icon: HTMLImageElement | null; mylo: HTMLImageElement | null; hide?: boolean };

const back = (x: number) => { const c = 1.7; return x <= 0 ? 0 : x >= 1 ? 1 : 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };
const out = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - (1 - x) ** 4);

/* How long the paper takes to feed out. */
export const printTime = (h: number) => Math.min(3.6, 1.1 + h / 330);

export function paint(ctx: CanvasRenderingContext2D | null, r: Receipt, kit: Kit, k = 1, t = Infinity, H = 0): number {
  const c = ctx; const T = H ? printTime(H) : 0;
  // A line can only move once it is out of the slot; the foot comes out first.
  const born = (y: number) => (H ? T * (1 - y / H) + .05 : 0);
  const p = (y: number, delay: number, dur: number) => (t === Infinity ? 1 : (t - born(y) - delay) / dur);
  const font = (size: number, w = 600) => { if (c) c.font = `${w} ${size}px ${kit.font}`; };
  const fit = (s: string, max: number) => { if (!c || c.measureText(s).width <= max) return s; let x = s; while (x.length > 1 && c.measureText(`${x}…`).width > max) x = x.slice(0, -1); return `${x.trimEnd()}…`; };
  const text = (s: string, x: number, y: number, size: number, col = INK, w = 600, align: CanvasTextAlign = 'left', max = 272) => {
    if (!c) return 0; font(size, w); c.fillStyle = col; c.textAlign = align; c.textBaseline = 'alphabetic';
    const f = fit(s, max); c.fillText(f, x, y); return c.measureText(f).width;
  };
  const box = (x: number, y: number, w: number, h: number, rad: number, col: string, s = 1) => {
    if (!c || s <= 0) return; c.fillStyle = col; c.beginPath(); c.roundRect(x + w * (1 - s) / 2, y + h * (1 - s) / 2, w * s, h * s, rad * Math.min(1, s)); c.fill();
  };
  const dash = (x1: number, x2: number, y: number, col: string, d: number[], w = 1.4) => { if (!c) return; c.strokeStyle = col; c.lineWidth = w; c.setLineDash(d); c.beginPath(); c.moveTo(x1, y); c.lineTo(x2, y); c.stroke(); c.setLineDash([]); };

  if (c) {
    c.save(); c.scale(k, k); c.clearRect(-10, -10, W + 20, H + 20);
    // Paper with torn edges, top and bottom.
    c.beginPath(); c.moveTo(0, 5); const n = 32, st = W / n;
    for (let i = 0; i < n; i++) { c.lineTo(i * st + st / 2, 0); c.lineTo((i + 1) * st, 5); }
    c.lineTo(W, H - 5); for (let i = n; i > 0; i--) { c.lineTo(i * st - st / 2, H); c.lineTo((i - 1) * st, H - 5); } c.closePath();
    c.fillStyle = '#fff'; c.fill(); c.save(); c.clip();
    if (kit.icon) { c.save(); c.beginPath(); c.roundRect(24, 28, 30, 30, 8); c.clip(); c.drawImage(kit.icon, 24, 28, 30, 30); c.restore(); }
  }
  text('mylo', 63, 49, 17); text(`No. ${r.no}`, 296, 49, 13, DIM, 500, 'right');
  text(r.title, 24, 100, 27); text(r.sub, 24, 123, 14, SUB, 500);
  let y = 144; const tear = () => { dash(24, 296, y, '#C9C9D1', [6, 5], 1.6); };
  tear();

  if (r.week) {
    const top = Math.min(5, Math.max(1, ...r.week.map(d => d.of))), size = 27;
    y += 20;
    r.week.forEach((d, i) => {
      const x = 24 + i * 40.8, of = Math.min(top, d.of), done = d.of > top ? Math.round(d.done / d.of * top) : d.done;
      for (let j = 0; j < Math.max(1, of); j++) { const yy = y + (top - 1 - j) * 31, on = j < done; box(x, yy, size, size, 8, '#E9E9EF'); if (on) box(x, yy, size, size, 8, r.tone, back(p(yy, i * .05 + j * .07, .42))); }
      text(d.letter, x + size / 2, y + top * 31 + 14, 12, SUB, 600, 'center');
    });
    y += top * 31 + 32; tear();
  }
  if (r.month) {
    y += 16; const { lead, cells } = r.month;
    cells.forEach((d, i) => { const q = i + lead, x = 24 + (q % 7) * 39.4, yy = y + Math.floor(q / 7) * 35, s = back(p(yy, (q % 7) * .035, .4));
      box(x, yy, 35.500, 31, 9, d.s === -1 ? '#F6F6F9' : '#E9E9EF'); if (d.s > 0) box(x, yy, 35.500, 31, 9, d.s === 2 ? r.tone : '#A9DFC2', s);
      text(d.n!, x + 17.75, yy + 20, 12, d.s === 2 ? '#fff' : d.s === 1 ? '#0E4A2D' : d.s === -1 ? '#A9A9B3' : '#6B6B73', 600, 'center'); });
    y += Math.ceil((lead + cells.length) / 7) * 35 + 14;
    let x = 24; ([['All done', r.tone], ['Some', '#A9DFC2'], ['Rest', '#E9E9EF']] as const).forEach(([l, col]) => { box(x, y - 8, 10, 10, 4, col); x += 15 + text(l, x + 15, y + 1, 12, SUB, 500) + 18; });
    y += 20; tear();
  }
  if (r.bars) {
    y += 16;
    r.bars.forEach((b, i) => { const s = out(p(y, .04 * i, .8)), full = 140, w = Math.max(b.n ? 12 : 0, full * b.n / b.max) * s;
      text(b.label, 24, y + 12, 13, SUB, 500); box(108, y + 1, full, 14, 7, '#EFEFF4'); if (w > 1) box(108, y + 1, w, 14, Math.min(7, w / 2), r.tone); text(String(t === Infinity ? b.n : Math.round(b.n * s)), 296, y + 12, 13, INK, 600, 'right'); y += 23; });
    y += 6; tear();
  }
  const row = (l: { label: string; value: string; sub?: string; task?: boolean; good?: boolean }, big = false) => {
    const size = big ? 20 : 15, by = y + (big ? 20 : 15), label = kit.hide && l.task && r.kind === 'day' ? 'Something I did' : l.label;
    font(size); const vw = c ? c.measureText(l.value).width : 60;
    const lw = text(label, 24, by, size, INK, 600, 'left', 272 - vw - 34); text(l.value, 296, by, size, l.good ? '#16814C' : INK, 600, 'right');
    dash(24 + lw + 8, 296 - vw - 8, by - 1, '#C4C4CC', [1.5, 2.5], 1.2);
    const sub = kit.hide && l.task && r.kind !== 'day' ? undefined : l.sub;
    if (sub) text(sub, 24, by + 16, 12, DIM, 500);
    y += big ? 32 : l.sub ? 41 : 26;
  };
  y += 14; r.lines.forEach(l => row(l)); y += 2; tear(); y += 14;
  r.sums.forEach(l => row(l));
  const cp = out(H && t !== Infinity ? (t - T - .05) / .9 : 1);
  row({ label: 'Total', value: `${num(Math.round(r.total * cp))} XP` }, true); y += 4; tear(); y += 16;

  const wide = r.stamp || r.mylo ? 168 : 272, hideTop = kit.hide && r.kind === 'week';
  text(hideTop ? `${r.ticks} things` : r.foot.big, 24, y + 20, 22, INK, 600, 'left', wide); text(hideTop ? 'done this week' : r.foot.small, 24, y + 40, 13, SUB, 500, 'left', wide);
  if (r.stamp && c) {
    const s = t === Infinity || !H ? 1 : (t - T - .75) / .2;
    if (s > 0) { font(19); const w = Math.max(c.measureText(r.stamp.big).width, 56) + 28; c.save(); c.translate(292 - w / 2, y + 28); c.rotate(-.12); const z = s >= 1 ? 1 : 1 + (1 - s) * 1.5; c.scale(z, z); c.globalAlpha = Math.min(1, s * 1.6);
      c.strokeStyle = '#1E9A5C'; c.lineWidth = 3; c.beginPath(); c.roundRect(-w / 2, -24, w, 48, 12); c.stroke(); text(r.stamp.big, 0, 1, 19, '#1E9A5C', 600, 'center'); text(r.stamp.small, 0, 16, 11, '#1E9A5C', 600, 'center'); c.restore(); }
  } else if (r.mylo && kit.mylo && c) {
    const s = back(p(y, .5, .5)), h = 64, w = h * kit.mylo.width / kit.mylo.height; c.save(); c.translate(266, y + 56); c.scale(s, s * (t === Infinity ? 1 : 1 + Math.sin(t * 3.2) * .012)); c.drawImage(kit.mylo, -w / 2, -h, w, h); c.restore();
  }
  y += 64;
  // The barcode is made of the receipt itself: the same days give the same bars.
  let seed = [...`${r.kind}${r.key}${r.total}${r.ticks}`].reduce((n, x) => (n * 31 + x.charCodeAt(0)) | 0, 7), x = 24, i = 0;
  while (x < 294) { seed = (seed * 1103515245 + 12345) & 0x7fffffff; const w = 1.6 + (seed >> 8) % 4 * 1.3, gap = 1.6 + (seed >> 14) % 3 * 1.2, s = out(p(y, .012 * i++, .45)); if (c && s > 0) { c.fillStyle = INK; c.fillRect(x, y + 46 * (1 - s), Math.min(w, 296 - x), 46 * s); } x += w + gap; }
  y += 66; text('staymylo.com', 160, y, 12, SUB, 500, 'center'); y += 30;
  if (c) { c.restore(); c.restore(); }
  return Math.round(y);
}

export const BACKDROPS = ['#FFFFFF', '#111114', '#3A7BFF', '#2FA56B', '#8A5CF6', '#F5B03A', '#E8574A'];
/* A picture to share: the receipt on a colour. Always a full 9:16 story, at
   twice a story's size, so nothing is cropped or stretched when it is posted.
   A long receipt is made smaller to fit instead of making the picture taller. */
export function poster(r: Receipt, kit: Kit, bg: string): HTMLCanvasElement {
  const H = paint(null, r, kit), w = 2160, h = 3840, k = Math.min(5.1, (h - 400) / H);
  const paper = document.createElement('canvas'); paper.width = Math.round(W * k); paper.height = Math.round(H * k); paint(paper.getContext('2d')!, r, kit, k, Infinity, H);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d')!;
  x.fillStyle = bg; x.fillRect(0, 0, w, h); x.shadowColor = 'rgba(10,10,20,.2)'; x.shadowBlur = 120; x.shadowOffsetY = 52;
  x.drawImage(paper, Math.round((w - paper.width) / 2), Math.round((h - paper.height) / 2)); return c;
}
