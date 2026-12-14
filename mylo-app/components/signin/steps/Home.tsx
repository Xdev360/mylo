'use client';

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import Icon from '@/components/Icon';
import { captureInstall, detectPlatform, isStandalone, useInstallPrompt, type Platform } from '@/lib/system';
import { useFoot, type StepProps } from '../OnboardingFlow';

/* Put Mylo on your home screen, just before nudges: on iPhone, notifications
   only work once Mylo is on the home screen, and everywhere it then opens
   full screen like any app. Already opened from the home screen? This step
   passes straight on. Android and desktop Chrome get the browser's own
   install prompt behind the button; iPhone gets the three Safari taps, with
   the Share button pointed out. */

const noop = () => () => {};
const STEPS: Record<'ios' | 'android', { icon: string; title: string; sub: string }[]> = {
  ios: [
    { icon: 'system/share', title: 'Tap Share', sub: 'The square with the arrow, in Safari’s bar' },
    { icon: 'system/plus', title: 'Add to Home Screen', sub: 'Scroll the list a little to find it' },
    { icon: 'system/check', title: 'Tap Add', sub: 'Then open Mylo from your home screen' }
  ],
  android: [
    { icon: 'system/more', title: 'Tap the menu', sub: 'The three dots, top right' },
    { icon: 'system/download', title: 'Install app', sub: 'Or Add to Home screen' },
    { icon: 'system/check', title: 'Tap Install', sub: 'Mylo joins your other apps' }
  ]
};

/* A phone whose home screen gets Mylo: the icon drops into its spot, blinks,
   and does it again a few seconds later. */
function HomeArt({ ios }: { ios: boolean }) {
  return (
    <div className="si-home-art" aria-hidden>
      <span className="si-disc si-home-disc" />
      <div className="si-home-phone">
        <span className="si-home-notch" />
        <div className="si-home-grid">
          {Array.from({ length: 11 }, (_, i) => <span key={i} className="si-home-app" style={{ '--d': `${i * 40}ms` } as React.CSSProperties} />)}
          <span className="si-home-slot">
            <img className="si-home-icon" src="/brand/mylo-logo-192.webp?v=20261214" alt="" width={44} height={44} />
          </span>
        </div>
        {ios && <span className="si-home-bar"><span className="si-home-share"><Icon name="system/share" size={14} /></span></span>}
      </div>
    </div>
  );
}

export function Home({ next }: StepProps) {
  const platform = useSyncExternalStore(noop, detectPlatform, () => 'other' as Platform);
  const standalone = useSyncExternalStore(noop, isStandalone, () => false);
  const { canPrompt, installed, prompt } = useInstallPrompt();
  const [busy, setBusy] = useState(false);
  useEffect(() => { captureInstall(); }, []);
  // Opened from the home screen already: nothing to do here.
  const moved = useRef(false);
  useEffect(() => { if ((standalone || installed) && !moved.current) { moved.current = true; next(); } }, [standalone, installed, next]);

  const ios = platform === 'ios';
  const which = ios ? 'ios' : 'android';
  const install = async () => {
    if (busy) return;
    setBusy(true);
    try { const r = await prompt(); if (r === 'accepted') next(); } finally { setBusy(false); }
  };
  useFoot(canPrompt
    ? { label: 'Install Mylo', busy, onClick: install, note: 'Later', onNote: () => next() }
    : { label: ios ? 'I’ve added it' : 'Done', onClick: () => next(), note: 'Later', onNote: () => next() });

  return (
    <>
      <h1 className="si-title si-title-top">Put Mylo on your home screen</h1>
      <p className="t-body c-2 si-sub">{ios ? 'It opens full screen like any app, and it’s how Mylo can nudge you on iPhone.' : 'It opens full screen like any app, one tap away.'}</p>
      <HomeArt ios={ios} />
      {!canPrompt && (
        <ol className="si-home-steps">
          {STEPS[which].map((s, i) => (
            <li key={s.title} className={`si-home-step${i === 0 ? ' is-first' : ''}`}>
              <span className="si-home-step-icon"><Icon name={s.icon} size={20} /></span>
              <span className="si-home-step-text"><span className="si-home-step-title">{i + 1}. {s.title}</span><span className="si-home-step-sub">{s.sub}</span></span>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
