'use client';

import { useRouter } from 'next/navigation';
import { useState, useSyncExternalStore } from 'react';
import { detectBrowser } from '@/lib/account/system';
import { keep, keyName, rpc, type LinkGame } from '@/lib/games/table';
import type { Look } from '@/lib/mylo/data';
import { Face } from './PlayFace';

/* Google will not sign anyone in inside Snapchat's or Instagram's own little
   browser, so there the seat is carried over to the real one. */
const none = () => () => {};
export const useInApp = () => useSyncExternalStore(none, () => detectBrowser() === 'inapp', () => false);
export function Hop({ path, k }: { path: string; k: string }) {
  const [copied, setCopied] = useState(false), url = () => `${window.location.origin}${path}${k ? `#k=${k}` : ''}`;
  const hop = async () => {
    const u = url(), ua = navigator.userAgent;
    if (/android/i.test(ua)) { window.location.href = `intent://${u.replace(/^https?:\/\//, '').replace('#', '%23')}#Intent;scheme=https;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;end`; return; }
    try { await navigator.clipboard.writeText(u); setCopied(true); } catch { setCopied(true); }
  };
  return <><p>This app can’t sign you in with Google. Open the table in your own browser and you land right back in your seat.</p><button type="button" className="btn" onClick={() => void hop()}>{copied ? 'Link copied. Paste it in Safari' : 'Open in my browser'}</button><a className="tx" href={`/signin?next=${encodeURIComponent(path)}`}>Use my email here instead</a></>;
}

export const GAMES: { id: 'chess' | LinkGame; name: string; line: string; art: string }[] = [
  { id: 'chess', name: 'Chess', line: 'Two of you, or you and Mylo', art: '/figma/apps/app-chess.svg' },
  { id: 'rush', name: 'Mylo Cards', line: 'Two to four. Get rid of your cards', art: '/figma/apps/app-rush.svg' },
  { id: 'scrabble', name: 'Scrabble', line: 'Two of you and a lot of letters', art: '/figma/apps/app-scrabble.svg' },
  { id: 'hide', name: 'Hide and seek', line: 'Up to six, in the dark', art: '/hide/park-shot.webp' }
];
const nameOf = (g: string) => GAMES.find(x => x.id === g)!.name;

function Pick({ me, onPick }: { me: Look; onPick: (g: 'chess' | LinkGame) => void }) {
  return <section className="phi"><Face look={me} face="happy" size={120} /><h1>What are we playing?</h1><p>Send a friend the link. The first round needs no account.</p>
    <div className="pgames">{GAMES.map(g => <button key={g.id} type="button" onClick={() => onPick(g.id)}><img src={g.art} alt="" /><span><b>{g.name}</b><em>{g.line}</em></span></button>)}</div></section>;
}

function Make({ game, me, name, who, onBack, before }: { game: LinkGame; me: Look; name: string; who: React.ReactNode; onBack: () => void; before: () => void }) {
  const router = useRouter(), top = game === 'rush' ? 4 : game === 'hide' ? 6 : 2, [n, setN] = useState(game === 'scrabble' ? 2 : 3), [ask, setAsk] = useState(true), [busy, setBusy] = useState(false), [bad, setBad] = useState('');
  const make = async () => {
    setBusy(true); setBad(''); before();
    const { data, error } = await rpc<{ token: string; key: string }>('table_open', { p_game: game, p_max: n, p_ask: ask, p_name: name || 'A friend', p_look: me });
    if (!data) { setBusy(false); setBad(error || 'That did not work'); return; } keep.set(keyName(data.token), data.key); router.push(`/play/${data.token}`);
  };
  return <section className="phi pmake"><Face look={me} face="smile" size={104} /><h1>{game === 'scrabble' ? 'You and one friend' : 'How many of you?'}</h1>
    {game !== 'scrabble' && <div className="pmany" role="radiogroup" aria-label="How many people">{Array.from({ length: top - 1 }, (_, i) => i + 2).map(x => <button key={x} type="button" role="radio" aria-checked={n === x} onClick={() => setN(x)}>{x}</button>)}</div>}
    <h2>Who can come in?</h2>
    <div className="pwho" role="radiogroup" aria-label="Who can come in">
      <button type="button" role="radio" aria-checked={ask} onClick={() => setAsk(true)}><span><b>I let each person in</b><em>You tap yes when they knock</em></span><i /></button>
      <button type="button" role="radio" aria-checked={!ask} onClick={() => setAsk(false)}><span><b>Anyone with the link</b><em>First ones to open it get the seats</em></span><i /></button>
    </div>
    {who}<button type="button" className="btn" disabled={busy} onClick={() => void make()}>{busy ? 'Setting the table' : 'Make my link'}</button><button type="button" className="tx" onClick={onBack}>Another game</button>
    <p className="psmall">{nameOf(game)}. The link stops working after 24 hours.</p>{bad && <p className="perr" role="alert">{bad}</p>}</section>;
}
export const Setup = { Pick, Make };
