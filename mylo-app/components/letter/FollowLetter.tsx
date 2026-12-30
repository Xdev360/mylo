'use client';

import '@/styles/follow-letter.css';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import Mylo from '@/components/mylo/Mylo';
import { X_HANDLE, openedLetter, useLetter } from '@/lib/account/letters';
import { useProfile } from '@/lib/account/profile';
import { calm, tap } from '@/lib/core/spring';
import { DEFAULT_LOOK, useLook } from '@/lib/mylo';

/* "Mylo has 0 followers". The count spins, stops on a giant zero, and Mylo
   drops into it, waits, and gets rained on. Follow, and when you come back the
   zero has rolled away and your own Mylo is standing next to him. Liking sends
   hearts up, sharing brings a small crowd. We cannot see who followed, so
   nothing here says that we can, and no reward hangs on any of it. */
type Step = 'follow' | 'like' | 'share';
const STEPS: { id: Step; title: string; sub: string; go: string; d: string }[] = [
  { id: 'follow', title: 'Follow us', sub: 'One tap and he has company', go: 'Follow Mylo on X', d: 'M15 20v-1.500a4.500 4.500 0 0 0-4.500-4.500h-3A4.500 4.500 0 0 0 3 18.500V20M9 10a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7ZM18.500 8v6M21.500 11h-6' },
  { id: 'like', title: 'Like and comment', sub: 'On our posts. Even one word helps', go: 'Like a post', d: 'M12 20.500S3.500 15.500 3.500 9.300A4.800 4.800 0 0 1 12 6.400a4.800 4.800 0 0 1 8.500 2.900c0 6.200-8.500 11.200-8.500 11.200Z' },
  { id: 'share', title: 'Share with your people', sub: 'That is how they find us', go: 'Share Mylo', d: 'M21 3 10.500 13.500M21 3l-6.500 18-4-7.500L3 9.500 21 3Z' }
];
const POST = 'I am locking in with my friends on Mylo. Come and join me: https://app.staymylo.com';
const where = (s: Step) => s === 'follow' ? `https://x.com/intent/follow?screen_name=${X_HANDLE}` : s === 'like' ? `https://x.com/${X_HANDLE}` : `https://x.com/intent/post?text=${encodeURIComponent(POST)}&via=${X_HANDLE}`;
const CROWD = ['lilac', 'mint', 'peach', 'sky', 'blush'] as const;
const Ico = ({ d, size = 22 }: { d: string; size?: number }) => <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>;

