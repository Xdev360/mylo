/* The thank you stamp: a postage stamp with the person's own Mylo on it.
   Drawn on a canvas, so what you see is exactly what you save. */
export type Ink = { id: string; name: string; top: string; low: string; ray: string; back: string };
export const INKS: Ink[] = [
  { id: 'blue', name: 'Blue', top: '#5B9BFF', low: '#2448D8', ray: '#8DBBFF', back: '#E3ECFF' },
  { id: 'coral', name: 'Coral', top: '#FF8E72', low: '#D93A5B', ray: '#FFB59C', back: '#FFE8E1' },
  { id: 'violet', name: 'Violet', top: '#A98BFF', low: '#5B34D0', ray: '#C9B5FF', back: '#EEE8FF' },
  { id: 'green', name: 'Green', top: '#43C78C', low: '#0B7050', ray: '#85E0B6', back: '#DDF5EA' },
  { id: 'gold', name: 'Gold', top: '#F2A92F', low: '#B85A05', ray: '#FFD078', back: '#FFF1D8' },
  { id: 'night', name: 'Night', top: '#39406F', low: '#0D1026', ray: '#525B95', back: '#DDE0EE' }
];
export type StampOf = { name: string; role: 'tester' | 'founder'; no: number | null; of: number | null };
export type Shape = 'post' | 'story' | 'stamp';
export const SHAPES: Record<Shape, [number, number]> = { post: [1080, 1350], story: [1080, 1920], stamp: [900, 1140] };
const SW = 860, SH = 1100;

export function drawStamp(c: HTMLCanvasElement, kit: { font: string; mylo: HTMLImageElement; icon: HTMLImageElement }, who: StampOf, ink: Ink, shape: Shape, width = SHAPES[shape][0]) {
  const [w, h] = SHAPES[shape], k = width / w; c.width = Math.round(w * k); c.height = Math.round(h * k); const x = c.getContext('2d')!; x.scale(k, k);
  if (shape !== 'stamp') { x.fillStyle = ink.back; x.fillRect(0, 0, w, h); }
  // The paper with its bitten edge, drawn apart so the holes are real holes.
  const p = document.createElement('canvas'); p.width = Math.round(SW * k); p.height = Math.round(SH * k); const g = p.getContext('2d')!; g.scale(k, k);
  g.fillStyle = '#fff'; g.fillRect(0, 0, SW, SH); face(g, kit, who, ink);
  g.globalCompositeOperation = 'destination-out'; const step = 40, r = 12.5;
  for (let i = 0; i <= SW / step + 1; i++) for (const y of [0, SH]) { g.beginPath(); g.arc((SW % step) / 2 + i * step, y, r, 0, 7); g.fill(); }
  for (let i = 0; i <= SH / step + 1; i++) for (const a of [0, SW]) { g.beginPath(); g.arc(a, (SH % step) / 2 + i * step, r, 0, 7); g.fill(); }
  const lift = shape === 'story' ? 1.06 : 1, ox = w / 2, oy = shape === 'story' ? h / 2 : h / 2 + (shape === 'post' ? -8 : 0);
  x.save(); x.translate(ox, oy); if (shape !== 'stamp') x.rotate(-0.028); x.scale(lift, lift); x.shadowColor = 'rgba(20,16,50,.26)'; x.shadowBlur = 54 * k; x.shadowOffsetY = 24 * k; x.drawImage(p, -SW / 2, -SH / 2, SW, SH); x.shadowColor = 'transparent';
  postmark(x, kit.font, SW / 2 - 138, -SH / 2 + 330, shape === 'stamp' ? '#fff' : '#fff'); x.restore();
  if (shape !== 'stamp') { x.fillStyle = '#1B1838'; x.textAlign = 'center'; x.font = `600 ${shape === 'story' ? 40 : 32}px ${kit.font}`; x.fillText('app.staymylo.com', w / 2, shape === 'story' ? h - 190 : h - 34); }
}

