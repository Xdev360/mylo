'use client';

import { useEffect, useRef, useState } from 'react';

/* The line of dots that swells where your voice does, scrolling left as you
   talk, like the one under Claude's text box. */
const N = 38;
export default function Wave({ level, on }: { level: number; on: boolean }) {
  const [bars, setBars] = useState<number[]>(() => Array(N).fill(0));
  const now = useRef(0);
  useEffect(() => { now.current = level; }, [level]);
  useEffect(() => {
    if (!on) return;
    const t = setInterval(() => { const v = now.current; now.current = v * 0.6; setBars(b => [...b.slice(1), v < 0.09 ? 0 : v]); }, 90);
    return () => clearInterval(t);
  }, [on]);
  return <span className="ai-wave" aria-hidden>{bars.map((v, i) => <i key={i} style={{ transform: `scaleY(${(0.12 + v * 0.88).toFixed(2)})` }} />)}</span>;
}
