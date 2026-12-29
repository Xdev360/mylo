'use client';

import { useEffect, useState } from 'react';
import { useLocal } from '@/lib/core/local';
import { useShared } from '@/lib/social';
import { useSession } from '@/lib/account/session';

/* The Apps area's saved state and rules. Every list starts empty. Levels and
   XP are the server's (handoff: "XP, levels, streaks, keys, chests and gates
   are decided on the server. The app only shows them"), so nothing here
   counts XP or decides a level; the gates are handed the level the rewards
   ledger works out and read `RELEASES` for what is out. */

/* ── Gates ─────────────────────────────────────────────────────────────── */
export type Level = 'Spark' | 'Ember' | 'Kindle' | 'Flame' | 'Blaze' | 'Beacon';
export type Release = 'launch1' | 'u1_1' | 'u1_2' | 'u1_3' | 'u2_0' | 'u2_1';
export type Feature = 'games' | 'challenges' | 'pets' | 'scrabble' | 'rush' | 'chest' | 'vibes' | 'rewards' | 'house' | 'extras' | 'resub';

/* The roadmap (rules spec 3 and 4): Launch 1 is Spark to Kindle and the
   Sunday chest opens at Kindle; Flame opens games, challenges and dares
   (1.1); Blaze opens eggs and pets (1.2); Beacon opens Scrabble and Mylo Cards
   (1.3); Vibe is open from Launch 1; the house, visits, the photo studio and gifting
   come with 2.0; widgets, themes and app icons with 2.1. */
export const GATES: Record<Feature, { level: Level; release: Release; name: string; plural: boolean }> = {
  games: { level: 'Flame', release: 'u1_1', name: 'Games', plural: true },
  challenges: { level: 'Flame', release: 'u1_1', name: 'Challenges', plural: true },
  chest: { level: 'Kindle', release: 'launch1', name: 'Sunday chest', plural: false },
  pets: { level: 'Blaze', release: 'u1_2', name: 'Pets', plural: true },
  scrabble: { level: 'Beacon', release: 'u1_3', name: 'Scrabble', plural: false },
  rush: { level: 'Beacon', release: 'u1_3', name: 'Mylo Cards', plural: false },
  vibes: { level: 'Spark', release: 'launch1', name: 'Vibe', plural: false },
  rewards: { level: 'Kindle', release: 'u2_0', name: 'Rewards', plural: true },
  house: { level: 'Spark', release: 'u2_0', name: 'Mylo\u2019s house', plural: false },
  resub: { level: 'Spark', release: 'u1_1', name: 'Resub', plural: false },
  extras: { level: 'Spark', release: 'u2_1', name: 'Widgets and themes', plural: true }
};
const ORDER: Level[] = ['Spark', 'Ember', 'Kindle', 'Flame', 'Blaze', 'Beacon'];

/* The gates are on and follow the roadmap: only Launch 1 is out. To ship an
   update, add its release here. A tester (see useTester) walks past every
   gate, so the later screens can still be reviewed. */
const GATES_ON = true;
export const RELEASES: Release[] = ['launch1'];

export type GateState = 'open' | 'level' | 'release';
export function gate(f: Feature, levelIndex = 0, tester = false): GateState {
  if (!GATES_ON || tester) return 'open';
  const g = GATES[f];
  if (!RELEASES.includes(g.release)) return 'release';
  if (levelIndex < ORDER.indexOf(g.level)) return 'level';
  return 'open';
}
/* Which gate a screen sits behind, by its path. */
const PATHS: [string, Feature][] = [
  ['/games/scrabble', 'scrabble'], ['/games/rush', 'rush'], ['/games', 'games'], ['/challenges', 'challenges'],
  ['/chest', 'chest'], ['/eggs', 'pets'], ['/pets', 'pets'], ['/rewards/pets', 'pets'], ['/rewards/nest', 'pets'],
  ['/feed', 'vibes'], ['/vibes', 'vibes'], ['/apps/rewards', 'rewards'],
  ['/house', 'house'], ['/visits', 'house'], ['/photo', 'house'], ['/rewards/gift', 'house'],
  ['/widgets', 'extras'], ['/rewards/app-icon', 'extras']
];
export const featureOf = (path: string): Feature | null => PATHS.find(([p]) => path === p || path.startsWith(p + '/'))?.[1] ?? null;

