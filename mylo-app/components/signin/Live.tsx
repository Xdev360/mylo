'use client';

import '@/styles/world.css';
import { useEffect, useRef } from 'react';
import Mylo from '@/components/world/Mylo';
import { useLook, type Face } from '@/lib/world';
import { calm } from '@/lib/spring';

/* Your own Mylo through the whole sign up, not a drawing of somebody else's:
   the one you picked on the first screen, dressed for each step. It breathes,
   lands with a bounce when the step opens and hops when you tap it. */
export function hop(el: Element | null, high = 16) {
  if (!el || calm()) return;
  el.animate([{ transform: 'none' }, { transform: 'scale(1.1,.88)', offset: .2 }, { transform: `translateY(${-high}px) scale(.95,1.06)`, offset: .5 }, { transform: 'scale(1.07,.92)', offset: .8 }, { transform: 'none' }], { duration: 480, easing: 'cubic-bezier(.34,1.2,.64,1)' });
}
export default function Live({ w, face, wear, className = '', style, shadow = true }: { w: number; face?: Face; wear?: string; className?: string; style?: React.CSSProperties; shadow?: boolean }) {
  const [look] = useLook();
  const me = useRef<HTMLSpanElement>(null);
  return (
    <span className={`si-live ${className}`} style={{ width: w, ...style }} onPointerDown={() => hop(me.current, w * .16)}>
      <span ref={me} className="si-live-in"><Mylo shadow={shadow} look={{ ...look, ...(face ? { face, eyes: null, mouth: null } : {}), ...(wear && !look.outfit ? { outfit: wear } : {}) }} /></span>
    </span>
  );
}

/* A small Mylo that walks along the progress dashes with you: it hops to the
   next one on every step, and nods when you choose something. */
export function Walker({ at, last }: { at: number; last: boolean }) {
  const [look] = useLook();
  const me = useRef<HTMLSpanElement>(null);
  const was = useRef(at);
  useEffect(() => { if (was.current === at) return; was.current = at; hop(me.current, 15); }, [at]);
  useEffect(() => {
    const f = (e: Event) => { if ((e.target as Element).closest?.('.si-step [aria-pressed], .si-step [role="radio"], .si-step [aria-checked]')) hop(me.current, 6); };
    document.addEventListener('click', f); return () => document.removeEventListener('click', f);
  }, []);
  return <span className="si-walker" style={{ transform: `translateX(${(at - 1) * 14 + 11}px)` }} aria-hidden><span ref={me}><Mylo look={{ ...look, ...(last ? { face: 'laugh' as const, eyes: null, mouth: null } : {}) }} shadow={false} /></span></span>;
}
