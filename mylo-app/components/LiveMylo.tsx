'use client';

import { useEffect, useRef, useState } from 'react';
import Mylo from './world/Mylo';
import { useLook, type Face, type Look } from '@/lib/world';

/* Mylo on Today's live card: your own Mylo, exactly as you dressed it. It
   sleeps at night, perks up as tasks get ticked, celebrates a clear day, hops
   on every tick, and does a different move each time it is tapped. It does
   not talk: it acts. */

export type Mood = 'sleep' | 'idle' | 'going' | 'almost' | 'done';

export function moodOf(left: number, done: number, hour: number): Mood {
  if (left === 0) return 'done';
  if (hour >= 23 || hour < 5) return 'sleep';
  if (left === 1) return 'almost';
  return done > 0 ? 'going' : 'idle';
}

const FACE: Record<Exclude<Mood, 'idle'>, Face> = { sleep: 'sleepy', going: 'smile', almost: 'starry', done: 'laugh' };

/* What a tap sets off: a move and the face that goes with it. */
type Move = { face: Face; wave?: boolean; ms: number; frames: Keyframe[] };
const MOVES: Move[] = [
  { face: 'laugh', wave: true, ms: 1400, frames: [{ transform: 'rotate(0)' }, { transform: 'rotate(-4deg)', offset: .25 }, { transform: 'rotate(4deg)', offset: .5 }, { transform: 'rotate(-3deg)', offset: .75 }, { transform: 'rotate(0)' }] },
  { face: 'starry', ms: 900, frames: [{ transform: 'translateY(0) rotate(0)' }, { transform: 'translateY(3px) scale(1.1,.88)', offset: .15 }, { transform: 'translateY(-34px) rotate(180deg)', offset: .5 }, { transform: 'translateY(-4px) rotate(350deg) scale(.96,1.04)', offset: .82 }, { transform: 'translateY(0) rotate(360deg)' }] },
  { face: 'happy', ms: 1300, frames: [{ transform: 'translateX(0) rotate(0)' }, { transform: 'translateX(-8px) rotate(-8deg) translateY(-4px)', offset: .2 }, { transform: 'translateX(0) translateY(0) scale(1.05,.95)', offset: .4 }, { transform: 'translateX(8px) rotate(8deg) translateY(-4px)', offset: .6 }, { transform: 'translateX(0) translateY(0) scale(1.05,.95)', offset: .8 }, { transform: 'none' }] },
  { face: 'wow', ms: 700, frames: [{ transform: 'scale(1,1)' }, { transform: 'scale(1.18,.78)', offset: .3 }, { transform: 'translateY(-14px) scale(.9,1.14)', offset: .6 }, { transform: 'scale(1.04,.96)', offset: .85 }, { transform: 'scale(1,1)' }] },
  { face: 'wink', ms: 1100, frames: [{ transform: 'rotate(0)' }, { transform: 'rotate(-14deg) translateX(-6px)', offset: .3 }, { transform: 'rotate(-14deg) translateX(-6px)', offset: .7 }, { transform: 'rotate(0)' }] },
  { face: 'love', ms: 1000, frames: [{ transform: 'scale(1)' }, { transform: 'scale(1.12)', offset: .2 }, { transform: 'scale(.98)', offset: .4 }, { transform: 'scale(1.1)', offset: .6 }, { transform: 'scale(1)' }] },
  { face: 'proud', ms: 1000, frames: [{ transform: 'rotateY(0)' }, { transform: 'rotateY(180deg) translateY(-6px)', offset: .5 }, { transform: 'rotateY(360deg)' }] }
];

const Spark = ({ i }: { i: number }) => (
  <svg className={`pg-spark is-${i}`} viewBox="-5 -5 10 10" aria-hidden><path d="M0 -5C.6 -1.6 1.6 -.6 5 0C1.6 .6 .6 1.6 0 5C-.6 1.6 -1.6 .6 -5 0C-1.6 -.6 -.6 -1.6 0 -5Z" fill="#FFD66B" /></svg>
);



