'use client';

/* Moving chat themes: a soft scene drawn in CSS with a few things drifting
   through it (fireflies, bubbles, rain, stars, blobs, petals). It sits
   behind the chat, never catches a tap, and holds still for anyone who has
   asked their phone for less motion. */
export const LIVE_WALLS = ['fireflies', 'bubbles', 'rain', 'stars', 'blobs', 'petals'] as const;
export const isLive = (id: string | null | undefined) => !!id && (LIVE_WALLS as readonly string[]).includes(id);

const COUNT: Record<string, number> = { fireflies: 18, bubbles: 14, rain: 34, stars: 40, blobs: 4, petals: 16 };
// The same scatter every time, so a thumbnail and the chat match.
const rnd = (i: number, k: number) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };

export default function LiveWall({ id, small = false }: { id: string; small?: boolean }) {
  const n = Math.ceil((COUNT[id] ?? 12) * (small ? 0.5 : 1));
  return (
    <span className={`r-live is-${id}${small ? ' is-small' : ''}`} aria-hidden>
      {Array.from({ length: n }, (_, i) => (
        <i key={i} style={{ '--x': rnd(i, 1).toFixed(3), '--y': rnd(i, 2).toFixed(3), '--s': rnd(i, 3).toFixed(3), '--d': rnd(i, 4).toFixed(3) } as React.CSSProperties} />
      ))}
    </span>
  );
}
