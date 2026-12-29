'use client';
import '@/styles/rooms.css';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { BUBBLES, BubbleSample, myBubble, setMyBubble, type BubbleId } from './bubbles';
import { RIcon } from '@/components/rooms/ui';
import { canGoBack, goBack } from '@/components/shell/NavMotion';

/* Three to pick from in chat settings, with a way into all of them. */
export function BubbleRow() {
  const [on, setOn] = useState<BubbleId>('default');
  useEffect(() => { const sync = () => setOn(myBubble()); sync(); window.addEventListener('mylo:bubble', sync); return () => window.removeEventListener('mylo:bubble', sync); }, []);
  const three: BubbleId[] = on === 'default' || on === 'mylo' || on === 'frog' ? ['default', 'mylo', 'frog'] : ['default', on, 'mylo'];
  return (
    <div className="r-bubbles-row" role="radiogroup" aria-label="Your bubble">
      {three.map(id => (
        <button key={id} type="button" role="radio" aria-checked={on === id} className={`r-bubble-pick${on === id ? ' is-on' : ''}`} onClick={() => { setMyBubble(id); setOn(id); }}>
          <BubbleSample id={id} text="Hi" />
          <span className="r-bubble-pick-name">{BUBBLES.find(b => b.id === id)!.name}</span>
        </button>
      ))}
      <Link href="/bubbles" className="r-bubble-more" aria-label="All bubble styles"><RIcon name="chev" size={22} /></Link>
    </div>
  );
}

/* The full page: a live preview on top, every style below, then Save. */
export default function BubblePicker() {
  const router = useRouter();
  const [saved, setSaved] = useState<BubbleId>('default');
  const [pick, setPick] = useState<BubbleId>('default');
  useEffect(() => { const b = myBubble(); setSaved(b); setPick(b); }, []);
  const leave = () => (canGoBack() ? goBack(router) : router.replace('/chats'));
  return (
    <main className="screen on-desk r-bubbles-page">
      <header className="r-chats-top">
        <button type="button" className="r-btn-text" onClick={leave}>Cancel</button>
        <h1 className="t-title-s">Bubble style</h1>
        <button type="button" className="r-btn-text" disabled={pick === saved} onClick={() => { setMyBubble(pick); setSaved(pick); leave(); }}>Save</button>
      </header>
      <div className="r-bubbles-hero">
        <BubbleSample id={pick} text="Did you know you can change your bubble and every chat sees the new look?" />
      </div>
      <p className="t-body-s c-2 r-bubbles-note">Your bubble shows on every message you send, in every chat. Only messages sent after you save it change.</p>
      <div className="r-bubbles-grid" role="radiogroup" aria-label="Bubble styles">
        {BUBBLES.map(b => (
          <button key={b.id} type="button" role="radio" aria-checked={pick === b.id} className={`r-bubble-pick${pick === b.id ? ' is-on' : ''}`} onClick={() => setPick(b.id)}>
            <BubbleSample id={b.id} text="Hi" />
            <span className="r-bubble-pick-name">{b.name}</span>
          </button>
        ))}
      </div>
    </main>
  );
}
