'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import Sheet from '@/components/ui/Sheet';
import Mylo from '@/components/mylo/Mylo';
import { Spring, calm, run, tap } from '@/lib/core/spring';
import { useLocal } from '@/lib/core/local';
import { todayIso } from '@/lib/core/dates';
import { KEYS, useLook, type Egg as OldEgg } from '@/lib/mylo';
import { BASKET, EGGS, HATCH_DAYS, PETS, PET_HOUSE, eggArt, petArt, useRewards, type Pet } from '@/lib/rewards';
import { BackBtn } from './bits';

/* Pets: one place, one thing to do. An egg sits by your Mylo; show up on five
   days and it hatches; what hatches walks with your Mylo from then on. The
   garden shows it, the line under it says what comes next, and the row below
   is everyone you have. (It used to be four screens: eggs, nest, pet house
   and play.) */
/* Just the name: "Momo", not "Momo · Galaxy". */
const petName = (p: Pet) => p.name || PETS[p.kind].name.split(' · ')[0];
const FIRST = '/figma/world/egg-warm.svg';

/* The egg answers a tap by rocking on a spring, harder the closer it is. */
function Egg({ src, near, shaking }: { src: string; near: number; shaking: boolean }) {
  const el = useRef<HTMLImageElement>(null);
  const s = useRef<Spring | null>(null);
  const rock = (v: number) => {
    if (calm()) return;
    const sp = (s.current ??= Object.assign(new Spring(0, 'expressive', 0.05), { c: 7 })); sp.v += v * (sp.v < 0 ? -1 : 1);
    run(dt => { const m = sp.step(dt); if (el.current) el.current.style.transform = `rotate(${sp.x.toFixed(2)}deg)`; return m; });
  };
  const kick = useRef(rock); useEffect(() => { kick.current = rock; });
  useEffect(() => { const t = setInterval(() => { if (!document.hidden) kick.current(shaking ? 420 : 50 + near * 150); }, shaking ? 260 : 3600 - near * 1400); return () => clearInterval(t); }, [near, shaking]);
  return <button type="button" className="py-egg" aria-label="Your egg. Give it a nudge" onClick={() => { tap(14); rock(240 + near * 160); }}><img ref={el} src={src} alt="" /><i /></button>;
}

