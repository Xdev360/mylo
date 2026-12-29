'use client';

import '@/styles/system.css';
import { useEffect, useRef } from 'react';
import { useInstallGuide } from '@/components/settings/InstallGuide';
import { useFoot, type StepProps } from '../OnboardingFlow';

/* Put Mylo on your home screen, just before nudges: on iPhone, notifications
   only work once Mylo is there. Shows the taps in this person's own browser
   (see InstallGuide); already opened from the home screen, it passes on. */
export function Home({ next }: StepProps) {
  const g = useInstallGuide();
  const moved = useRef(false);
  useEffect(() => { if (g.done && !moved.current) { moved.current = true; next(); } }, [g.done, next]);
  useFoot(g.oneTap ? { label: 'Install Mylo', busy: g.busy, onClick: () => void g.install(), note: 'Not now', onNote: () => next() }
    : g.inapp ? { label: g.copied ? 'Copied' : 'Copy the link', onClick: () => void g.copy(), note: 'Carry on here', onNote: () => next() }
    : { label: g.which === 'other' ? 'Continue' : 'I\u2019ve added it', onClick: () => next(), note: g.which === 'other' ? undefined : 'Not now', onNote: () => next() });
  return (
    <>
      <h1 className="si-title si-title-top">{g.title}</h1>
      <p className="t-body c-2 si-sub">{g.line}</p>
      {g.view}
    </>
  );
}
