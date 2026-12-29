'use client';

import { useEffect, useRef } from 'react';
import { Spring, calm, run } from '@/lib/core/spring';

/* A real card with two sides and an edge. Tap (or set `on`) and it turns over
   on a spring; under a finger it tips towards it, with the light moving
   across it. Turning it again half way just turns it back. */
export default function Flip({ on, front, back, className = '', onTap, label, tilt = 9 }: {
  on: boolean; front: React.ReactNode; back: React.ReactNode; className?: string; onTap?: () => void; label?: string; tilt?: number;
}) {
  const el = useRef<HTMLDivElement>(null);
  const s = useRef<{ r: Spring; x: Spring; y: Spring; z: Spring } | null>(null);
  const stop = useRef<(() => void) | null>(null);
  const kick = () => {
    const a = s.current!, n = el.current!;
    stop.current?.();
    stop.current = run(dt => {
      let m = a.r.step(dt); m = a.x.step(dt) || m; m = a.y.step(dt) || m; m = a.z.step(dt) || m;
      const lift = Math.sin((Math.abs(a.r.x) % 180) / 180 * Math.PI);
      n.style.transform = `translateZ(0) translateY(${(-14 * lift).toFixed(2)}px) rotateX(${a.x.x.toFixed(2)}deg) rotateY(${(a.r.x + a.y.x).toFixed(2)}deg) scale(${(a.z.x + lift * 0.05).toFixed(4)})`;
      n.style.setProperty('--lx', `${(50 + (a.y.x + a.r.x / 6) * 4).toFixed(1)}%`);
      n.style.setProperty('--ly', `${(30 - a.x.x * 4).toFixed(1)}%`);
      return m;
    });
  };
  useEffect(() => {
    s.current ??= { r: new Spring(on ? 180 : 0, 'expressive', 0.05), x: new Spring(0, 'responsive', 0.02), y: new Spring(0, 'responsive', 0.02), z: new Spring(1, 'responsive', 0.0005) };
    s.current.r.to = on ? 180 : 0; if (calm()) s.current.r.set(s.current.r.to); kick();
  }, [on]);
  useEffect(() => () => stop.current?.(), []);
  const aim = (e: React.PointerEvent) => {
    if (calm() || !s.current) return; const r = e.currentTarget.getBoundingClientRect();
    s.current.y.to = ((e.clientX - r.left) / r.width - 0.5) * 2 * tilt; s.current.x.to = -((e.clientY - r.top) / r.height - 0.5) * 2 * tilt; kick();
  };
  const rest = () => { if (!s.current) return; s.current.x.to = s.current.y.to = 0; s.current.z.to = 1; kick(); };
  return (
    <div className={`tcard ${className}`} role={onTap ? 'button' : undefined} tabIndex={onTap ? 0 : undefined} aria-label={label} aria-pressed={onTap ? on : undefined}
         onClick={onTap} onKeyDown={e => { if (onTap && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); onTap(); } }}
         onPointerDown={e => { if (s.current) s.current.z.to = 0.97; aim(e); }} onPointerMove={e => { if (e.pointerType === 'mouse' || e.buttons) aim(e); }} onPointerUp={rest} onPointerLeave={rest} onPointerCancel={rest}>
      <div ref={el} className="tcard-in"><div className="tcard-side is-front" aria-hidden={on}>{front}<i className="tcard-light" /></div><div className="tcard-side is-back" aria-hidden={!on}>{back}<i className="tcard-light" /></div></div>
    </div>
  );
}