/* Who walks past the gates: the founder's and testers' accounts, as the
   server says (profiles.badge and is_admin, which people cannot write). Until
   the account has answered, everyone sees the public app. The old ?tester=1
   switch opened everything for anyone who knew the link, so it only works on
   a developer's own machine now. */
const TESTER_KEY = 'mylo.tester.v1';
export const localBuild = () => typeof window !== 'undefined' && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname);
export function isStaff(who: unknown) {
  const p = who as { is_admin?: boolean | null; badge?: string | null } | null | undefined;
  return !!p && (p.is_admin === true || p.badge === 'founder' || p.badge === 'tester');
}
export function useTester(): [boolean, (v: boolean) => void] {
  const [own, set] = useLocal<boolean | null>(TESTER_KEY, null);
  const { profile } = useSession();
  return [isStaff(profile) || (own === true && localBuild()), set];
}

/* Apps that are not out are for the founders only, badge and all. */
export function useFounder(): boolean {
  const { profile } = useSession(), [own] = useLocal<boolean | null>(TESTER_KEY, null);
  const p = profile as { is_admin?: boolean | null; badge?: string | null } | null | undefined;
  return (!!p && (p.is_admin === true || p.badge === 'founder')) || (own === true && localBuild());
}

/* Has the account said who this is? If it can't be reached, stop waiting
   after a few seconds and show what everyone sees. */
export function useKnown() {
  const { loading, user, profile } = useSession();
  const [late, setLate] = useState(false);
  useEffect(() => { const t = setTimeout(() => setLate(true), 5000); return () => clearTimeout(t); }, []);
  return late || (!loading && (!user || !!profile));
}

/* ── Habits: identities (LX7), stacks (LX8), review (LX10) ─────────────── */
export type Identity = { id: string; label: string; icon: string; tone: 'green' | 'blue' | 'amber' | 'red' | 'grey' };
export const IDENTITIES: Identity[] = [
  { id: 'moves', label: 'Someone who moves every day', icon: 'i-workout', tone: 'green' },
  { id: 'reader', label: 'A reader', icon: 'i-book', tone: 'blue' },
  { id: 'finisher', label: 'Someone who finishes things', icon: 'i-done', tone: 'amber' },
  { id: 'calm', label: 'Calm and rested', icon: 'i-moon', tone: 'blue' },
  { id: 'money', label: 'Good with money', icon: 'i-chart', tone: 'green' },
  { id: 'friend', label: 'A good friend', icon: 'i-heart', tone: 'red' }
];
export type Stack = { id: string; anchor: string; habit: string; small?: string; smallOn: boolean; identity?: string; itemId?: string; at: string };
export const ANCHORS = ['Wake up', 'Brush my teeth', 'Make coffee', 'Lunch', 'Get home', 'Before bed'];

export const useIdentities = () => useLocal<string[]>('mylo.apps.identities.v1', []);
export const useOwnIdentities = () => useLocal<Identity[]>('mylo.apps.own-identities.v1', []);
export const useStacks = () => useLocal<Stack[]>('mylo.apps.stacks.v1', []);
export const useHard = () => useLocal<Record<string, string[]>>('mylo.apps.hard.v1', {});

/* ── Milestones (I4) ───────────────────────────────────────────────────── */
export type Milestone = { id: string; goalId: string; title: string; date?: string; reward?: string; rewardIcon?: string; done: boolean; doneAt?: string };
/* Kept on the account too (app_state.prefs.milestones, see lib/social/sync),
   through one shared copy so a change arriving from the account shows at once. */