export default function Pets() {
  const r = useRewards();
  const { ready, state, nestDays, days, hatch } = r;
  const [look] = useLook();
  const [love, setLove] = useState<number[]>([]);
  const [naming, setNaming] = useState(false);
  const [name, setName] = useState('');
  const [born, setBorn] = useState(false);
  // An egg kept warm before eggs moved into the rewards: carry it over.
  const [old, setOld] = useLocal<OldEgg>(KEYS.egg, { foundOn: null });
  useEffect(() => {
    if (!ready || !old.foundOn) return;
    if (!state.firstEgg) r.warmFirstEgg(old.foundOn);
    setOld({ foundOn: null });
  }, [ready, old.foundOn, state.firstEgg, r, setOld]);
  const due = ready && !!state.nest && nestDays >= HATCH_DAYS;
  useEffect(() => {
    if (!due) return;
    const t = setTimeout(() => { hatch(); setBorn(true); tap(30); }, calm() ? 0 : 1700);
    return () => clearTimeout(t);
  }, [due, hatch]);

  if (!ready) return <main className="screen" aria-busy="true" />;
  const { pets, eggs, nest, out, hatched } = state;
  const fresh = (born && pets.find(p => p.id === hatched)) || null;
  const pet = fresh ?? pets.find(p => p.id === out) ?? pets[0] ?? null;
  const waiting = eggs[0] ?? null;
  const first = !state.firstEgg;
  const canWarm = !nest && (first || !!waiting) && pets.length < PET_HOUSE;
  const n = Math.min(nestDays, HATCH_DAYS), left = HATCH_DAYS - n, today = days.has(todayIso());
  const eggSrc = nest ? (nest.first ? FIRST : eggArt(nest.kind)) : first ? '/figma/world/egg-new.svg' : waiting ? eggArt(waiting.kind) : null;
  const showEgg = !fresh && !!eggSrc && (!!nest || canWarm);
  const pat = () => { tap(10); const id = Date.now(); setLove(l => [...l.slice(-5), id]); setTimeout(() => setLove(l => l.filter(x => x !== id)), 1300); };
  const wake = () => { tap(16); if (first) r.warmFirstEgg(); else if (waiting) r.placeEgg(waiting.id); };

  const [title, line] = fresh ? ['It hatched!', `Meet ${petName(fresh)}. Tap to say hello.`]
    : due ? ['It\u2019s hatching', 'Watch closely.']
    : nest ? [left === 1 ? 'One more day' : `${left} days to go`, today ? 'You showed up today. Come back tomorrow.' : 'Tick one task today to keep it warm.']
    : canWarm ? [pets.length ? 'You have a new egg' : 'You found an egg', `Show up on ${HATCH_DAYS} days and it hatches.`]
    : pet ? [petName(pet), 'Out with your Mylo. Tap to say hello.'] : ['No pets yet', 'Open Gold chests on Sundays to find an egg.'];

  return (
    <main className="screen on-desk py">
      <header className="py-top"><BackBtn fallback="/apps" /><h1>Pets</h1><span /></header>
      <section className={`py-yard${pet ? ' has-pet' : ''}${showEgg ? ' has-egg' : ''}`} aria-label="Your garden">
        <span className="py-sun" /><span className="py-cloud" /><span className="py-cloud is-2" /><span className="py-hill" /><span className="py-hill is-2" />
        <span className="py-mylo"><Mylo look={look} /></span>
        {pet && <button type="button" key={pet.id} className="py-pet" onClick={pat} aria-label={`Say hello to ${petName(pet)}`}>
          <img src={petArt(pet.kind)} alt="" draggable={false} />
          {love.map((id, i) => <svg key={id} className="py-heart" style={{ ['--x' as string]: `${(i % 3 - 1) * 22}px` }} width="26" height="26" viewBox="0 0 24 24" aria-hidden><path fill="#F0427A" d="M12 21s-7.5-4.6-9.6-9.2C.9 8.3 3 4.5 6.7 4.5c2.1 0 3.9 1.1 5.3 3 1.4-1.9 3.200-3 5.300-3 3.700 0 5.800 3.800 4.300 7.300C19.500 16.400 12 21 12 21z" /></svg>)}
        </button>}
        {showEgg && eggSrc && <Egg src={eggSrc} near={n / HATCH_DAYS} shaking={due} />}
      </section>

      <div className="py-words" key={title}><h2>{title}</h2><p>{line}</p></div>
      {nest && !fresh && <div className="py-days" role="img" aria-label={`${n} of ${HATCH_DAYS} days`}>{Array.from({ length: HATCH_DAYS }, (_, i) => <i key={i} className={i < n ? 'is-on' : ''} />)}</div>}

      {fresh ? <div className="py-acts"><button type="button" className="btn-primary" onClick={() => { r.setOut(fresh.id); setBorn(false); setName(''); setNaming(true); }}>Give it a name</button></div>
        : due ? null
        : nest ? !today && <div className="py-acts"><Link href="/today" className="btn-primary">Go to Today</Link></div>
        : canWarm ? <div className="py-acts"><button type="button" className="btn-primary" onClick={wake}>Keep it warm</button></div>
        : pet ? <div className="py-acts"><button type="button" className="py-soft" onClick={() => { setName(pet.name ?? ''); setNaming(true); }}>Rename {petName(pet)}</button></div> : null}

      {(pets.length > 0 || eggs.length > 0) && (
        <section className="py-all" aria-label="Your pets and eggs">
          <h2>Yours <small>{pets.length} of {PET_HOUSE}</small></h2>
          <div className="py-row">
            {pets.map(p => <button key={p.id} type="button" className={`py-one${pet?.id === p.id ? ' is-out' : ''}`} aria-pressed={pet?.id === p.id} onClick={() => { tap(10); r.setOut(p.id); }}><span><img src={petArt(p.kind)} alt="" /></span>{petName(p)}</button>)}
            {eggs.map(e => <button key={e.id} type="button" className="py-one" disabled={!!nest} onClick={() => { tap(10); r.placeEgg(e.id); }} aria-label={`${EGGS[e.kind].name}, waiting`}><span><img className="is-egg" src={e.first ? FIRST : eggArt(e.kind)} alt="" /></span>Waiting</button>)}
          </div>
          {eggs.length >= BASKET && <p className="t-body-s c-2">Your basket is full. Hatch one to find more.</p>}
        </section>
      )}

      <Sheet open={naming} onClose={() => { setNaming(false); r.greet(); }} title="Give it a name">
        <form className="py-name" onSubmit={e => { e.preventDefault(); if (pet && name.trim()) r.namePet(pet.id, name); setNaming(false); r.greet(); }}>
          <label className="sr-only" htmlFor="py-name">Name</label>
          <input id="py-name" className="g-input" value={name} maxLength={20} onChange={e => setName(e.target.value)} placeholder={pet ? petName(pet) : ''} autoFocus />
          <button type="submit" className="btn-primary">Save</button>
        </form>
      </Sheet>
    </main>
  );
}
