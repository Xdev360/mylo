'use client';

import { useEffect, useRef } from 'react';
import { Spring, calm, run } from '@/lib/core/spring';

/* A number that rolls to its new value and can change its mind on the way. */
export default function Count({ to, fmt = n => String(Math.round(n)), className }: { to: number; fmt?: (n: number) => string; className?: string }) {
  const el = useRef<HTMLSpanElement>(null);
  const sp = useRef<Spring | null>(null);
  const f = useRef(fmt);
  useEffect(() => { f.current = fmt; });
  useEffect(() => {
    const s = (sp.current ??= new Spring(0, 'expressive', 0.004)); s.to = to;
    if (calm()) s.set(to);
    return run(dt => { const m = s.step(dt); if (el.current) el.current.textContent = f.current(s.x); return m; });
  }, [to]);
  return <span ref={el} className={className}>{fmt(0)}</span>;
}
