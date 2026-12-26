'use client';

import { useEffect, useRef } from 'react';
import { Spring, calm, run, tap } from '@/lib/spring';
import { useRouter } from 'next/navigation';
import Icon from '@/components/Icon';
import { useLocal } from '@/lib/local';
import { todayIso } from '@/lib/dates';
import { KEYS, type Egg as OldEgg } from '@/lib/world';
import { EGGS, HATCH_DAYS, eggArt, useRewards } from '@/lib/rewards';
import { morph } from '@/components/apps/motion';
import { WorldHeader, WorldPage, wi } from './ui';

/* The egg in its nest. Touch it and it rocks on a spring, harder the closer it
   is to hatching; it stirs on its own now and then. */
function Egg({ src, near = 0 }: { src: string; near?: number }) {
  const el = useRef<HTMLImageElement>(null);
  const s = useRef<Spring | null>(null);
  const rock = (v: number) => {
    const sp = (s.current ??= Object.assign(new Spring(0, 'expressive', 0.05), { c: 7 })); sp.v += v * (sp.v < 0 ? -1 : 1);
    run(dt => { const m = sp.step(dt); if (el.current) el.current.style.transform = `rotate(${sp.x.toFixed(2)}deg) scale(${(1 + Math.abs(sp.x) / 420).toFixed(3)},${(1 - Math.abs(sp.x) / 420).toFixed(3)})`; return m; });
  };
  useEffect(() => { if (calm()) return; const t = setInterval(() => { if (!document.hidden) rock(60 + near * 170); }, 3600 - near * 1400); return () => clearInterval(t); }, [near]);
  return <button type="button" className="eg" aria-label="Your egg. Give it a nudge" onClick={() => { tap(14); if (!calm()) rock(230 + near * 160); }}><img ref={el} src={src} alt="" style={{ viewTransitionName: 'w-egg' }} /><span className="eg-nest" /></button>;
}
const Days = ({ n }: { n: number }) => <div className="eg-days" role="img" aria-label={`${n} of ${HATCH_DAYS} active days`}>{Array.from({ length: HATCH_DAYS }, (_, i) => <i key={i} className={i < n ? 'is-on' : ''}>{i + 1}</i>)}</div>;

/* EG1 · You found an egg (879:178114) until it is kept warm, then
   EG2 · Hatching soon (879:178134): five active days and it hatches.

   The egg lives in the rewards nest, the same one Gold chest eggs go to
   (lib/rewards.ts), so the hub, the collection, the pet house and this
   screen always count the same eggs. EG1 shows the first egg, given once,
   or a chest egg waiting in the basket; with nothing to warm it sends you to
   the nest. When the days are in, the nest plays the hatch (XT8). */
export default function Eggs() {
  return <WorldPage className="w-egg-screen"><EggBody /></WorldPage>;
}

function EggBody() {
  const router = useRouter();
  const r = useRewards();
  const { ready, state, nestDays, days } = r;
  // An egg kept warm before the egg moved into the rewards nest: carry it over.
  const [old, setOld] = useLocal<OldEgg>(KEYS.egg, { foundOn: null });
  useEffect(() => {
    if (!ready || !old.foundOn) return;
    if (!state.firstEgg) r.warmFirstEgg(old.foundOn);
    setOld({ foundOn: null });
  }, [ready, old.foundOn, state.firstEgg, r, setOld]);

  const waiting = state.eggs[0] ?? null;
  const nothing = ready && !state.nest && !waiting && state.firstEgg;
  const hatched = ready && !!state.nest && nestDays >= HATCH_DAYS;
  useEffect(() => { if (nothing || hatched) router.replace('/rewards/nest'); }, [nothing, hatched, router]);
  if (!ready || nothing || hatched) return null;

  if (!state.nest) {
    const first = !state.firstEgg;
    return (
      <>
        <WorldHeader kind="close" fallback="/apps" />
        <div className="w-egg-intro">
          {!first && <p className="t-body-s c-2">{EGGS[waiting!.kind].name}</p>}
          <h1 className="w-display-s">You found an egg</h1>
          <p className="t-body c-2 w-egg-lede">Show up for 5 days and it hatches into {first || !state.pets.length ? 'your first pet' : 'a new buddy'}.</p>
        </div>
        <Egg src={first ? '/figma/world/egg-new.svg' : eggArt(waiting!.kind)} />
        <Days n={0} />
        <div className="spacer" />
        <button type="button" className="btn-primary w-wide" onClick={() => morph(() => (first ? r.warmFirstEgg() : r.placeEgg(waiting!.id)))}>Keep it warm</button>
      </>
    );
  }

  const n = Math.min(nestDays, HATCH_DAYS);
  const today = days.has(todayIso());
  return (
    <>
      <WorldHeader kind="close" title="Hatching soon" fallback="/apps" />
      <Egg src={state.nest.first ? '/figma/world/egg-warm.svg' : eggArt(state.nest.kind)} near={n / HATCH_DAYS} />
      <Days n={n} />
      <ul className="w-rows card">
        <li><Icon name={wi('done')} size={22} /><span className="t-body">Tick 1 task today</span><span className="t-body-s w-green">Day {Math.min(n + (today ? 0 : 1), HATCH_DAYS)}</span></li>
        <li><Icon name={wi('heart')} size={22} /><span className="t-body">Two minute versions count</span><span className="t-body-s w-green">Yes</span></li>
        <li><Icon name={wi('streak')} size={22} /><span className="t-body">Keep your streak</span><span className="t-body-s w-green">Doesn’t reset</span></li>
      </ul>
      <div className="spacer" />
      <p className="t-caption c-3 w-end">Missed days pause it. They never crack it back.</p>
    </>
  );
}
