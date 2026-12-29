'use client';

import '@/styles/world.css';
import { useRef, useState } from 'react';
import { EASE, calm, tap } from '@/lib/core/spring';
import Mylo from '@/components/mylo/Mylo';
import { useLook } from '@/lib/mylo';
import Orbit, { type OrbitHandle } from './Orbit';
import Sticker from './Sticker';
import Count from './Count';

/* Every badge on a drum you can spin, or all of them at once in a honeycomb.
   Wear one and the badge itself flies onto your Mylo and stays there. */
export type StageBadge = { id: string; title: string; line?: string; earned: boolean; when?: string; have?: number; need?: number; left?: string };

const Grid = () => <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden><circle cx="6" cy="5" r="2.4" /><circle cx="18" cy="5" r="2.4" /><circle cx="12" cy="9.500" r="2.4" /><circle cx="6" cy="14" r="2.4" /><circle cx="18" cy="14" r="2.4" /><circle cx="12" cy="18.500" r="2.4" /></svg>;
const Drum = () => <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><rect x="8" y="6" width="8" height="12" rx="2.500" /><path d="M4.500 8.500v7M19.500 8.500v7" /></svg>;

export default function BadgeStage({ badges, worn, onWear, onShare, start }: { badges: StageBadge[]; worn: string | null; onWear: (id: string | null) => void; onShare?: (id: string) => void; start?: string }) {
  const [look] = useLook();
  const firstAt = Math.max(0, badges.findIndex(b => b.id === (start ?? worn ?? badges.find(x => x.earned)?.id)));
  const [at, setAt] = useState(firstAt);
  const [mode, setMode] = useState<'orbit' | 'grid'>('orbit');
  const orb = useRef<OrbitHandle>(null), me = useRef<HTMLSpanElement>(null), pin = useRef<HTMLSpanElement>(null);
  const b = badges[at];
  const wearing = worn === b.id;

  const wear = () => {
    tap(12);
    if (wearing) { onWear(null); return; }
    const from = orb.current?.rect(at), src = orb.current?.el(at);
    onWear(b.id);
    if (calm() || !from || !src) return;
    requestAnimationFrame(() => {
      const to = pin.current?.getBoundingClientRect(); if (!to) return;
      const fly = src.cloneNode(true) as HTMLElement;
      fly.style.cssText = `position:fixed;z-index:200;left:${from.left}px;top:${from.top}px;width:${from.width}px;height:${from.height}px;margin:0;pointer-events:none;will-change:transform`;
      document.body.appendChild(fly); pin.current!.style.opacity = '0';
      const dx = to.left + to.width / 2 - (from.left + from.width / 2), dy = to.top + to.height / 2 - (from.top + from.height / 2), s = to.width / from.width;
      const a = fly.animate([
        { transform: 'translate(0,0) scale(1) rotateY(0deg)' },
        { transform: 'translate(0,14px) scale(1.06,.95) rotateY(0deg)', offset: .16, easing: EASE.enter },
        { transform: `translate(${dx * .35}px,${dy * .6 - 46}px) scale(.78) rotateY(220deg)`, offset: .56, easing: 'cubic-bezier(.4,0,.6,1)' },
        { transform: `translate(${dx}px,${dy}px) scale(${s}) rotateY(360deg)` }
      ], { duration: 760, fill: 'forwards' });
      a.finished.catch(() => {}).finally(() => {
        fly.remove(); if (pin.current) pin.current.style.opacity = '';
        me.current?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.14,.86)' }, { transform: 'scale(.95,1.08)' }, { transform: 'scale(1)' }], { duration: 460, easing: EASE.enter });
        tap(16);
      });
    });
  };

  return (
    <section className={`bst is-${mode}`}>
      <header className="bst-top">
        <span className="bst-me" ref={me} aria-hidden><Mylo look={look} shadow={false} /><span ref={pin} className="bst-pin">{worn && <Sticker id={worn} />}</span></span>
        <div><h2 className="bst-h">Badges</h2><p className="bst-sub">{badges.filter(x => x.earned).length} of {badges.length}</p></div>
        <button type="button" className="bst-mode" aria-label={mode === 'orbit' ? 'See them all' : 'See one at a time'} onClick={() => { tap(); setMode(m => (m === 'orbit' ? 'grid' : 'orbit')); }}>{mode === 'orbit' ? <Grid /> : <Drum />}</button>
      </header>
      <Orbit handle={orb} index={at} onIndex={setAt} mode={mode} onPick={i => { if (mode === 'grid') { setAt(i); setMode('orbit'); } }}
             items={badges.map(x => ({ id: x.id, label: `${x.title}${x.earned ? '' : ', not earned yet'}`, dim: !x.earned, node: <Sticker id={x.id} earned={x.earned} /> }))} />
      <div className="bst-info" aria-live="polite" inert={mode === 'grid'}>
        <div key={b.id} className="bst-words">
          <h3>{b.title}</h3>
          {b.line && <p>{b.line}</p>}
          {b.earned ? <p className="bst-when">{b.when ? `Earned ${b.when}` : 'Earned'}</p>
            : b.need ? <div className="bst-bar"><span><i style={{ transform: `scaleX(${Math.min(1, (b.have ?? 0) / b.need)})` }} /></span><p className="bst-when"><Count to={b.have ?? 0} fmt={n => (b.need! % 1 || (b.have ?? 0) % 1 ? n.toFixed(1) : String(Math.round(n)))} /> of {b.need}</p></div>
              : <p className="bst-when">{b.left ?? 'Not yet'}</p>}
        </div>
        {b.earned && <div className="bst-acts"><button type="button" className="btn-primary" onClick={wear}>{wearing ? 'Take it off' : 'Wear it'}</button>
          {onShare && <button type="button" className="bst-soft" onClick={() => onShare(b.id)}>Show a friend</button>}</div>}
      </div>
    </section>
  );
}
