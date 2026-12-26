'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import Orbit from '@/components/motion/Orbit';
import Mylo from '@/components/world/Mylo';
import { useLook } from '@/lib/world';
import { BackBtn } from './bits';
import { PET_HOUSE, eggArt, petArt, petName, useRewards } from '@/lib/rewards';

/* Pet house: the garden with your Mylo and whoever is out, and everyone you
   have hatched on a drum below. Spin to a pet and take it out; the empty
   places are eggs still to hatch. */
export default function PetHouse() {
  const r = useRewards();
  const router = useRouter();
  const [look] = useLook();
  const [at, setAt] = useState(0);
  if (!r.ready) return <main className="screen" aria-busy="true" />;
  const { pets, out } = r.state;
  const buddy = pets.find(p => p.id === out) ?? null;
  const slots = Array.from({ length: PET_HOUSE }, (_, i) => pets[i] ?? null);
  const cur = slots[at];
  const isOut = !!cur && cur.id === out;
  return (
    <main className="screen rw on-desk">
      <header className="rw-top"><BackBtn fallback="/apps" /><h1 className="rw-top-title">Pets</h1><span className="rw-top-count">{pets.length} of {PET_HOUSE}</span></header>
      <section className={`pt-yard${buddy ? ' has-pet' : ''}`} aria-label={buddy ? `${petName(buddy)} is out with you` : 'Your garden'}>
        <i />{buddy && <span className="pt-tag">Out with {petName(buddy)}</span>}
        <span className="pt-mylo"><Mylo look={look} /></span>
        {buddy && <Link href="/pets" className="pt-pet" key={buddy.id} aria-label={`Play with ${petName(buddy)}`}><img src={petArt(buddy.kind)} alt="" /></Link>}
      </section>
      <Orbit index={at} onIndex={setAt} height={0.46} itemSize={0.34} onPick={() => (cur ? r.setOut(cur.id) : router.push('/eggs'))}
             items={slots.map((p, i) => ({ id: p?.id ?? `empty-${i}`, label: p ? petName(p) : 'An egg to hatch', node: <span className={`pt-slot${p ? '' : ' is-egg'}`}><img src={p ? petArt(p.kind) : eggArt(i % 2 ? 'purple-galaxy' : 'orange-sunset')} alt="" /></span> }))} />
      <div key={at} className="bst-words"><h3>{cur ? petName(cur) : 'Room for one more'}</h3><p>{cur ? (isOut ? 'Walking with your Mylo' : 'Resting at home') : 'Hatch an egg and it moves in here'}</p></div>
      <button type="button" className="btn-primary rw-wide" disabled={isOut} onClick={() => (cur ? r.setOut(cur.id) : router.push('/eggs'))}>{cur ? (isOut ? 'Out with you now' : `Take ${petName(cur)} out`) : 'Find an egg'}</button>
    </main>
  );
}
