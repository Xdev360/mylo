import type { Lift } from '@/components/apps/mini/Figure';
import { LIFTS } from '@/components/apps/mini/Figure';

/* The parts of the body you can pick in Lift, and which moves train them.
   The order is the one the 3D body file is numbered in (public/lift/body.bin). */
export const PARTS = ['shoulders', 'chest', 'arms', 'abs', 'legs', 'hams', 'calves', 'glutes', 'back', 'traps'] as const;
export type Part = (typeof PARTS)[number];
export const PART_NAME: Record<Part, string> = { shoulders: 'Shoulders', chest: 'Chest', arms: 'Arms', abs: 'Abs', legs: 'Legs', hams: 'Hamstrings', calves: 'Calves', glutes: 'Glutes', back: 'Mid back', traps: 'Upper back' };
const MUSCLES: Record<Part, string[]> = { shoulders: ['shoulders'], chest: ['chest'], arms: ['biceps', 'triceps'], abs: ['abs'], legs: ['quads'], hams: ['hams'], calves: ['calves'], glutes: ['glutes'], back: ['back'], traps: ['back'] };
const STRETCH: Lift[] = ['fold', 'child'];
const BAR: Lift[] = ['curl', 'press', 'row', 'deadlift'];
export type Kit = 'none' | 'bells' | 'bar';
export type Level = 'Easy' | 'Medium' | 'Hard';

const canDo = (m: Lift, kit: Kit) => !LIFTS[m].bell || kit === 'bells' || (kit === 'bar' && BAR.includes(m));
/* 2 when a move is mainly for this part, 1 when it helps a little. */
const fit = (m: Lift, p: Part) => (LIFTS[m].lit.some(x => MUSCLES[p].includes(x)) ? 2 : LIFTS[m].soft.some(x => MUSCLES[p].includes(x)) ? 1 : 0);
export function movesFor(parts: Part[], kit: Kit = 'bells'): Lift[] {
  return (Object.keys(LIFTS) as Lift[]).filter(m => !STRETCH.includes(m) && canDo(m, kit) && parts.some(p => fit(m, p)));
}
export const partsOf = (m: Lift, how: 'lit' | 'soft' = 'lit') => PARTS.filter(p => p !== 'traps' && LIFTS[m][how].some(x => MUSCLES[p].includes(x)));

const and = (l: string[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`);
export function partsTitle(parts: Part[]): string {
  if (parts.length >= 8) return 'Whole body';
  const l = PARTS.filter(p => parts.includes(p)), n = l.filter(p => p !== 'traps' || !l.includes('back')).map(p => (p === 'back' ? (l.includes('traps') ? 'back' : 'mid back') : PART_NAME[p].toLowerCase()));
  const s = and(n); return s.charAt(0).toUpperCase() + s.slice(1);
}

/* Same pick, same number, same workout: so a link opens the same one. */
const rng = (s: number) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export type Ask = { parts: Part[]; mins: number; level: Level; kit: Kit; seed: number };
export const askId = (a: Ask) => ['b', PARTS.filter(p => a.parts.includes(p)).join('-'), a.mins, a.level[0], a.kit, a.seed].join('.');
export function readAsk(id: string): Ask | null {
  const [b, ps, m, l, k, s] = id.split('.'); if (b !== 'b' || !ps) return null;
  const parts = PARTS.filter(p => ps.split('-').includes(p)), mins = Number(m), level = ({ E: 'Easy', M: 'Medium', H: 'Hard' } as Record<string, Level>)[l], kit = k as Kit, seed = Number(s);
  return parts.length && mins >= 5 && mins <= 60 && level && ['none', 'bells', 'bar'].includes(kit) && Number.isFinite(seed) ? { parts, mins, level, kit, seed } : null;
}
export function chosen(a: Ask) {
  const r = rng(a.seed * 7919 + a.mins), want = a.mins <= 8 ? 4 : a.mins <= 12 ? 5 : a.mins <= 20 ? 6 : 7, out: Lift[] = [];
  const low = a.parts.some(p => ['legs', 'hams', 'calves', 'glutes', 'back', 'traps'].includes(p));
  const warm: Lift = low || a.parts.includes('shoulders') ? 'kicks' : 'bridge';
  const lists = a.parts.map(p => movesFor([p], a.kit).filter(m => m !== warm).map(m => ({ m, k: fit(m, p) * 2 + (MUSCLES[p].includes(LIFTS[m].lit[0]) ? 1.5 : 0) + r() + (LIFTS[m].bell && a.kit !== 'none' ? 0.6 : 0) - (a.level === 'Easy' && (LIFTS[m].pace ?? 1) > 1.5 ? 2 : 0) })).sort((x, y) => y.k - x.k).map(x => x.m));
  for (let i = 0; out.length < want && i < 24; i++) for (const l of lists) { const m = l.find(x => !out.includes(x)); if (m && out.length < want) out.push(m); }
  return { moves: out, warm, cool: (low ? 'fold' : 'child') as Lift, work: a.level === 'Easy' ? 30 : a.level === 'Medium' ? 40 : 45, rest: a.level === 'Easy' ? 25 : a.level === 'Medium' ? 20 : 12 };
}
/* What to do when a move is too much today. */
export const EASIER: Record<Lift, string> = {
  push: 'Drop to your knees. It still counts.', squat: 'Sit down to a chair and stand up again.', curl: 'Use one lighter weight, or a bottle of water.', plank: 'Drop to your knees. It still counts.', lunge: 'Hold a wall and take a shorter step.', press: 'Do it sitting down, one arm at a time.', row: 'Rest one hand on a chair.', bridge: 'Lift half as high and hold for a second.', crunch: 'Lift only your head and shoulders.',
  climber: 'Walk your feet in, one at a time.', knees: 'March on the spot.', jump: 'Leave out the jump. Stand up tall instead.', thrust: 'Step your feet back, one at a time.', kicks: 'Walk on the spot and lift your heels.', deadlift: 'Do it with no weight and go slower.', raise: 'Lift one arm at a time.', kickback: 'Do it with no weight.', pike: 'Hold the top and skip the bend.', wallsit: 'Sit a little higher up the wall.', donkey: 'Lift your knee only as high as your hip.', situp: 'Hold the back of your thighs and pull yourself up.', legraise: 'Bend your knees, or do one leg at a time.', bicycle: 'Keep your feet lower and go slower.', superman: 'Lift your arms only, then your legs only.', fold: 'Bend your knees as much as you need.', child: 'Put a pillow under your chest.'
};
