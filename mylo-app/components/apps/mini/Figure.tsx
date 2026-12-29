'use client';

import { useEffect, useId, useMemo, useRef } from 'react';

/* A person doing the exercise, side on, with the muscles that work lit up.
   Each move is two positions of the hip, shoulder, hand and foot; the elbow
   and knee are worked out from bone lengths, so limbs never stretch. It goes
   down slowly, comes up faster, and holds at each end, the way a rep does. */
export type Lift = 'push' | 'squat' | 'curl' | 'plank' | 'lunge' | 'press' | 'row' | 'bridge' | 'crunch'
  | 'climber' | 'knees' | 'jump' | 'thrust' | 'kicks' | 'deadlift' | 'raise' | 'kickback' | 'pike' | 'wallsit' | 'donkey' | 'situp' | 'legraise' | 'bicycle' | 'superman' | 'fold' | 'child';
type P = [number, number];
type Pose = { hip: P; sho: P; hand: P; foot: P; foot2?: P; hand2?: P; look?: number };
type Muscle = 'chest' | 'triceps' | 'shoulders' | 'biceps' | 'abs' | 'back' | 'quads' | 'hams' | 'glutes' | 'calves';
export type Guide = { a: Pose; b: Pose; elbow: 1 | -1; knee: 1 | -1; toe?: number; bell?: boolean; fore?: boolean; mat?: boolean; wall?: boolean; pace?: number; hold?: boolean; lit: Muscle[]; soft: Muscle[]; works: string; cues: [string, string, string] };