export const MILESTONES_KEY = 'mylo.apps.milestones.v1';
const NO_MILESTONES: Milestone[] = [];
export const useMilestones = () => useShared<Milestone[]>(MILESTONES_KEY, NO_MILESTONES);

/* ── Saved vibes (V6). The feed saves into this list with saveVibe(). ──── */
export type VibeStyle = 'dots' | 'sunburst' | 'halftone' | 'waves' | 'stars' | 'blobs';
export type Vibe = { id: string; text: string; style: VibeStyle; at: string };
export const VIBE_STYLES: VibeStyle[] = ['dots', 'sunburst', 'halftone', 'waves', 'stars', 'blobs'];
const VIBES_KEY = 'mylo.apps.vibes.v1';
export const useVibes = () => useLocal<Vibe[]>(VIBES_KEY, []);

/* ── Rewards you set yourself (W6) ─────────────────────────────────────── */
export type Reward = { id: string; what: string; after: number; minutes?: number; paused: boolean; history: string[]; ready?: boolean };
export const useRewards = () => useLocal<Reward[]>('mylo.apps.rewards.v1', []);

/* ── Challenges and dares (CH1 to CH5) ─────────────────────────────────── */
export type Challenge = {
  id: string; kind: 'challenge' | 'dare'; title: string; people: string[]; days: number;
  loser?: string; proof: boolean; nudge: boolean; startedAt: string;
  checkins: Record<string, string[]>; // person ("you" for you) -> ISO days checked in
  from?: string; status: 'active' | 'offered' | 'done' | 'declined'; proofPhoto?: string; doneAt?: string; room?: string;
  hours?: number; createdAt?: string; // dares from the account: how long the one dared has to answer
};
export const useChallenges = () => useLocal<Challenge[]>('mylo.apps.challenges.v1', []);

/* ── Games ─────────────────────────────────────────────────────────────── */
export type GameId = 'chess' | 'rush' | 'scrabble' | 'chance';
export const GAMES: { id: GameId; name: string; players: string; pick: string; icon: string }[] = [
  { id: 'chess', name: 'Chess', players: '2 players', pick: '2 players · about 15 min', icon: 'app-chess' },
  { id: 'rush', name: 'Mylo Cards', players: '2 to 4', pick: '2 to 4 · about 5 min', icon: 'app-rush' },
  { id: 'scrabble', name: 'Scrabble', players: '2 or 3', pick: '2 or 3 · async', icon: 'app-scrabble' },
  { id: 'chance', name: 'Chance', players: '2, best of 3', pick: '2 · under a minute', icon: 'app-chance' }
];
export const gameName = (id: string) => GAMES.find(g => g.id === id)?.name ?? id;

export type Result = { id: string; game: GameId; vs: string; outcome: 'won' | 'lost' | 'draw'; at: string; moves?: number; how?: string };
export const useResults = () => useLocal<Result[]>('mylo.apps.results.v1', []);

/* Head to head against one opponent in one game. */
export function headToHead(results: Result[], game: GameId, vs: string) {
  const mine = results.filter(r => r.game === game && r.vs === vs);
  return { you: mine.filter(r => r.outcome === 'won').length, them: mine.filter(r => r.outcome === 'lost').length };
}

/* "Yesterday", "Today", or a short date, for the Recent list. */
export function when(isoString: string) {
  const d = new Date(isoString), now = new Date();
  const days = Math.round((new Date(now.toDateString()).getTime() - new Date(d.toDateString()).getTime()) / 864e5);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

export const uid = () => crypto.randomUUID();
export const initial = (name: string) => (name.trim().replace(/^@/, '')[0] ?? '?').toUpperCase();
/* The avatar tints Figma cycles through. */
const TINTS = ['var(--tint-amber)', 'var(--tint-green)', 'var(--tint-red)', 'var(--tint-blue)', 'var(--surface-2)'];
export const tintFor = (name: string) => TINTS[[...name].reduce((n, c) => n + c.charCodeAt(0), 0) % TINTS.length];
