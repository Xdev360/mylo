'use client';

import { useEffect, useRef, useState } from 'react';
import Mylo from './world/Mylo';
import { useLook, type Face, type Look } from '@/lib/world';

/* Mylo on Today's live card: your own Mylo, in its colour and extras, in a
   different outfit each day of the week. It sleeps at night in a nightcap, perks up as tasks get ticked, celebrates a clear day,
   hops on every tick, talks now and then, and reacts to a tap. */

export type Mood = 'sleep' | 'idle' | 'going' | 'almost' | 'done';

export function moodOf(left: number, done: number, hour: number): Mood {
  if (left === 0) return 'done';
  if (hour >= 23 || hour < 5) return 'sleep';
  if (left === 1) return 'almost';
  return done > 0 ? 'going' : 'idle';
}

const FACE: Record<Exclude<Mood, 'idle'>, Face> = { sleep: 'sleepy', going: 'happy', almost: 'starry', done: 'laugh' };

const LINES: Record<Mood, ((l: number, d: number) => string)[]> = {
  sleep: [l => `Mm? ${l} can wait till morning.`, () => 'Five more minutes.'],
  idle: [l => `${l} on the list. Easy one first?`, () => 'Ready when you are.', () => 'Start small. I’ll cheer.'],
  going: [(l, d) => `${d} down, ${l} to go.`, () => 'Keep it rolling.', () => 'You’re on a run.'],
  almost: [() => 'One left. You’ve got this.', () => 'So close.'],
  done: [() => 'All done. Go enjoy your day.', () => 'Clear day. Proud of you.']
};
const TICKED = [(d: number) => `That’s ${d}. Nice one.`, () => 'Yes!', () => 'Love to see it.'];
const POKED = ['Hey, that tickles.', 'Hi!', 'Boop.'];

const Spark = ({ i }: { i: number }) => (
  <svg className={`pg-spark is-${i}`} viewBox="-5 -5 10 10" aria-hidden><path d="M0 -5C.6 -1.6 1.6 -.6 5 0C1.6 .6 .6 1.6 0 5C-.6 1.6 -1.6 .6 -5 0C-1.6 -.6 -.6 -1.6 0 -5Z" fill="#FFD66B" /></svg>
);

/* One outfit for each day of the week, Sunday first, from the ones every
   account owns. */
const DAILY = ['party', 'headphones', 'cap', 'sporty', 'beanie', 'chef', 'builder'];

export default function LiveMylo({ left, done, hour, day }: { left: number; done: number; hour: number; day: number }) {
  const [look] = useLook();
  const [poke, setPoke] = useState(false);
  const [awake, setAwake] = useState(false);
  const [say, setSay] = useState<string | null>(null);
  const [hi, setHi] = useState(true);
  const body = useRef<HTMLSpanElement>(null);
  const was = useRef(done);
  const n = useRef(0);
  const timers = useRef<Record<string, number>>({});
  const base = moodOf(left, done, hour);
  const mood: Mood = base === 'sleep' && awake ? (left === 1 ? 'almost' : done > 0 ? 'going' : 'idle') : base;

  const later = (key: string, ms: number, fn: () => void) => {
    window.clearTimeout(timers.current[key]);
    timers.current[key] = window.setTimeout(fn, ms);
  };
  const speak = (text: string, ms = 3600) => { setSay(text); later('say', ms, () => setSay(null)); };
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
    const line = left === 0 ? LINES.done[0](left, done) : TICKED[n.current++ % TICKED.length](done);
    later('tick', 0, () => speak(line));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done]);

  // It says hello when Today opens, then speaks up now and then.
  useEffect(() => {
    const line = () => { const set = LINES[mood]; return set[n.current++ % set.length](left, done); };
    if (mood !== 'sleep') later('hello', 900, () => speak(line()));
    const every = window.setInterval(() => { if (mood !== 'sleep' && !document.hidden) speak(line()); }, 24000);
    return () => window.clearInterval(every);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mood]);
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
    const again = () => { setHi(true); pop(); later('hello', 900, () => speak(LINES[mood][n.current++ % LINES[mood].length](left, done))); };
    window.addEventListener('mylo:refresh', again);
    return () => window.removeEventListener('mylo:refresh', again);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => () => { Object.values(timers.current).forEach(t => window.clearTimeout(t)); }, []);

  const tap = () => {
    hop(false);
    setPoke(true);
    later('poke', 1300, () => setPoke(false));
    const k = n.current++;
    if (base === 'sleep') { setAwake(true); later('awake', 9000, () => setAwake(false)); speak(LINES.sleep[k % LINES.sleep.length](left, done)); }
    else speak(k % 2 ? LINES[mood][k % LINES[mood].length](left, done) : POKED[(k >> 1) % POKED.length]);
  };

  // Your Mylo, with the face its mood calls for; asleep, it wears a nightcap.
  const shown: Look = look.style ? { ...look, shine: false } : {
    ...look, shine: false,
    face: (poke || hi) && mood !== 'sleep' ? 'laugh' : poke ? 'happy' : mood === 'idle' ? look.face : FACE[mood],
    outfit: mood === 'sleep' ? 'nightcap' : DAILY[day % 7],
    extras: look.extras.filter(e => e !== DAILY[day % 7] && e !== 'nightcap')
  };
  const label = mood === 'sleep' ? `${look.name} is asleep. Tap to wake it.` : `${look.name}. Tap to say hi.`;

  return (
    <div className={`pg is-${mood}${poke ? ' is-poke' : ''}${(poke || hi) && mood !== 'sleep' ? ' is-wave' : ''}`}>
      <button type="button" className="pg-mylo" onClick={tap} aria-label={label}>
        <span className="pg-shadow" aria-hidden />
        <span className="pg-move"><span ref={body} className="pg-body"><Mylo look={shown} shadow={false} /></span></span>
        {mood === 'sleep' && !poke && <span className="pg-zs" aria-hidden><i className="is-1">z</i><i className="is-2">z</i><i className="is-3">z</i></span>}
        {mood === 'done' && <><Spark i={1} /><Spark i={2} /><Spark i={3} /></>}
        {poke && <Spark i={4} />}
      </button>
      <p className={`pg-say${say ? ' is-on' : ''}`} aria-live="polite">{say}</p>
    </div>
  );
}
