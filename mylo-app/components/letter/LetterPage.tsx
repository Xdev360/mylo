'use client';

import '@/styles/letter.css';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useProfile } from '@/lib/account/profile';
import { openedLetter, useLetter, type Letter } from '@/lib/account/letters';
import { useFounder } from '@/lib/apps';
import { crispImage, savePicture } from '@/lib/core/picture';
import { tap } from '@/lib/core/spring';
import { useLook } from '@/lib/mylo';
import { myloPicture } from '@/lib/rewards/sticker-picture';
import { INKS, SHAPES, drawStamp, type Ink, type Shape, type StampOf } from './stamp';

/* The thank you letter: an envelope with your name, the letter inside, and a
   stamp with your own Mylo to save and post. It stays in Notifications. */
const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
const Ico = ({ d }: { d: string }) => <svg viewBox="0 0 24 24" width="22" height="22" {...P} aria-hidden><path d={d} /></svg>;
type Kit = { font: string; mylo: HTMLImageElement; icon: HTMLImageElement };
const SAMPLE: Letter = { slug: 'thank-you', role: 'founder', no: null, of_total: null, notes: 0, sent_at: '', opened_at: null };

function Stamp({ kit, who, ink, shape, width, className }: { kit: Kit | null; who: StampOf; ink: Ink; shape: Shape; width: number; className?: string }) {
  const c = useRef<HTMLCanvasElement>(null), [w, h] = SHAPES[shape];
  useEffect(() => { if (kit && c.current) drawStamp(c.current, kit, who, ink, shape, width); }, [kit, who, ink, shape, width]);
  return <canvas ref={c} className={className} style={{ aspectRatio: `${w}/${h}` }} role="img" aria-label={`A stamp with your Mylo on it. ${who.name}${who.role === 'founder' ? ' built Mylo' : ' helped build Mylo'}`} />;
}

