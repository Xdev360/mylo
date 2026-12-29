'use client';

import { useLocal } from './local';
import type { Lift } from '@/components/apps/soon/Figure';

/* The workouts in Lift. Every move is timed: you follow the figure until the
   ring runs out, rest, and the next one starts by itself. */
export type Ex = { move: Lift; name: string; work: number; kg?: number };
export type Plan = { id: string; title: string; about: string; move: Lift; tag: Tag; level: 'Easy' | 'Medium' | 'Hard'; rounds: number; rest: number; kit?: string; moves: Ex[] };
export type Tag = 'Whole body' | 'Upper' | 'Lower' | 'Core' | 'Cardio';
export const TAGS: ('All' | Tag)[] = ['All', 'Whole body', 'Upper', 'Lower', 'Core', 'Cardio'];

const NAMES: Record<Lift, string> = {
  push: 'Push-ups', squat: 'Squats', curl: 'Curls', plank: 'Plank', lunge: 'Lunges', press: 'Shoulder press', row: 'Bent-over row', bridge: 'Glute bridge', crunch: 'Crunches',
  climber: 'Mountain climbers', knees: 'High knees', jump: 'Squat jumps', thrust: 'Squat thrusts', kicks: 'Heel kicks', deadlift: 'Deadlift', raise: 'Front raise', kickback: 'Arm kickbacks',
  pike: 'Pike push-ups', wallsit: 'Wall sit', donkey: 'Donkey kicks', situp: 'Sit-ups', legraise: 'Leg raises', bicycle: 'Bicycle crunches', superman: 'Superman'
};
export const nameOf = (m: Lift) => NAMES[m];
const X = (move: Lift, work = 40): Ex => ({ move, name: NAMES[move], work });
const P = (id: string, title: string, about: string, move: Lift, tag: Tag, level: Plan['level'], rounds: number, rest: number, moves: Ex[], kit?: string): Plan => ({ id, title, about, move, tag, level, rounds, rest, moves, kit });

export const PLANS: Plan[] = [
  P('morning', 'Morning wake-up', 'Four easy moves before you check your phone', 'kicks', 'Whole body', 'Easy', 1, 10, [X('kicks', 30), X('squat', 40), X('bridge', 40), X('plank', 30)]),
  P('full', 'Full body', 'A bit of everything, no kit needed', 'squat', 'Whole body', 'Medium', 3, 20, [X('squat'), X('push', 30), X('lunge'), X('climber', 30), X('plank')]),
  P('seven', 'Seven minutes', 'Short on time? One hard round', 'jump', 'Whole body', 'Hard', 1, 10, [X('knees', 30), X('wallsit', 30), X('push', 30), X('crunch', 30), X('squat', 30), X('thrust', 30), X('plank', 30), X('lunge', 30), X('climber', 30), X('situp', 30)]),
  P('push', 'Chest and shoulders', 'Push day at home', 'push', 'Upper', 'Medium', 3, 25, [X('push', 30), X('pike', 25), X('plank'), X('climber', 25)]),
  P('arms', 'Arms', 'Two light weights, or two bottles of water', 'curl', 'Upper', 'Medium', 3, 20, [X('curl'), X('press'), X('kickback'), X('raise', 30)], 'Light weights'),
  P('back', 'Back and posture', 'For anyone at a desk all day', 'row', 'Upper', 'Easy', 3, 20, [X('row'), X('superman', 30), X('deadlift'), X('bridge')], 'Light weights'),
  P('legs', 'Legs', 'You will feel the stairs tomorrow', 'lunge', 'Lower', 'Hard', 3, 25, [X('squat'), X('lunge'), X('wallsit', 30), X('jump', 25)]),
  P('glutes', 'Glutes', 'Slow and squeezed', 'donkey', 'Lower', 'Medium', 3, 15, [X('bridge'), X('donkey'), X('squat'), X('deadlift')]),
  P('core', 'Core', 'Five moves on the floor', 'crunch', 'Core', 'Medium', 2, 15, [X('crunch', 35), X('legraise', 30), X('bicycle', 30), X('situp', 30), X('plank', 45)]),
  P('abs5', 'Five-minute abs', 'One round, no rest to speak of', 'bicycle', 'Core', 'Easy', 1, 10, [X('crunch'), X('bicycle'), X('legraise', 30), X('superman', 30), X('plank')]),
  P('sweat', 'Quick sweat', 'Get your heart going', 'knees', 'Cardio', 'Hard', 3, 15, [X('knees', 30), X('climber', 30), X('jump', 25), X('kicks', 30), X('thrust', 25)]),
  P('easycardio', 'Easy cardio', 'No jumping, good for small flats', 'climber', 'Cardio', 'Easy', 2, 20, [X('kicks', 30), X('squat'), X('lunge'), X('knees', 25)])
];
export const planOf = (id: string | null | undefined) => PLANS.find(p => p.id === id) ?? null;

/* The whole workout laid out as steps: get ready, then work and rest in turn. */
export type Step = { kind: 'ready' | 'work' | 'rest'; ex: Ex; secs: number; round: number };
export function stepsOf(p: Plan): Step[] {
  const out: Step[] = [{ kind: 'ready', ex: p.moves[0], secs: 5, round: 1 }];
  for (let r = 1; r <= p.rounds; r++) p.moves.forEach((ex, i) => {
    out.push({ kind: 'work', ex, secs: ex.work, round: r });
    const next = p.moves[i + 1] ?? (r < p.rounds ? p.moves[0] : null);
    if (next) out.push({ kind: 'rest', ex: next, secs: i + 1 < p.moves.length ? p.rest : p.rest + 15, round: i + 1 < p.moves.length ? r : r + 1 });
  });
  return out;
}
export const secsOf = (p: Plan) => stepsOf(p).reduce((a, s) => a + s.secs, 0);
export const minsOf = (p: Plan) => Math.max(1, Math.round(secsOf(p) / 60));

/* What you finished. Kept on this phone. */
export type Session = { plan: string; at: number; secs: number; moves: number; reps: number };
export const useSessions = () => useLocal<Session[]>('mylo.lift.sessions.v1', []);
export const useLiftSound = () => useLocal<boolean>('mylo.lift.sound.v1', true);
