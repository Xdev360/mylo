/* Mylo manga. A chapter goes up on its day; until then it shows locked.
   Pages are numbered from the cover (0) and read right to left. */
export type Chapter = { n: number; title: string; line: string; pages: number; out: string };
export const CHAPTERS: Chapter[] = [
  { n: 1, title: 'Five more minutes', line: 'Mylo makes a promise to an alarm clock. The alarm clock remembers.', pages: 7, out: '2026-12-29' }
];
export const page = (n: number, i: number) => `/comics/${n}/${i}.webp`;
export const isOut = (c: Chapter, now = new Date()) => new Date(`${c.out}T00:00:00`) <= now;
/* The next Friday, for "next chapter". */
export function nextFriday(now = new Date()) { const d = new Date(now.getFullYear(), now.getMonth(), now.getDate()); d.setDate(d.getDate() + (((5 - d.getDay() + 7) % 7) || 7)); return d; }
