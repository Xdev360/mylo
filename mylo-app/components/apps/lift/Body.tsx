'use client';

import { useEffect, useRef, useState } from 'react';
import { PART_NAME, type Part } from '@/lib/apps/body';
import type { Body3D, Pin } from './body3d';

const PINS: (Pin & { side: 'l' | 'r'; back?: boolean })[] = [
  { id: 'shoulders', at: [-0.24, 1.43, 0.06], side: 'l' }, { id: 'arms', at: [-0.29, 1.16, 0.06], side: 'l' }, { id: 'chest', at: [0.1, 1.32, 0.12], side: 'r' }, { id: 'abs', at: [0.06, 1.08, 0.11], side: 'r' }, { id: 'legs', at: [0.14, 0.7, 0.09], side: 'r' },
  { id: 'back', at: [0.12, 1.2, -0.1], side: 'l', back: true }, { id: 'hams', at: [0.12, 0.66, -0.1], side: 'l', back: true }, { id: 'traps', at: [-0.07, 1.44, -0.09], side: 'r', back: true }, { id: 'glutes', at: [-0.1, 0.93, -0.13], side: 'r', back: true }, { id: 'calves', at: [-0.1, 0.36, -0.08], side: 'r', back: true }
];

/* The body you turn with a finger, with a name on a line for each part. Every
   name is a real button, so it works without seeing or touching the 3D. */
export function BodyPicker({ picked, back, onPick, onSide }: { picked: Part[]; back: boolean; onPick: (p: Part) => void; onSide: (b: boolean) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null), box = useRef<HTMLDivElement>(null), eng = useRef<Body3D | null>(null), cb = useRef({ onPick, onSide }), first = useRef({ picked, back });
  const [state, setState] = useState<'wait' | 'ok' | 'none'>('wait');
  useEffect(() => { cb.current = { onPick, onSide }; });
  useEffect(() => {
    let off = false;
    import('./body3d').then(({ Body3D: B }) => {
      if (off || !canvas.current) return;
      try {
        eng.current = new B(canvas.current, PINS, {
          tap: p => cb.current.onPick(p), side: b => cb.current.onSide(b), ready: () => setState('ok'), fail: () => setState('none'),
          frame: (at, show, isBack) => { const el = box.current; if (!el) return; const W = el.clientWidth; at.forEach((a, i) => {
            const n = PINS[i], pill = el.querySelector<HTMLElement>(`[data-pin="${n.id}"]`), line = el.querySelector<SVGLineElement>(`[data-line="${n.id}"]`), dot = el.querySelector<SVGCircleElement>(`[data-dot="${n.id}"]`); if (!pill || !line || !dot) return;
            const mine = !!n.back === isBack, o = mine ? show : 0; pill.style.opacity = line.style.opacity = dot.style.opacity = String(o); pill.style.visibility = o > 0.02 ? 'visible' : 'hidden'; pill.style.top = `${a.y}px`;
            const w = pill.offsetWidth; line.setAttribute('x1', String(n.side === 'l' ? w : W - w)); line.setAttribute('x2', String(a.x)); line.setAttribute('y1', String(a.y)); line.setAttribute('y2', String(a.y)); dot.setAttribute('cx', String(a.x)); dot.setAttribute('cy', String(a.y));
          }); }
        });
        eng.current.light(first.current.picked); if (first.current.back) eng.current.turn(true);
      } catch { setState('none'); }
    }).catch(() => setState('none'));
    return () => { off = true; eng.current?.destroy(); eng.current = null; };
  }, []);
  useEffect(() => { eng.current?.light(picked); }, [picked]);
  useEffect(() => { eng.current?.turn(back); }, [back]);
  return (
    <div className={`lb-stage is-${state}`} ref={box}>
      <span className="lb-floor" aria-hidden />
      <canvas ref={canvas} aria-hidden />
      <svg className="lb-lines" aria-hidden>{PINS.map(p => <g key={p.id} className={picked.includes(p.id) ? 'is-on' : ''}><line data-line={p.id} style={{ opacity: 0 }} /><circle data-dot={p.id} r="3.500" style={{ opacity: 0 }} /></g>)}</svg>
      <div role="group" aria-label="Parts of the body">{PINS.map(p => <button key={p.id} type="button" data-pin={p.id} aria-pressed={picked.includes(p.id)} className={`lb-pin is-${p.side}${picked.includes(p.id) ? ' is-on' : ''}`} style={state === 'ok' ? undefined : { opacity: state === 'none' ? 1 : 0 }} onClick={() => onPick(p.id)}>{PART_NAME[p.id]}</button>)}</div>
    </div>
  );
}

/* A still of it, front or back, with these parts lit. */
export function BodyPic({ parts, back, className }: { parts: Part[]; back?: boolean; className?: string }) {
  const [src, setSrc] = useState(''), key = parts.join();
  useEffect(() => { let off = false; import('./body3d').then(m => m.bodyShot(key ? (key.split(',') as Part[]) : [], back)).then(s => { if (!off) setSrc(s); }).catch(() => {}); return () => { off = true; }; }, [key, back]);
  return src ? <img className={`lb-pic ${className ?? ''}`} src={src} alt="" /> : <span className={`lb-pic ${className ?? ''}`} aria-hidden />;
}