export const LIFTS: Record<Lift, Guide> = {
  push: { a: { hip: [114, 137], sho: [165, 118], hand: [167, 174], foot: [36, 164] }, b: { hip: [119, 161], sho: [173, 157], hand: [167, 174], foot: [36, 164] }, elbow: 1, knee: 1, toe: 80, lit: ['chest', 'triceps'], soft: ['shoulders', 'abs'], works: 'Chest and triceps', cues: ['Hands under your shoulders, body in one line', 'Lower until your chest nearly touches', 'Push the floor away and breathe out'] },
  squat: { a: { hip: [114, 92], sho: [117, 38], hand: [158, 72], foot: [116, 174] }, b: { hip: [82, 134], sho: [118, 93], hand: [172, 92], foot: [116, 174] }, elbow: 1, knee: -1, lit: ['quads', 'glutes'], soft: ['hams', 'abs'], works: 'Thighs and glutes', cues: ['Feet as wide as your shoulders', 'Sit back and down, chest up', 'Drive through your heels to stand'] },
  curl: { a: { hip: [116, 92], sho: [116, 38], hand: [124, 94], foot: [116, 174] }, b: { hip: [116, 92], sho: [116, 38], hand: [139, 51], foot: [116, 174] }, elbow: 1, knee: -1, bell: true, lit: ['biceps'], soft: ['shoulders'], works: 'Biceps', cues: ['Elbows close to your sides', 'Curl up without swinging', 'Lower it slowly'] },
  plank: { a: { hip: [112, 152], sho: [164, 142], hand: [191, 173], foot: [36, 166] }, b: { hip: [112, 149], sho: [164, 141], hand: [191, 173], foot: [36, 166] }, elbow: 1, knee: 1, toe: 80, fore: true, lit: ['abs'], soft: ['shoulders', 'glutes'], hold: true, works: 'Core', cues: ['Elbows under your shoulders', 'Squeeze your stomach, hips level', 'Keep breathing and hold'] },
  lunge: { a: { hip: [112, 98], sho: [113, 44], hand: [117, 100], foot: [148, 174], foot2: [80, 168] }, b: { hip: [112, 130], sho: [114, 76], hand: [118, 132], foot: [148, 174], foot2: [64, 166] }, elbow: 1, knee: -1, bell: true, lit: ['quads', 'glutes'], soft: ['hams', 'calves'], works: 'Thighs and glutes', cues: ['Take one long step forward', 'Drop your back knee towards the floor', 'Push off your front heel'] },
  press: { a: { hip: [116, 92], sho: [116, 38], hand: [132, 30], foot: [116, 174] }, b: { hip: [116, 92], sho: [116, 38], hand: [121, -18], foot: [116, 174] }, elbow: 1, knee: -1, bell: true, lit: ['shoulders'], soft: ['triceps'], works: 'Shoulders', cues: ['Weights at your shoulders', 'Press straight up over your head', 'Bring them back down slowly'] },
  row: { a: { hip: [92, 98], sho: [136, 67], hand: [142, 123], foot: [108, 174], look: 24 }, b: { hip: [92, 98], sho: [136, 66], hand: [120, 92], foot: [108, 174], look: 24 }, elbow: 1, knee: -1, bell: true, lit: ['back'], soft: ['biceps', 'shoulders'], works: 'Upper back', cues: ['Lean forward with a flat back', 'Pull the weight to your ribs', 'Lower it until your arm is straight'] },
  bridge: { a: { hip: [122, 166], sho: [176, 166], hand: [126, 171], foot: [72, 174], look: 0 }, b: { hip: [129, 139], sho: [176, 166], hand: [126, 171], foot: [72, 174], look: -34 }, elbow: 1, knee: 1, mat: true, lit: ['glutes', 'hams'], soft: ['abs'], works: 'Glutes and hamstrings', cues: ['Lie down with your knees bent', 'Lift your hips until your body is straight', 'Squeeze, then lower slowly'] },
  crunch: { a: { hip: [112, 166], sho: [166, 166], hand: [184, 152], foot: [58, 174], look: 0 }, b: { hip: [112, 166], sho: [156, 135], hand: [160, 112], foot: [58, 174], look: -14 }, elbow: -1, knee: 1, mat: true, lit: ['abs'], soft: [], works: 'Stomach', cues: ['Lie down, hands by your head', 'Curl your shoulders off the floor', 'Lower back down with control'] },
  /* Fast ones: pace is how much quicker than a normal rep they go. */
  climber: { a: { hip: [112, 130], sho: [164, 118], hand: [167, 174], foot: [32, 158], foot2: [112, 166] }, b: { hip: [112, 130], sho: [164, 118], hand: [167, 174], foot: [112, 166], foot2: [32, 158] }, elbow: 1, knee: -1, toe: 80, pace: 3.4, lit: ['abs', 'quads'], soft: ['shoulders', 'chest'], works: 'Core and heart rate', cues: ['Start at the top of a push-up', 'Drive one knee in, then swap', 'Keep your hips low and quick feet'] },
  knees: { a: { hip: [112, 91], sho: [116, 37], hand: [146, 62], foot: [114, 174], foot2: [142, 128] }, b: { hip: [112, 91], sho: [116, 37], hand: [98, 84], foot: [142, 128], foot2: [114, 174] }, elbow: 1, knee: -1, pace: 3.6, lit: ['quads', 'abs'], soft: ['calves', 'glutes'], works: 'Legs and heart rate', cues: ['Stand tall on the balls of your feet', 'Knees up to your hips, one then the other', 'Pump your arms'] },
  jump: { a: { hip: [84, 134], sho: [118, 92], hand: [96, 126], foot: [114, 174] }, b: { hip: [114, 66], sho: [116, 12], hand: [122, -42], foot: [113, 150] }, elbow: 1, knee: -1, pace: 1.7, lit: ['quads', 'glutes'], soft: ['calves', 'hams'], works: 'Legs and power', cues: ['Sit into a squat', 'Jump straight up, arms over your head', 'Land softly and go again'] },
  thrust: { a: { hip: [92, 136], sho: [132, 118], hand: [140, 172], foot: [110, 174] }, b: { hip: [100, 130], sho: [148, 116], hand: [150, 173], foot: [22, 162] }, elbow: 1, knee: -1, pace: 1.8, lit: ['abs', 'quads'], soft: ['shoulders', 'chest'], works: 'Whole body', cues: ['Squat and put your hands down', 'Jump your feet back, body straight', 'Jump them in again'] },
  kicks: { a: { hip: [113, 91], sho: [118, 37], hand: [144, 66], foot: [114, 174], foot2: [82, 124] }, b: { hip: [113, 91], sho: [118, 37], hand: [100, 86], foot: [82, 124], foot2: [114, 174] }, elbow: 1, knee: -1, pace: 3.6, lit: ['hams', 'calves'], soft: ['glutes', 'quads'], works: 'Back of the legs', cues: ['Run on the spot', 'Bring your heels up behind you', 'Stay light on your feet'] },
  deadlift: { a: { hip: [112, 92], sho: [115, 38], hand: [121, 95], foot: [112, 174] }, b: { hip: [88, 100], sho: [136, 76], hand: [138, 133], foot: [112, 174], look: 20 }, elbow: 1, knee: -1, bell: true, lit: ['hams', 'glutes'], soft: ['back'], works: 'Hamstrings and back', cues: ['Soft knees, weights at your thighs', 'Push your hips back, back flat', 'Squeeze your glutes to stand'] },
  raise: { a: { hip: [116, 92], sho: [116, 38], hand: [123, 95], foot: [116, 174] }, b: { hip: [116, 92], sho: [116, 38], hand: [173, 36], foot: [116, 174] }, elbow: 1, knee: -1, bell: true, lit: ['shoulders'], soft: ['abs'], works: 'Shoulders', cues: ['Weights in front of your thighs', 'Lift to shoulder height, arms long', 'Lower them slowly'] },
  kickback: { a: { hip: [92, 98], sho: [138, 70], hand: [130, 118], foot: [108, 174], look: 22 }, b: { hip: [92, 98], sho: [138, 70], hand: [84, 88], foot: [108, 174], look: 22 }, elbow: 1, knee: -1, bell: true, lit: ['triceps'], soft: ['shoulders', 'back'], works: 'Back of the arms', cues: ['Lean forward, elbows by your ribs', 'Straighten your arms behind you', 'Only your forearms move'] },
  pike: { a: { hip: [100, 92], sho: [141, 128], hand: [160, 174], foot: [70, 168] }, b: { hip: [106, 98], sho: [151, 142], hand: [160, 174], foot: [70, 168] }, elbow: 1, knee: 1, toe: 60, lit: ['shoulders'], soft: ['triceps', 'chest'], works: 'Shoulders', cues: ['Hips high, body in an upside down V', 'Bend your arms, head towards the floor', 'Push back up'] },
  wallsit: { a: { hip: [90, 130], sho: [90, 76], hand: [126, 118], foot: [134, 174] }, b: { hip: [90, 131], sho: [90, 77], hand: [126, 119], foot: [134, 174] }, elbow: 1, knee: -1, wall: true, hold: true, lit: ['quads'], soft: ['glutes', 'calves'], works: 'Thighs', cues: ['Back flat against a wall', 'Knees bent like you are on a chair', 'Hold it and keep breathing'] },
  donkey: { a: { hip: [94, 126], sho: [147, 120], hand: [149, 174], foot: [54, 168], foot2: [54, 170] }, b: { hip: [96, 122], sho: [148, 119], hand: [149, 174], foot: [36, 82], foot2: [54, 170] }, elbow: 1, knee: -1, toe: 80, mat: true, lit: ['glutes'], soft: ['hams', 'abs'], works: 'Glutes', cues: ['Hands and knees on the floor', 'Push one heel up to the ceiling', 'Swap legs halfway'] },
  situp: { a: { hip: [112, 166], sho: [166, 166], hand: [186, 152], foot: [58, 174], look: 0 }, b: { hip: [112, 166], sho: [126, 114], hand: [82, 122], foot: [58, 174], look: 0 }, elbow: -1, knee: 1, mat: true, lit: ['abs'], soft: ['quads'], works: 'Stomach', cues: ['Lie down with your knees bent', 'Sit all the way up', 'Roll back down slowly'] },
  legraise: { a: { hip: [124, 166], sho: [178, 166], hand: [128, 171], foot: [41, 164] }, b: { hip: [124, 166], sho: [178, 166], hand: [128, 171], foot: [116, 82] }, elbow: 1, knee: 1, mat: true, lit: ['abs'], soft: ['quads'], works: 'Lower stomach', cues: ['Lie flat, hands by your sides', 'Lift both legs, knees almost straight', 'Lower without touching the floor'] },
  bicycle: { a: { hip: [112, 166], sho: [156, 138], hand: [160, 114], foot: [34, 144], foot2: [84, 140], look: -14 }, b: { hip: [112, 166], sho: [156, 138], hand: [158, 116], foot: [84, 140], foot2: [34, 144], look: -14 }, elbow: -1, knee: 1, mat: true, pace: 2.2, lit: ['abs'], soft: ['quads'], works: 'Stomach and sides', cues: ['Lie back, shoulders off the floor', 'Pull one knee in, stretch the other', 'Swap like you are on a bike'] },
  superman: { a: { hip: [112, 166], sho: [165, 166], hand: [220, 170], foot: [30, 170], look: 0 }, b: { hip: [112, 167], sho: [161, 149], hand: [212, 128], foot: [33, 146], look: 0 }, elbow: 1, knee: -1, mat: true, toe: 180, lit: ['back', 'glutes'], soft: ['shoulders', 'hams'], works: 'Lower back', cues: ['Lie on your front, arms long', 'Lift your arms, chest and legs', 'Hold a beat, then lower'] },
  /* Two slow ones to finish with. */
  fold: { a: { hip: [90, 99], sho: [134, 129], hand: [138, 171], foot: [112, 174], look: 14 }, b: { hip: [90, 99], sho: [133, 132], hand: [138, 174], foot: [112, 174], look: 20 }, elbow: 1, knee: -1, hold: true, lit: ['hams'], soft: ['back', 'calves'], works: 'Back of the legs', cues: ['Stand and let your body hang down', 'Bend your knees a little', 'Breathe out and let go'] },
  child: { a: { hip: [92, 142], sho: [145, 152], hand: [200, 170], foot: [84, 171], look: 0 }, b: { hip: [92, 143], sho: [145, 154], hand: [201, 170], foot: [84, 171], look: 2 }, elbow: 1, knee: -1, mat: true, toe: 180, hold: true, lit: ['back'], soft: ['shoulders'], works: 'Back and shoulders', cues: ['Sit back on your heels', 'Reach your hands far in front', 'Breathe slowly into your back'] }
};

