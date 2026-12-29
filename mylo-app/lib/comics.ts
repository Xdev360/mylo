/* Mylo manga. A chapter goes up on its day; until then it shows locked.
   Pages are numbered from the cover (0) and read right to left. */
export type Chapter = { n: number; title: string; line: string; pages: number; out: string };
/* None yet. Put a chapter's pages in public/comics/<n>/ and add a line here:
   { n: 1, title: '...', line: '...', pages: 7, out: '2027-01-08' } */
export const CHAPTERS: Chapter[] = [];
export const page = (n: number, i: number) => `/comics/${n}/${i}.webp`;
export const isOut = (c: Chapter, now = new Date()) => new Date(`${c.out}T00:00:00`) <= now;