function face(g: CanvasRenderingContext2D, kit: { font: string; mylo: HTMLImageElement; icon: HTMLImageElement }, who: StampOf, ink: Ink) {
  const m = 46, w = SW - m * 2, h = SH - m * 2; g.save(); g.beginPath(); g.roundRect(m, m, w, h, 26); g.clip();
  const bg = g.createLinearGradient(0, m, 0, m + h); bg.addColorStop(0, ink.top); bg.addColorStop(1, ink.low); g.fillStyle = bg; g.fillRect(m, m, w, h);
  // Sun rays behind Mylo.
  const cx = SW / 2, cy = 500; g.save(); g.translate(cx, cy); const ray = g.createRadialGradient(0, 0, 60, 0, 0, 640); ray.addColorStop(0, ink.ray); ray.addColorStop(1, `${ink.ray}00`); g.fillStyle = ray; g.globalAlpha = 0.5;
  for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 900, a, a + Math.PI / 18); g.fill(); } g.restore();
  const glow = g.createRadialGradient(cx, cy, 40, cx, cy, 340); glow.addColorStop(0, 'rgba(255,255,255,.55)'); glow.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = glow; g.fillRect(m, m, w, h);
  for (const [sx, sy, s] of [[150, 330, 34], [700, 560, 40], [196, 640, 22], [640, 250, 20], [118, 500, 16]]) star(g, sx, sy, s);
  // Mylo, standing on a soft shadow.
  const mh = 590, mw = (mh * kit.mylo.width) / kit.mylo.height; g.fillStyle = 'rgba(10,8,40,.2)'; g.beginPath(); g.ellipse(cx, 764, 150, 19, 0, 0, 7); g.fill(); g.drawImage(kit.mylo, cx - mw / 2, 778 - mh, mw, mh);
  const shade = g.createLinearGradient(0, 760, 0, m + h); shade.addColorStop(0, 'rgba(8,6,34,0)'); shade.addColorStop(0.35, 'rgba(8,6,34,.3)'); shade.addColorStop(1, 'rgba(8,6,34,.46)'); g.fillStyle = shade; g.fillRect(m, 760, w, h);
  g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
  g.save(); g.beginPath(); g.roundRect(86, 86, 56, 56, 16); g.clip(); g.drawImage(kit.icon, 86, 86, 56, 56); g.restore(); g.textAlign = 'left'; g.font = `600 38px ${kit.font}`; g.fillText('Mylo', 158, 127);
  g.textAlign = 'right'; if (who.role === 'founder') { g.font = `600 38px ${kit.font}`; g.fillText('Founder', SW - 86, 127); } else if (who.no) { g.font = `600 74px ${kit.font}`; const n = String(who.no), nw = g.measureText(n).width; g.fillText(n, SW - 86, 143); g.font = `600 32px ${kit.font}`; g.fillText('No.', SW - 98 - nw, 143); }
  g.textAlign = 'left'; const name = who.name; let size = 82; const one = who.role === 'founder' ? `${name} built` : `${name} helped`; g.font = `600 ${size}px ${kit.font}`; while (size > 46 && g.measureText(one).width > w - 84) { size -= 2; g.font = `600 ${size}px ${kit.font}`; }
  g.letterSpacing = '-2px'; g.fillText(one, 86, 880); g.font = `600 82px ${kit.font}`; g.fillText(who.role === 'founder' ? 'Mylo' : 'build Mylo', 86, 962); g.letterSpacing = '0px';
  g.font = `500 32px ${kit.font}`; g.fillText(who.role === 'founder' ? 'With the people who tested it' : who.of ? `One of the first ${who.of} testers` : 'One of the first testers', 88, 1016); g.restore();
}
function star(g: CanvasRenderingContext2D, x: number, y: number, s: number) { g.save(); g.translate(x, y); g.fillStyle = 'rgba(255,255,255,.92)'; g.beginPath(); g.moveTo(0, -s); g.quadraticCurveTo(s * 0.14, -s * 0.14, s, 0); g.quadraticCurveTo(s * 0.14, s * 0.14, 0, s); g.quadraticCurveTo(-s * 0.14, s * 0.14, -s, 0); g.quadraticCurveTo(-s * 0.14, -s * 0.14, 0, -s); g.fill(); g.restore(); }

/* The round post office mark: MYLO IS LIVE, 28 DEC 2026. */
function postmark(g: CanvasRenderingContext2D, font: string, x: number, y: number, col: string) {
  g.save(); g.translate(x, y); g.rotate(0.2); g.globalAlpha = 0.92; g.strokeStyle = g.fillStyle = col; g.lineWidth = 4; g.beginPath(); g.arc(0, 0, 88, 0, 7); g.stroke(); g.lineWidth = 2.5; g.beginPath(); g.arc(0, 0, 58, 0, 7); g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `600 19px ${font}`; const t = 'MYLO IS LIVE  ·  MYLO IS LIVE  ·  ', n = [...t]; n.forEach((ch, i) => { const a = (i / n.length) * Math.PI * 2 - Math.PI / 2; g.save(); g.rotate(a); g.translate(0, -73); g.fillText(ch, 0, 1); g.restore(); });
  g.font = `600 30px ${font}`; g.fillText('28 DEC', 0, -11); g.font = `600 22px ${font}`; g.fillText('2026', 0, 19); g.restore();
}
