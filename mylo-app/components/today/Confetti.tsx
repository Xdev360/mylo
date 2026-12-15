'use client';

/* Confetti with real gravity: pieces fly up, drag slows them, gravity pulls
   them down, and they tumble as they fall. One call, then the canvas goes. */
export function confetti(from?: { x: number; y: number }) {
  if (typeof window === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = document.createElement('canvas');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  c.width = innerWidth * dpr; c.height = innerHeight * dpr;
  Object.assign(c.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '200' });
  document.body.appendChild(c);
  const g = c.getContext('2d')!; g.scale(dpr, dpr);
  const colours = ['#5BE584', '#1FA463', '#F5B13D', '#5B8DEF', '#E0679A', '#8E6BE8'];
  const ox = from?.x ?? innerWidth / 2, oy = from?.y ?? innerHeight * 0.35;
  const bits = Array.from({ length: 90 }, () => {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.9, v = 7 + Math.random() * 9;
    return { x: ox, y: oy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 0.35,
      w: 6 + Math.random() * 6, h: 4 + Math.random() * 4, c: colours[(Math.random() * colours.length) | 0], wob: Math.random() * 10 };
  });
  const G = 0.32, DRAG = 0.985;
  let t = 0;
  const step = () => {
    t++;
    g.clearRect(0, 0, innerWidth, innerHeight);
    let alive = 0;
    for (const b of bits) {
      b.vx *= DRAG; b.vy = b.vy * DRAG + G; b.x += b.vx + Math.sin((t + b.wob) / 8) * 0.6; b.y += b.vy; b.r += b.vr;
      if (b.y < innerHeight + 20) alive++;
      g.save(); g.translate(b.x, b.y); g.rotate(b.r); g.scale(1, Math.cos(t / 6 + b.wob));
      g.fillStyle = b.c; g.fillRect(-b.w / 2, -b.h / 2, b.w, b.h); g.restore();
    }
    if (alive && t < 360) requestAnimationFrame(step); else c.remove();
  };
  requestAnimationFrame(step);
}
