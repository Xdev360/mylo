'use client';

import { useMemo } from 'react';
import { useLocal } from '@/lib/core/local';
import { todayIso } from '@/lib/core/dates';

/* Runs and walks, recorded by the phone's own location. Everything is kept on
   this phone: nobody else sees a route. */
export type Pt = [number, number, number];                 // latitude, longitude, seconds in
export type Outing = { id: string; kind: 'run' | 'walk'; at: string; secs: number; km: number; pts: Pt[]; splits: number[] };
export type StrideState = { outings: Outing[]; km: number; worn: string | null };
const EMPTY: StrideState = { outings: [], km: 15, worn: null };
export const useStride = () => useLocal<StrideState>('mylo.apps.stride.v1', EMPTY);

const R = 6371;
export function between(a: Pt, b: Pt) {
  const r = Math.PI / 180, dLat = (b[0] - a[0]) * r, dLng = (b[1] - a[1]) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}
export const clock = (s: number) => { const t = Math.floor(s), h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, x = String(t % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };
export const pace = (secs: number, km: number) => (km < 0.05 ? '--' : clock(secs / km));
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function weekStart() { const d = new Date(`${todayIso()}T00:00:00`); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d; }

/* The route as a line that fits a box, true to its shape. */
export function route(pts: Pt[], w: number, h: number, pad = 26) {
  if (!pts.length) return { d: '', end: [w / 2, h / 2] as [number, number], start: [w / 2, h / 2] as [number, number] };
  const k = Math.cos((pts[0][0] * Math.PI) / 180);
  const xs = pts.map(p => p[1] * k), ys = pts.map(p => -p[0]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const span = Math.max((x1 - x0) / (w - pad * 2), (y1 - y0) / (h - pad * 2), 1e-5);
  const at = (i: number): [number, number] => [w / 2 + (xs[i] - (x0 + x1) / 2) / span, h / 2 + (ys[i] - (y0 + y1) / 2) / span];
  const all = pts.map((_, i) => at(i));
  return { d: all.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' '), end: all[all.length - 1], start: all[0] };
}

/* Badges, worked out from what you really did. */
export const useStrideBadges = (outings: Outing[]) => useMemo(() => strideBadges(outings), [outings]);
function strideBadges(outings: Outing[]) {
    const by = [...outings].sort((a, b) => a.at.localeCompare(b.at));
    const day = (o?: Outing) => (o ? new Date(o.at).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) : undefined);
    const far = Math.max(0, ...by.map(o => o.km)), total = by.reduce((n, o) => n + o.km, 0);
    const days = new Set(by.map(o => iso(new Date(o.at))));
    const wk = new Map<string, number>(); let third: Outing | undefined;
    for (const o of by) { const d = new Date(o.at); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); const k = iso(d); wk.set(k, (wk.get(k) ?? 0) + 1); if (wk.get(k) === 3) third ??= o; }
    let best = 0, run = 0, prev = ''; for (const d of [...days].sort()) { const p = new Date(`${d}T00:00:00`); p.setDate(p.getDate() - 1); run = iso(p) === prev ? run + 1 : 1; best = Math.max(best, run); prev = d; }
    const hit = (f: (o: Outing) => boolean) => by.find(f);
    let sum = 0; const fifty = by.find(o => (sum += o.km) >= 50);
    const b = (id: string, title: string, line: string, o: Outing | undefined, have = 0, need = 0) => ({ id, title, line, earned: !!o, when: day(o), have, need: o ? undefined : need || undefined });
    return [
      b('st_first', 'First steps', 'Your very first time out.', by[0]),
      b('st_early', 'Early bird', 'Out of the door before eight.', hit(o => new Date(o.at).getHours() < 8 && new Date(o.at).getHours() >= 4)),
      b('st_five', 'First 5K', 'Five kilometres in one go.', hit(o => o.km >= 5), Math.min(5, Math.floor(far * 10) / 10), 5),
      b('st_three', 'Three a week', 'Three times out in one week.', third, Math.max(0, ...wk.values()), 3),
      b('st_night', 'After dark', 'Set off after the streetlights come on.', hit(o => new Date(o.at).getHours() >= 19)),
      b('st_ten', 'First 10K', 'Ten kilometres in one go.', hit(o => o.km >= 10), Math.min(10, Math.floor(far * 10) / 10), 10),
      b('st_streak', 'Five in a row', 'Out five days running.', best >= 5 ? by[by.length - 1] : undefined, Math.min(5, best), 5),
      b('st_far', 'Fifty done', 'Fifty kilometres, all added up.', fifty, Math.min(50, Math.round(total)), 50)
    ];
}
