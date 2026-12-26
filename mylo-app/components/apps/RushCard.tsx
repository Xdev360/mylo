'use client';

import { useId } from 'react';
import { ARM_PATHS, BODY_PATH } from '@/lib/mylo-shape';
import { COLOURS, HEX, isWild, cardName, type Card, type Colour } from '@/lib/rush';

/* The Mylo deck (Figma "Mylo \u00b7 Card game (new deck)"): every card is Mylo.
   The number sits on his belly, his colour is the suit and his face tells you
   what the card does. The two that pick a colour are Mylo in all four. */
const DEEP: Record<Card['colour'], string> = { red: '#B9262A', blue: '#134FB0', yellow: '#B97B00', green: '#0E6E40', white: '#0E6E40', any: '#000000' };
const K = '#17171A';
const eyes = (c: Card, ink = K) => {
  const kind = c.k === 'two' || c.k === 'four' ? 'wow' : c.k === 'hold' ? 'sleep' : c.k === 'back' ? 'wink' : c.k === 'any' ? 'happy' : ['look', 'happy', 'wink', 'look', 'happy', 'wow', 'wink', 'look', 'happy', 'wow'][c.n] ?? 'look';
  const line = { stroke: ink, strokeWidth: 7, strokeLinecap: 'round' as const, fill: 'none' };
  if (kind === 'happy') return <path d="M96 174c6-14 20-14 26 0M178 174c6-14 20-14 26 0" {...line} />;
  if (kind === 'sleep') return <path d="M96 164c6 12 20 12 26 0M178 164c6 12 20 12 26 0" {...line} />;
  if (kind === 'wow') return <g fill={ink}><circle cx="109" cy="165" r="13" /><circle cx="191" cy="165" r="13" /></g>;
  if (kind === 'wink') return <><rect x="100" y="152" width="19" height="26" rx="9" fill={ink} /><path d="M178 170c6-12 20-12 26 0" {...line} /></>;
  return <g fill={ink}><rect x="100" y="152" width="19" height="26" rx="9" /><rect x="180" y="152" width="19" height="26" rx="9" /><rect x="117" y="163" width="65" height="4" /></g>;
};
const Shape = ({ fill }: { fill: string }) => <g fill={fill}><g transform="scale(3)">{ARM_PATHS.map((d, i) => <path key={i} d={d} />)}</g><path d={BODY_PATH} /></g>;
const HOLD = 'M126 214v72M174 214v72', BACK = 'M92 230h108l-26-26M208 272H100l26 26';

export default function RushCard({ card, want, className = '' }: { card: Card; want?: Colour; className?: string }) {
  const u = useId().replace(/:/g, '');
  const wild = isWild(card), hex = HEX[card.colour], word = card.k === 'two' ? '+2' : card.k === 'four' ? '+4' : card.k ? '' : String(card.n);
  // White on yellow is hard to read, so yellow wears ink.
  const on = card.colour === 'yellow' ? '#2E1E00' : '#fff', num = card.colour === 'yellow' ? '#A66A00' : hex;
  const corner = (
    <g fill={on} stroke="none">
      {word ? <text x="26" y="42" fontSize={word.length > 1 ? 31 : 38} fontWeight="600" textAnchor={word.length > 1 ? 'start' : 'middle'} dx={word.length > 1 ? -8 : 8}>{word}</text>
        : card.k === 'any' ? <g>{COLOURS.map((c, i) => <circle key={c} cx={27 + (i % 2) * 15} cy={27 + Math.floor(i / 2) * 15} r="6.500" fill={HEX[c]} />)}</g>
        : card.k === 'hold' ? <path d="M28 24v20M40 24v20" stroke={on} strokeWidth="7" strokeLinecap="round" /> : <path d="M21 29h25l-7-7M48 41H23l7 7" stroke={on} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" fill="none" />}
      {!wild && <g transform="translate(21 54) scale(.078)"><Shape fill={on} /></g>}
    </g>
  );
  return (
    <span className={`mc${wild ? ' is-wild' : ''} ${className}`} style={{ ['--want' as string]: want ? HEX[want] : undefined, ['--edge' as string]: DEEP[card.colour] }} data-want={want}>
      <svg viewBox="0 0 200 300" aria-hidden fontFamily="inherit" letterSpacing="-1.500">
        <defs><linearGradient id={`g${u}`} x1="0" y1="0" x2=".5" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".2" /><stop offset=".5" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".14" /></linearGradient>{wild && <clipPath id={`c${u}`}><path d={BODY_PATH} /></clipPath>}</defs>
        <rect width="200" height="300" rx="26" fill="#fff" /><rect x="9" y="9" width="182" height="282" rx="18" fill={hex} /><rect x="9" y="9" width="182" height="282" rx="18" fill={`url(#g${u})`} />
        {!wild && <g transform="translate(27 49) scale(.52)" opacity=".85"><Shape fill={DEEP[card.colour]} /></g>}
        <g transform="translate(22 41) scale(.52)">
          {wild ? <><g transform="scale(3)"><path d={ARM_PATHS[0]} fill={HEX.yellow} /><path d={ARM_PATHS[1]} fill={HEX.green} /></g><g clipPath={`url(#c${u})`}><path d="M0 0h150v196H0Z" fill={HEX.red} /><path d="M150 0h150v196H150Z" fill={HEX.blue} /><path d="M0 196h150v170H0Z" fill={HEX.yellow} /><path d="M150 196h150v170H150Z" fill={HEX.green} /></g></> : <Shape fill="#fff" />}
          {eyes(card, wild ? '#fff' : K)}
          {card.k === 'any' && <path d="M128 206c10 14 34 14 44 0" stroke="#fff" strokeWidth="7" strokeLinecap="round" fill="none" />}
          {card.k === 'hold' && <path d={HOLD} stroke={num} strokeWidth="22" strokeLinecap="round" />}
          {card.k === 'back' && <path d={BACK} stroke={num} strokeWidth="17" strokeLinecap="round" strokeLinejoin="round" fill="none" />}
        </g>
        {word && <text x="99" y={word.length > 1 ? 201 : 207} textAnchor="middle" fontSize={word.length > 1 ? 70 : 88} fontWeight="600" fill={wild ? '#fff' : num} letterSpacing="-4">{word}</text>}
        {corner}<g transform="rotate(180 100 150)">{corner}</g>
      </svg>
    </span>
  );
}

/* Both sides in one, so it can turn over in the air. */
export function TurnCard(p: { card: Card; want?: Colour; className?: string }) {
  return <span className={`mc3 ${p.className ?? ''}`}><RushCard card={p.card} want={p.want} /><CardBack /></span>;
}

/* The back: rows of little Mylos and one big one looking at you. */
export function CardBack({ className = '' }: { className?: string }) {
  return <span className={`mc is-back ${className}`} style={{ ['--edge' as string]: '#000' }}><img src="/figma/apps/mylo-card-back.svg" alt="" draggable={false} /></span>;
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
          {COLOURS.map((c, i) => <button key={c} type="button" style={{ background: HEX[c], animationDelay: `${i * 45}ms` }} onClick={() => { navigator.vibrate?.(8); onPick(c); }}><svg viewBox="0 30 300 330" aria-hidden><Shape fill="#fff" />{eyes({ id: '', colour: c, n: i })}</svg>{c}</button>)}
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