const L = { ua: 30, fa: 28, th: 43, sh: 42 };
const mix = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const unit = (a: P, b: P): P => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; };
/* Where the elbow or knee sits between two ends. */
function joint(a: P, b: P, l1: number, l2: number, side: number): P {
  const d = Math.min(Math.hypot(b[0] - a[0], b[1] - a[1]), l1 + l2 - 0.4), u = unit(a, b);
  const x = (d * d + l1 * l1 - l2 * l2) / (2 * d), y = Math.sqrt(Math.max(0, l1 * l1 - x * x)) * side;
  return [a[0] + u[0] * x - u[1] * y, a[1] + u[1] * x + u[0] * y];
}
const f = (n: number) => n.toFixed(1);
/* A limb: round at both ends, thicker where the body is. */
function limb(a: P, b: P, r1: number, r2: number) {
  const u = unit(a, b), n: P = [-u[1], u[0]];
  return `M${f(a[0] + n[0] * r1)} ${f(a[1] + n[1] * r1)}L${f(b[0] + n[0] * r2)} ${f(b[1] + n[1] * r2)}A${r2} ${r2} 0 0 0 ${f(b[0] - n[0] * r2)} ${f(b[1] - n[1] * r2)}L${f(a[0] - n[0] * r1)} ${f(a[1] - n[1] * r1)}A${r1} ${r1} 0 0 0 ${f(a[0] + n[0] * r1)} ${f(a[1] + n[1] * r1)}Z`;
}
/* A muscle on a bone: from s to e along it, pushed to one side, fat in the middle. */
function belly(a: P, b: P, s: number, e: number, off: number, w: number) {
  const u = unit(a, b), n: P = [-u[1], u[0]];
  const p = (t: number, o: number): P => { const m = mix(a, b, t); return [m[0] + n[0] * o, m[1] + n[1] * o]; };
  const A = p(s, off), B = p(e, off), k = w * 0.72, c1 = p(s, off + k), c2 = p(e, off + k), c3 = p(e, off - k), c4 = p(s, off - k);
  return `M${f(A[0])} ${f(A[1])}C${f(c1[0])} ${f(c1[1])} ${f(c2[0])} ${f(c2[1])} ${f(B[0])} ${f(B[1])}C${f(c3[0])} ${f(c3[1])} ${f(c4[0])} ${f(c4[1])} ${f(A[0])} ${f(A[1])}Z`;
}

