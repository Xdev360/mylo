'use client';

import { COLOURS, HEX, isWild, cardName, type Card, type Colour } from '@/lib/rush';

/* The Colour Rush cards: one strong colour, a soft disc, white marks. The two
   cards that pick a colour are black with all four colours on them. */
function Mark({ card, small = false }: { card: Card; small?: boolean }) {
  if (card.k === 'two') return <>+2</>;
  if (card.k === 'four' && small) return <>+4</>;
  if (card.k === 'hold') return <svg viewBox="0 0 24 24" className="ax-card-ic" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden><circle cx="12" cy="12" r="9" /><path d="M9.6 9v6M14.4 9v6" /></svg>;
  if (card.k === 'back') return <svg viewBox="0 0 24 24" className="ax-card-ic" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M4 9h14l-4.500-4.500M20 15H6l4.500 4.500" /></svg>;
  if (card.k === 'any' && small) return <span className="ax-card-dot4" />;
  if (isWild(card)) return <span className="ax-card-quad">{COLOURS.map(c => <i key={c} style={{ background: HEX[c] }} />)}{card.k === 'four' && <b>+4</b>}</span>;
  return <>{card.n}</>;
}

export default function RushCard({ card, want, className = '' }: { card: Card; want?: Colour; className?: string }) {
  return (
    <span className={`ax-card${isWild(card) ? ' is-wild' : ''} ${className}`} style={{ background: HEX[card.colour], ['--want' as string]: want ? HEX[want] : undefined }} data-want={want}>
      {!isWild(card) && <span className="ax-card-disc" />}
      <span className="ax-card-corner"><Mark card={card} small /></span>
      <span className="ax-card-n"><Mark card={card} /></span>
      <span className="ax-card-corner is-end"><Mark card={card} small /></span>
    </span>
  );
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
          {COLOURS.map((c, i) => <button key={c} type="button" style={{ background: HEX[c], animationDelay: `${i * 45}ms` }} onClick={() => { navigator.vibrate?.(8); onPick(c); }}>{c}</button>)}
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