export default function LiveMylo({ left, done, hour, pose }: { left: number; done: number; hour: number; day?: number; pose?: 'stand' | 'sit' | 'chair' | 'bed' }) {
  const [look] = useLook();
  const [poke, setPoke] = useState(false);
  const [awake, setAwake] = useState(false);
  const [act, setAct] = useState<Move | null>(null);
  const [hi, setHi] = useState(true);
  const body = useRef<HTMLSpanElement>(null);
  const was = useRef(done);
  const n = useRef(0);
  const timers = useRef<Record<string, number>>({});
  // In bed (the night room) Mylo sleeps until tapped.
  const base: Mood = pose === 'bed' ? 'sleep' : moodOf(left, done, hour);
  const mood: Mood = base === 'sleep' && awake ? (left === 1 ? 'almost' : done > 0 ? 'going' : 'idle') : base;

  const later = (key: string, ms: number, fn: () => void) => {
    window.clearTimeout(timers.current[key]);
    timers.current[key] = window.setTimeout(fn, ms);
  };
  const hop = (big: boolean) => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    body.current?.animate(big
      ? [{ transform: 'translateY(0) scale(1,1)' }, { transform: 'translateY(2px) scale(1.08,.9)', offset: .18 }, { transform: 'translateY(-22px) scale(.95,1.06)', offset: .45 }, { transform: 'translateY(0) scale(1.06,.93)', offset: .75 }, { transform: 'translateY(0) scale(1,1)' }]
      : [{ transform: 'scale(1,1)' }, { transform: 'scale(1.1,.88)', offset: .3 }, { transform: 'translateY(-8px) scale(.96,1.05)', offset: .6 }, { transform: 'scale(1,1)' }],
      { duration: big ? 640 : 460, easing: 'cubic-bezier(.34,1.3,.64,1)' });
  };

  // A tick makes it hop and say something.
  useEffect(() => {
    const up = done > was.current;
    was.current = done;
    if (!up) return;
    hop(true);
     
  }, [done]);

  // Arriving: it pops up, smiles and waves, each time Today opens or is pulled to refresh.
  const pop = () => {
    later('hi', 1700, () => setHi(false));
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    body.current?.animate([
      { transform: 'translateY(34px) scale(.5,.5)', opacity: 0 },
      { transform: 'translateY(-10px) scale(.96,1.08)', opacity: 1, offset: .55 },
      { transform: 'translateY(0) scale(1.06,.94)', offset: .78 },
      { transform: 'translateY(0) scale(1,1)' }
    ], { duration: 700, easing: 'cubic-bezier(.34,1.3,.64,1)' });
  };
  useEffect(() => {
    pop();
    const again = () => { setHi(true); pop(); };
    window.addEventListener('mylo:refresh', again);
    return () => window.removeEventListener('mylo:refresh', again);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => () => { Object.values(timers.current).forEach(t => window.clearTimeout(t)); }, []);

  const tap = () => {
    if (base === 'sleep' && !awake) { setAwake(true); later('awake', 9000, () => setAwake(false)); hop(false); return; }
    // A different move each tap, never the same one twice in a row.
    const m = MOVES[n.current++ % MOVES.length];
    setAct(m); setPoke(true);
    later('poke', m.ms + 150, () => { setPoke(false); setAct(null); });
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    body.current?.getAnimations().forEach(x => x.cancel());
    body.current?.animate(m.frames, { duration: m.ms, easing: 'cubic-bezier(.34,1.2,.64,1)' });
  };

  // Your Mylo, with the face its mood calls for; asleep, it wears a nightcap.
  const face: Face = act ? act.face : hi && mood !== 'sleep' ? 'laugh' : mood === 'idle' ? look.face : FACE[mood];
  const shown: Look = look.style ? { ...look, shine: false } : { ...look, shine: false, face };
  const waving = (act?.wave || (hi && !act)) && mood !== 'sleep';
  const label = mood === 'sleep' ? `${look.name} is asleep. Tap to wake it.` : `${look.name}. Tap to play.`;

  return (
    <div className={`pg${pose ? ` pose-${pose}` : ''} is-${mood}${poke ? ' is-poke' : ''}${waving ? ' is-wave' : ''}`}>
      <button type="button" className="pg-mylo" onClick={tap} aria-label={label}>
        <span className="pg-shadow" aria-hidden />
        <span className="pg-move"><span ref={body} className="pg-body"><Mylo look={shown} shadow={false} /></span></span>
        {mood === 'sleep' && !poke && <span className="pg-zs" aria-hidden><i className="is-1">z</i><i className="is-2">z</i><i className="is-3">z</i></span>}
        {mood === 'done' && <><Spark i={1} /><Spark i={2} /><Spark i={3} /></>}
        {poke && <Spark i={4} />}
      </button>
    </div>
  );
}
