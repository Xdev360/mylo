'use client';

/* Moving chat themes: a soft scene drawn in CSS with a few things drifting
   through it (fireflies, bubbles, rain, stars, blobs, petals). It sits
   behind the chat, never catches a tap, and holds still for anyone who has
   asked their phone for less motion. */
export const LIVE_WALLS = ['fireflies', 'bubbles', 'rain', 'stars', 'blobs', 'petals', 'snow', 'leaves', 'glow', 'hearts', 'embers', 'web'] as const;
export const isLive = (id: string | null | undefined) => !!id && (LIVE_WALLS as readonly string[]).includes(id);

const COUNT: Record<string, number> = { fireflies: 18, bubbles: 14, rain: 34, stars: 40, blobs: 4, petals: 16, snow: 40, leaves: 14, glow: 10, hearts: 14, embers: 28, motes: 22, web: 1 };
// The same scatter every time, so a thumbnail and the chat match.
const rnd = (i: number, k: number) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };

/* amb: the same things drifting behind the whole app for an app theme
   (components/system/Ambient.tsx): no scene behind them, fewer of them. */
export default function LiveWall({ id, small = false, amb = false }: { id: string; small?: boolean; amb?: boolean }) {
  const n = id === 'web' ? 1 : Math.ceil((COUNT[id] ?? 12) * (small ? 0.5 : amb ? 0.7 : 1));
  return (
    <span className={`r-live is-${id}${small ? ' is-small' : ''}${amb ? ' is-amb' : ''}`} aria-hidden>
      {Array.from({ length: n }, (_, i) => (
        <i key={i} style={{ '--x': rnd(i, 1).toFixed(3), '--y': rnd(i, 2).toFixed(3), '--s': rnd(i, 3).toFixed(3), '--d': rnd(i, 4).toFixed(3) } as React.CSSProperties} />
      ))}
    </span>
  );
}
