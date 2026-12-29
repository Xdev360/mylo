'use client';

import { useEffect, useId, useMemo, useSyncExternalStore } from 'react';
import { backSvg, cardSvg, kigu } from '@/lib/rewards/card-art';
import { COLOURS, HEX, cardName, isWild, type Card, type Colour } from '@/lib/games/rush';
import { gemMark } from '@/lib/rewards/sticker';
import { useLook, type Look } from '@/lib/mylo';

/* The Mylo Cards deck (lib/rewards/card-art draws it). */
const DEEP: Record<Card['colour'], string> = { red: '#C23A2D', blue: '#1F5FCB', yellow: '#B98410', green: '#17864A', white: '#17864A', any: '#5F6BC9' };
const useU = () => useId().replace(/[^a-zA-Z0-9]/g, '');

export default function RushCard({ card, want, className = '' }: { card: Card; want?: Colour; className?: string }) {
  const u = useU();
  const html = useMemo(() => cardSvg({ id: '', colour: card.colour, n: card.n, k: card.k }, u), [card.colour, card.n, card.k, u]);
  return (
    <span className={`mc${isWild(card) ? ' is-wild' : ''} ${className}`} style={{ ['--want' as string]: want ? HEX[want] : undefined, ['--edge' as string]: DEEP[card.colour] }} data-want={want}>
      <svg viewBox="0 0 200 300" aria-hidden fontFamily="inherit" dangerouslySetInnerHTML={{ __html: html }} />
    </span>
  );
}
function Kigu({ colour, n }: { colour: Colour; n: number }) {
  const u = useU();
  const html = useMemo(() => kigu(colour, ([['happy', 'smile', ['blush']], ['linked', 'smile', ['blush']], ['happy', 'laugh', ['blush']], ['wink', 'tongue', ['blush']]] as [string, string, string[]][])[n % 4], u), [colour, n, u]);
  return <svg viewBox="-4 30 308 330" aria-hidden dangerouslySetInnerHTML={{ __html: html }} />;
}

/* Both sides in one, so it can turn over in the air. */
export function TurnCard(p: { card: Card; want?: Colour; className?: string }) {
  return <span className={`mc3 ${p.className ?? ''}`}><RushCard card={p.card} want={p.want} /><CardBack /></span>;
}

/* The back is black glass with your Mylo's face in the gem. Drawn once for the look you wear and shared
   by every card on the table, so a full hand costs one picture. */
let backUrl = '/figma/apps/mylo-card-back.svg', backFor = '';
const backSubs = new Set<() => void>();
function makeBack(look: Look) {
  const key = JSON.stringify(look); if (key === backFor) return; backFor = key;
  backUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 300" width="400" height="600">${backSvg(gemMark(look, 'g'))}</svg>`)}`;
  backSubs.forEach(f => f());
}
export function CardBack({ className = '' }: { className?: string }) {
  const [look] = useLook();
  useEffect(() => makeBack(look), [look]);
  const src = useSyncExternalStore(f => { backSubs.add(f); return () => { backSubs.delete(f); }; }, () => backUrl, () => '/figma/apps/mylo-card-back.svg');
  return <span className={`mc is-back ${className}`} style={{ ['--edge' as string]: '#000' }}><img src={src} alt="" draggable={false} /></span>;
}

/* After Any colour or Pick 4: say the colour. */
export function ColourPick({ card, onPick, onCancel }: { card: Card | null; onPick: (c: Colour) => void; onCancel: () => void }) {
  if (!card) return null;
  return (
    <div className="ax-pickcol" role="dialog" aria-label="Pick a colour">
      <button type="button" className="ax-pickcol-dim" aria-label="Put the card back" onClick={onCancel} />
      <div className="ax-pickcol-box">
        <p className="ax-600">{cardName(card)}: which colour?</p>
        <div className="ax-pickcol-row">
          {COLOURS.map((c, i) => <button key={c} type="button" style={{ background: HEX[c], animationDelay: `${i * 45}ms` }} onClick={() => { navigator.vibrate?.(8); onPick(c); }}><Kigu colour={c} n={i} />{c}</button>)}
        </div>
      </div>
    </div>
  );
}

export function RushHelp() {
  const eg: [Card, string][] = [
    [{ id: 'a', colour: 'red', n: -1, k: 'two' }, 'Next player picks two and misses a turn.'],
    [{ id: 'b', colour: 'blue', n: -1, k: 'hold' }, 'Next player misses a turn.'],
    [{ id: 'c', colour: 'green', n: -1, k: 'back' }, 'Play goes the other way. With two people it is a Hold on.'],
    [{ id: 'd', colour: 'any', n: -1, k: 'any' }, 'Play it on anything, then say the colour.'],
    [{ id: 'e', colour: 'any', n: -1, k: 'four' }, 'Say the colour. Next player picks four and misses a turn.']
  ];
  return <div className="ax-rush-help">{eg.map(([c, t]) => <div key={c.id}><span className="ax-rush-help-c"><RushCard card={c} /></span><p><b>{c.k === 'any' ? 'Any colour' : c.k === 'four' ? 'Pick 4' : c.k === 'two' ? 'Pick 2' : c.k === 'hold' ? 'Hold on' : 'Turn back'}</b><br />{t}</p></div>)}</div>;
}