export default function FollowLetter() {
  const router = useRouter(), { profile } = useProfile(), [look] = useLook(), sent = useLetter('follow-x');
  const [act, setAct] = useState<'spin' | 'hope' | 'sad'>('spin'), [did, setDid] = useState<Step[]>([]), [poke, setPoke] = useState(0);
  const waiting = useRef<Step | null>(null), name = ((profile.name || '').trim().split(/\s+/)[0] || profile.username || '').slice(0, 16);
  useEffect(() => { if (sent && !sent.opened_at) openedLetter('follow-x'); }, [sent]);
  useEffect(() => {
    if (calm()) { const t = setTimeout(() => setAct('sad'), 0); return () => clearTimeout(t); }
    const a = setTimeout(() => { setAct('hope'); tap(18); }, 1250), b = setTimeout(() => setAct('sad'), 3500);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, []);

  // The good part plays when they are looking at Mylo again, not behind X.
  const land = useCallback(() => { const s = waiting.current; if (!s) return; waiting.current = null; tap(18); window.scrollTo({ top: 0, behavior: calm() ? 'auto' : 'smooth' }); setAct('sad'); setDid(d => d.includes(s) ? d : [...d, s]); }, []);
  useEffect(() => {
    const f = () => { if (document.visibilityState === 'visible') setTimeout(land, 350); };
    document.addEventListener('visibilitychange', f); window.addEventListener('focus', f);
    return () => { document.removeEventListener('visibilitychange', f); window.removeEventListener('focus', f); };
  }, [land]);
  const went = (s: Step) => { tap(12); waiting.current = s; setTimeout(() => { if (document.visibilityState === 'visible' && document.hasFocus()) land(); }, 1200); };

  const joined = did.length > 0, next = STEPS.find(s => !did.includes(s.id)), all = !next;
  const back = () => (window.history.length > 1 ? router.back() : router.push('/today'));
  const face = joined ? 'laugh' : act === 'sad' ? (poke % 2 ? 'wow' : 'sad') : act === 'hope' ? 'happy' : 'smile';
  const pokeHim = () => { tap(10); setPoke(p => p + 1); if (!joined && act === 'sad' && poke % 2 === 0) setTimeout(() => setPoke(p => p % 2 ? p + 1 : p), 1100); };
  const [h, p] = all ? [name ? `You are the best, ${name}` : 'You are the best', 'Mylo is going to talk about this for weeks.']
    : did.includes('follow') && did.at(-1) === 'like' ? ['He felt that one', 'Look at him. One like and he is jumping.']
    : did.includes('follow') ? ['He is not alone any more', `Your Mylo went to stand with him. Thank you${name ? `, ${name}` : ''}.`]
    : joined ? ['You made him smile', 'He is still on zero though. A follow would fix that.']
    : ['We have 0 followers on X', 'Not two. Not one. Zero. Mylo keeps checking his phone.'];

  return (
    <main className={`fx no-tabs is-${joined ? 'happy' : act}${did.includes('follow') ? ' has-you' : ''}`}>
      <button type="button" className="fx-x" aria-label="Close" onClick={back}><Ico d="M18 6 6 18M6 6l12 12" /></button>
      <div className="fx-stage">
        <span className="fx-sun" aria-hidden />
        {did.includes('share') && <div className="fx-crowd" aria-hidden>{CROWD.map((c, i) => <span key={c} style={{ ['--i' as string]: i }}><Mylo look={{ ...DEFAULT_LOOK, colour: c, face: i % 2 ? 'happy' : 'laugh' }} size={74} shadow={false} /></span>)}</div>}
        <div className="fx-zero" aria-hidden>
          <svg viewBox="0 0 260 320"><rect x="23" y="23" width="214" height="274" rx="107" fill="none" stroke="#111114" strokeWidth="46" /></svg>
          <span className="fx-reel"><i>{['8', '3', '9', '5', '7', '2', '6', '4', '1', '0'].map(n => <b key={n}>{n}</b>)}</i></span>
          <span className="fx-cloud"><i /><i /><i /><i /><i /><svg viewBox="0 0 96 52"><path d="M24 48a18 18 0 0 1-2-35.900A24 24 0 0 1 67 14a17 17 0 0 1 5 34Z" fill="#7B879E" /><path d="M24 48a18 18 0 0 1-16-10c14 5 60 5 78-3a17 17 0 0 1-14 13Z" fill="#66728A" /></svg></span>
        </div>
        <div className="fx-pair">
          {did.includes('follow') && <span className="fx-you wave-mylo" aria-hidden><Mylo look={look} size={128} /></span>}
          <button type="button" className="fx-him" onClick={pokeHim} aria-label="Tap Mylo"><span key={poke} className={poke ? 'is-poked' : ''}><Mylo look={{ ...DEFAULT_LOOK, face }} size={128} shadow={joined} /></span></button>
        </div>
        {joined && <div key={did.length} className="fx-bits" aria-hidden>{Array.from({ length: 16 }, (_, i) => <i key={i} className={did.at(-1) === 'like' ? 'is-heart' : ''} style={{ ['--x' as string]: `${((i * 61) % 100) - 50}`, ['--d' as string]: `${((i * 7) % 11) * .07}s`, ['--r' as string]: `${(i * 97) % 360}deg`, ['--h' as string]: `${-120 - (i * 83) % 190}px`, ['--c' as string]: ['#FF5A5F', '#3E7BFA', '#FFB02E', '#2FA36B'][i % 4] }}>{did.at(-1) === 'like' && <svg viewBox="0 0 24 24"><path d={STEPS[1].d} /></svg>}</i>)}</div>}
      </div>
      <section className="fx-card">
        <div key={h} className="fx-say" role="status"><h1>{h}</h1><p>{p}</p></div>
        <ul>{STEPS.map((s, i) => { const on = did.includes(s.id); return (
          <li key={s.id} style={{ ['--i' as string]: i }}><a className={on ? 'is-on' : ''} href={where(s.id)} target="_blank" rel="noopener noreferrer" onClick={() => went(s.id)}>
            <span className={`fx-ico is-${s.id}`}><Ico d={on ? 'm5 12.500 4.500 4.500L19 7.500' : s.d} /></span><span><b>{s.title}</b><small>{s.sub}</small></span><Ico d="M7 17 17 7M8 7h9v9" size={18} />
          </a></li>); })}</ul>
        {next ? <a className="fx-go" href={where(next.id)} target="_blank" rel="noopener noreferrer" onClick={() => went(next.id)}>{next.go}</a> : <button type="button" className="fx-go" onClick={() => router.push('/today')}>Back to Mylo</button>}
        <p className="fx-at">{X_HANDLE && `@${X_HANDLE} · `}0 followers when we sent this, 30 Dec</p>
      </section>
    </main>
  );
}