function shape(g: Guide, t: number) {
  const m = (k: 'hip' | 'sho' | 'hand' | 'foot') => mix(g.a[k], g.b[k], t);
  const hip = m('hip'), sho = m('sho'), hand = m('hand'), foot = m('foot');
  const foot2 = g.a.foot2 ? mix(g.a.foot2, g.b.foot2!, t) : ([foot[0] - 5, foot[1] - 1] as P);
  const hand2: P = [hand[0] + 5, hand[1] - 1];
  const up = unit(hip, sho), look = ((g.a.look ?? 0) + ((g.b.look ?? 0) - (g.a.look ?? 0)) * t) * Math.PI / 180;
  const nk: P = [up[0] * Math.cos(look) - up[1] * Math.sin(look), up[0] * Math.sin(look) + up[1] * Math.cos(look)];
  const head: P = [sho[0] + nk[0] * 24 + (g.mat ? 0 : 2), sho[1] + nk[1] * 24];
  const elbow: P = g.fore ? [sho[0] + 1, 172] : joint(sho, hand, L.ua, L.fa, g.elbow);
  const sho2: P = [sho[0] + 3, sho[1] + 1], elbow2: P = g.fore ? [elbow[0] + 4, 171] : joint(sho2, hand2, L.ua, L.fa, g.elbow);
  const knee = joint(hip, foot, L.th, L.sh, g.knee), knee2 = joint(hip, foot2, L.th, L.sh, g.knee);
  const toe = (p: P, tip?: number): P => { const a = (tip ?? 0) * Math.PI / 180; return [p[0] + Math.cos(a) * (tip ? 6 : g.mat ? -15 : 15), p[1] + (tip ? Math.sin(a) * 9 : 3)]; };
  const chest = mix(hip, sho, 0.72), waist = mix(hip, sho, 0.32);
  const torso = limb(sho, waist, 13.5, 10.5) + limb(waist, hip, 10.5, 12);
  const M: Record<Muscle, string> = {
    shoulders: belly(sho, elbow, -0.34, 0.5, 0, 13), biceps: belly(sho, elbow, 0.22, 1, -4, 8.5), triceps: belly(sho, elbow, 0.2, 1.02, 4, 8.5),
    chest: belly(hip, sho, 0.56, 1.1, 9, 15), abs: belly(hip, sho, 0.02, 0.62, 8, 11), back: belly(hip, sho, 0.32, 1.12, -9, 17),
    quads: belly(hip, knee, 0.12, 1, g.knee === -1 ? -5 : 5, 13), hams: belly(hip, knee, 0.16, 0.98, g.knee === -1 ? 6 : -6, 11),
    glutes: belly(waist, hip, 0.3, 1.8, 9, 17), calves: belly(knee, foot, 0.04, 0.72, g.knee === -1 ? 4 : -4, 9)
  };
  const heel2 = g.a.foot2 ? 62 : g.toe;
  return {
    farleg: limb(hip, knee2, 10.5, 7.5) + limb(knee2, foot2, 7.5, 4.6), farshoe: limb(foot2, toe(foot2, heel2), 5, 3.6), fararm: limb(sho2, elbow2, 7.5, 5.6) + limb(elbow2, hand2, 5.6, 3.8),
    leg: limb(hip, knee, 12, 8.2) + limb(knee, foot, 8.2, 5), shoe: limb(foot, toe(foot, g.toe), 5.6, 4), torso, neck: limb(sho, head, 6, 5), head: `M${f(head[0] - 11.5)} ${f(head[1])}a11.5 12.5 0 1 0 23 0a11.5 12.5 0 1 0 -23 0Z`,
    short: limb(mix(hip, sho, 0.1), mix(hip, knee, 0.2), 12.6, 12.1), top: limb(mix(hip, sho, 0.98), chest, 0, 0),
    arm: limb(sho, elbow, 8.6, 6.2) + limb(elbow, hand, 6.2, 4.4), hand: limb(hand, hand, 5.2, 5.2),
    bell: g.bell ? `${limb([hand[0] - 11, hand[1]], [hand[0] + 11, hand[1]], 2, 2)}${limb([hand[0] - 12, hand[1] - 4], [hand[0] - 12, hand[1] + 4], 4.6, 4.6)}${limb([hand[0] + 12, hand[1] - 4], [hand[0] + 12, hand[1] + 4], 4.6, 4.6)}` : '',
    skin: torso + limb(hip, knee, 12, 8.2) + limb(knee, foot, 8.2, 5), sleeve: limb(sho, elbow, 8.6, 6.2),
    lit: g.lit.map(k => M[k]).join(''), soft: g.soft.map(k => M[k]).join('')
  };
}
const ORDER = ['farleg', 'farshoe', 'fararm', 'neck', 'head', 'leg', 'shoe', 'torso', 'short'] as const;
const onBody = (k: Muscle) => !['biceps', 'triceps', 'shoulders'].includes(k);