export default function LetterPage() {
  const router = useRouter(), { profile } = useProfile(), [look] = useLook(), founder = useFounder(), sent = useLetter('thank-you');
  // The founder can look at it before it is sent.
  const letter = sent ?? (sent === null && founder ? SAMPLE : sent);
  const name = ((profile.name || '').trim().split(/\s+/)[0] || profile.username || 'friend').slice(0, 16);
  const who = useMemo<StampOf>(() => ({ name, role: letter?.role === 'founder' ? 'founder' : 'tester', no: letter?.no ?? null, of: letter?.of_total ?? null }), [name, letter]);
  const [kit, setKit] = useState<Kit | null>(null), [open, setOpen] = useState<'shut' | 'opening' | 'open'>('shut'), [ink, setInk] = useState(INKS[0]), [shape, setShape] = useState<'post' | 'story'>('post'), [busy, setBusy] = useState(false), [note, setNote] = useState('');
  useEffect(() => {
    let off = false;
    void Promise.all([myloPicture(look, undefined, 2000), crispImage('/icon-512.png'), document.fonts?.ready]).then(([mylo, icon]) => { if (!off) setKit({ mylo, icon, font: getComputedStyle(document.body).fontFamily || 'Figtree, sans-serif' }); }).catch(() => {});
    return () => { off = true; };
  }, [look]);
  const unseal = () => { if (open !== 'shut') return; tap(16); setOpen('opening'); if (sent) openedLetter('thank-you'); const calm = window.matchMedia('(prefers-reduced-motion:reduce)').matches; setTimeout(() => { setOpen('open'); window.scrollTo(0, 0); }, calm ? 0 : 1500); };

  const make = useCallback(async () => { if (!kit) return null; const c = document.createElement('canvas'); drawStamp(c, kit, who, ink, shape, 2160); return new Promise<Blob | null>(ok => c.toBlob(ok, 'image/png')); }, [kit, who, ink, shape]);
  const run = async (share: boolean) => {
    if (busy) return; setBusy(true); setNote(''); tap(10);
    try {
      const b = await make(); if (!b) return; const file = new File([b], `Mylo stamp ${shape}.png`, { type: 'image/png' });
      if (share && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], text: 'I helped test Mylo. It is live now: https://app.staymylo.com' });
      else if ((await savePicture(b, file.name, 'My Mylo stamp')) === 'saved') setNote('Saved. Now go and post it');
    } catch (e) { if ((e as Error).name !== 'AbortError') setNote('That did not save. Try again'); } finally { setBusy(false); }
  };

  if (letter === undefined) return <main className="lt no-tabs" aria-busy="true" />;
  if (letter === null) return <main className="lt is-none no-tabs"><h1>No letter here yet</h1><p>When Mylo writes to you, it shows up in Notifications.</p><button type="button" className="lt-btn" onClick={() => router.push('/today')}>Back to Mylo</button></main>;
  const back = () => (window.history.length > 1 ? router.back() : router.push('/notifications'));

  if (open !== 'open') return (
    <main className={`lt no-tabs is-shut${open === 'opening' ? ' is-opening' : ''}`}>
      <button type="button" className="lt-x" aria-label="Close" onClick={back}><Ico d="M18 6 6 18M6 6l12 12" /></button>
      <button type="button" className="lt-env" onClick={unseal} aria-label={`Open the letter for ${name}`}>
        <span className="lt-in"><i /><i /><i /><i /></span><span className="lt-back" /><span className="lt-front" /><span className="lt-flap" />
        <span className="lt-seal"><img src="/icon-192.png" alt="" /></span>
        <span className="lt-for"><small>For</small>{name}</span>
        <Stamp kit={kit} who={who} ink={ink} shape="stamp" width={260} className="lt-mini" />
      </button>
      <div className="lt-ask"><h1>{name}, this is for you</h1><button type="button" className="lt-btn" onClick={unseal}>Open it</button></div>
    </main>
  );
  return (
    <main className="lt is-open no-tabs">
      <button type="button" className="lt-x" aria-label="Close" onClick={back}><Ico d="M18 6 6 18M6 6l12 12" /></button>
      <article className="lt-paper">
        <Stamp kit={kit} who={who} ink={ink} shape="stamp" width={300} className="lt-corner" />
        <p className="lt-date">{(letter.sent_at ? new Date(letter.sent_at) : new Date()).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
        <h1>Dear {name},</h1>
        <p>Mylo is live, and you are a big part of why.</p>
        {letter.role === 'tester' ? <>
          <p>You came in when things were still breaking. You tried it anyway, and you stayed.{letter.notes > 0 && ` You sent us ${letter.notes} ${letter.notes === 1 ? 'bug or idea' : 'bugs and ideas'}, and Mylo is better for it.`}</p>
          <p>We are past testing now, but your voice still comes first. If anything bothers you, tell us and it goes to the top of our list.</p>
          <p>When Mylo grows, there will be a reward for the people who helped, in big ways and small ones. We will not forget you, and we will never take you for granted.</p>
          <p>Thank you for believing in us early.</p>
        </> : <p>You built this, and people showed up for it. Every tester got a letter like this one, with their own Mylo on the stamp.</p>}
        <p className="lt-sign">With love,<b>Mylo and everyone at Wintech Studio</b></p>
      </article>
      <section className="lt-stamp">
        <h2>Your stamp</h2><p>That is your own Mylo. Save it, post it, and bring your people.</p>
        <div className="lt-show" style={{ background: ink.back }}><Stamp kit={kit} who={who} ink={ink} shape={shape} width={720} className={`is-${shape}`} /></div>
        <div className="lt-inks" role="radiogroup" aria-label="Colour">{INKS.map(i => <button key={i.id} type="button" role="radio" aria-checked={ink.id === i.id} aria-label={i.name} style={{ background: `linear-gradient(${i.top}, ${i.low})` }} onClick={() => { tap(); setInk(i); }} />)}</div>
        <div className="lt-seg" role="radiogroup" aria-label="Size">{(['post', 'story'] as const).map(s => <button key={s} type="button" role="radio" aria-checked={shape === s} onClick={() => { tap(); setShape(s); }}>{s === 'post' ? 'Post' : 'Story'}</button>)}</div>
        <div className="lt-acts"><button type="button" className="lt-btn" disabled={!kit || busy} onClick={() => void run(false)}><Ico d="M12 4v11m0 0 4-4m-4 4-4-4M5 20h14" />Save</button><button type="button" className="lt-btn is-soft" disabled={!kit || busy} onClick={() => void run(true)}><Ico d="M12 15V4m0 0 4 4m-4-4L8 8M5 12v7h14v-7" />Share</button></div>
        <p className="lt-note" role="status">{note || 'This letter stays in your Notifications'}</p>
      </section>
    </main>
  );
}
