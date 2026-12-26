'use client';

/* The app's motion, in one place: springs that keep their speed when they are
   interrupted, one animation loop for everything, and the timings and curves
   for the things that are not springs. Change a number here and every screen
   follows (styles/motion.css carries the same curves for CSS). */
export const MOTION = {
  responsive: { mass: 1, stiffness: 380, damping: 34 },
  standard: { mass: 1, stiffness: 260, damping: 28 },
  expressive: { mass: 1, stiffness: 180, damping: 22 },
  sheet: { mass: 1.1, stiffness: 280, damping: 32 }
} as const;
export type SpringKind = keyof typeof MOTION;
export const EASE = { enter: 'cubic-bezier(.16,1,.3,1)', standard: 'cubic-bezier(.4,0,.2,1)', exit: 'cubic-bezier(.4,0,1,1)' } as const;
/* The 3D carousel and the honeycomb, as shares of the stage's width. */
export const ORBIT = { radius: 0.55, camera: 2, item: 0.46, dragPerItem: 0.34, predict: 0.18, maxFlick: 3 } as const;
export const LENS = { sigma: 0.2, rest: 0.85, gain: 0.7, maxShift: 0.12 } as const;

export const calm = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/* m x'' + c x' + k (x - to) = 0, stepped at 240 Hz whatever the screen runs at. */
export class Spring {
  x: number; v = 0; to: number; m: number; k: number; c: number; eps: number;
  constructor(x: number, kind: SpringKind = 'standard', eps = 0.001) {
    this.x = this.to = x; this.eps = eps;
    const s = MOTION[kind]; this.m = s.mass; this.k = s.stiffness; this.c = s.damping;
  }
  use(kind: SpringKind) { const s = MOTION[kind]; this.m = s.mass; this.k = s.stiffness; this.c = s.damping; return this; }
  set(x: number) { this.x = this.to = x; this.v = 0; }
  /* True while still moving. */
  step(dt: number) {
    let left = Math.min(dt, 0.064);
    while (left > 0) {
      const h = Math.min(left, 1 / 240);
      this.v += ((-this.k * (this.x - this.to) - this.c * this.v) / this.m) * h;
      this.x += this.v * h;
      left -= h;
    }
    if (Math.abs(this.x - this.to) < this.eps && Math.abs(this.v) < this.eps * 12) { this.x = this.to; this.v = 0; return false; }
    return true;
  }
}

/* One loop for the whole app. A tick returns true to be called again; the
   loop stops when nobody is moving, and while the app is in the background. */
type Tick = (dt: number, now: number) => boolean;
const ticks = new Set<Tick>();
let raf = 0, last = 0;
function loop(now: number) {
  const dt = last ? (now - last) / 1000 : 1 / 60;
  last = now;
  for (const t of [...ticks]) if (!t(dt, now)) ticks.delete(t);
  raf = ticks.size ? requestAnimationFrame(loop) : 0;
  if (!raf) last = 0;
}
export function run(t: Tick) {
  ticks.add(t);
  if (!raf) { last = 0; raf = requestAnimationFrame(loop); }
  return () => { ticks.delete(t); };
}
export const tap = (ms = 8) => { try { if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(ms); } catch { /* not on this phone */ } };