/* How long one rep takes, in seconds. */
export const repTime = (m: Lift) => 3.4 / (LIFTS[m].pace ?? 1);
/* Slow down, a beat, faster up, a beat. */
const rep = (s: number) => { const p = s % 3.4; const e = (x: number) => (x < 0.5 ? 2 * x * x : 1 - (2 - 2 * x) ** 2 / 2); return p < 1.5 ? e(p / 1.5) : p < 1.8 ? 1 : p < 2.8 ? 1 - e(p - 1.8) : 0; };

export default function Figure({ move, size = 200, still, ghost = true, paused = false }: { move: Lift; size?: number; still?: boolean; ghost?: boolean; paused?: boolean }) {
  const g = LIFTS[move];
  const svg = useRef<SVGSVGElement>(null);
  const hold = useRef(paused);
  useEffect(() => { hold.current = paused; }, [paused]);
  const id = useId().replace(/[^a-z0-9]/gi, '');
  // Body muscles sit under the arm; arm muscles sit on it.
  const split = useMemo(() => ({ body: { ...g, lit: g.lit.filter(onBody), soft: g.soft.filter(onBody) }, arm: { ...g, lit: g.lit.filter(k => !onBody(k)), soft: g.soft.filter(k => !onBody(k)) } }), [g]);
  const frame = useMemo(() => (t: number) => { const b = shape(split.body, t), a = shape(split.arm, t); return { ...b, litB: b.lit, softB: b.soft, litA: a.lit, softA: a.soft }; }, [split]);
  const first = frame(still ? 0.92 : 0), from = shape(g, still ? 0 : 1);
  useEffect(() => {
    if (still || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = svg.current; if (!el) return;
    const parts = [...el.querySelectorAll<SVGPathElement>('[data-k]')]; let raf = 0, seen = true, last = performance.now(); let t0 = last;
    const step = (now: number) => { if (hold.current) t0 += now - last; last = now; if (seen && !hold.current) { const s = frame(g.hold ? (Math.sin((now - t0) / 700) + 1) / 2 : rep(((now - t0) / 1000) * (g.pace ?? 1))) as Record<string, string>; for (const p of parts) p.setAttribute('d', s[p.dataset.k!]); } raf = requestAnimationFrame(step); };
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; }); io.observe(el);
    raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(raf); io.disconnect(); };
  }, [frame, still, g]);
  return (
    <svg ref={svg} className="fig" viewBox="0 -34 232 222" width={size} height={Math.round(size * 222 / 232)} role="img" aria-label={g.works}>
      <defs><clipPath id={`${id}b`}><path data-k="skin" d={first.skin} /></clipPath><clipPath id={`${id}a`}><path data-k="sleeve" d={first.sleeve} /></clipPath></defs>
      {g.mat && <rect className="fig-mat" x="22" y="177" width="196" height="6" rx="3" />}
      <ellipse className="fig-shade" cx="116" cy="181" rx="86" ry="5" />
      {g.wall && <rect className="fig-wall" x="66" y="22" width="9" height="158" rx="4" />}
      {ghost && !g.hold && !g.pace && <g className="fig-ghost">{ORDER.map(k => <path key={k} d={from[k]} />)}<path d={from.arm} /></g>}
      {ORDER.map(k => <path key={k} data-k={k} className={`fig-${k}`} d={first[k]} />)}
      <g clipPath={`url(#${id}b)`}><path data-k="softB" className="fig-soft" d={first.softB} /><path data-k="litB" className="fig-lit" d={first.litB} /></g>
      <path data-k="arm" className="fig-arm" d={first.arm} />
      <g clipPath={`url(#${id}a)`}><path data-k="softA" className="fig-soft" d={first.softA} /><path data-k="litA" className="fig-lit" d={first.litA} /></g>
      <path data-k="bell" className="fig-bell" d={first.bell} /><path data-k="hand" className="fig-hand" d={first.hand} />
    </svg>
  );
}
