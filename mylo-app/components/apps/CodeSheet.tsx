'use client';

import '@/styles/home.css';
import '@/styles/store.css';
import Link from 'next/link';
import { useState } from 'react';
import Sheet from '@/components/ui/Sheet';
import { tap } from '@/lib/core/spring';
import { storeApp } from '@/lib/apps/catalogue';
import { redeem, useUnlocks } from '@/lib/apps/unlocks';
import { useRemoved } from './useRemoved';
import { GlassIcon } from './GlassIcon';

/* Type a code, get the apps it opens. Codes come from Mylo's own posts; what
   they open is decided on the server. */
export default function CodeSheet({ open, onClose, start = '', want }: { open: boolean; onClose: () => void; start?: string; want?: string }) {
  const { signedIn } = useUnlocks();
  const [code, setCode] = useState(start);
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState('');
  const [got, setGot] = useState<{ apps: string[]; had: boolean } | null>(null);
  const { putBack } = useRemoved();
  const close = () => { onClose(); setTimeout(() => { setGot(null); setBad(''); setCode(''); }, 350); };
  const go = async () => {
    if (busy || code.trim().length < 4) return;
    setBusy(true); setBad('');
    const r = await redeem(code);
    setBusy(false);
    if ('error' in r) { setBad(r.error); tap(40); return; }
    r.apps.forEach(putBack); setGot(r); tap(18);
  };
  const opened = (got?.apps ?? []).map(storeApp).filter(a => !!a);
  const first = opened.find(a => a.id === want) ?? opened[0];
  return (
    <Sheet open={open} onClose={close} title={got ? (got.had ? 'You already have it' : opened.length > 1 ? `${opened.length} apps opened` : `${first?.title ?? 'It'} is yours`) : 'Enter a code'}
           sub={got ? (opened.length > 1 ? 'You\u2019ll find them with your apps.' : 'You\u2019ll find it with your apps.') : 'We share codes in our posts. Each one opens an app or a few.'} labelId="code-sheet">
      {got ? <>
        <div className="st2-got">{opened.map((a, i) => <span key={a.id} style={{ ['--i' as string]: i }}><GlassIcon id={a.id} size={72} bold /><b>{a.title}</b></span>)}</div>
        {first && <Link href={first.href} className="st2-btn" onClick={close}>Open {first.title}</Link>}
        <button type="button" className="st2-btn is-soft" onClick={close}>Done</button>
      </> : signedIn ? (
        <form className="st2-form" onSubmit={e => { e.preventDefault(); void go(); }}>
          <label className={`st2-code${bad ? ' is-bad' : ''}`}><span className="sr-only">Your code</span>
            <input value={code} onChange={e => { setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20)); setBad(''); }} placeholder="CODE" autoCapitalize="characters" autoCorrect="off" autoComplete="off" spellCheck={false} data-mic="off" /></label>
          <p className="st2-bad" role="alert">{bad}</p>
          <button type="submit" className="st2-btn" disabled={busy || code.length < 4}>{busy ? 'Checking' : 'Open it'}</button>
        </form>
      ) : <><p className="st2-p">Sign in so your apps stay with your account.</p><Link href="/signin?next=/store" className="st2-btn">Sign in</Link></>}
    </Sheet>
  );
}
