'use client';
import '@/styles/world.css';

import { useState } from 'react';
import { LookEditor } from '@/components/world/Customise';
import { useLook, type Look } from '@/lib/world';
import { useFoot, type StepProps } from '../OnboardingFlow';

/* Make your Mylo, right after the username: colour, face, outfit, extras.
   Friends see this look in rooms and on the profile. */
export function LookStep({ ob, next }: StepProps) {
  const [saved, setSaved] = useLook();
  const [draft, setDraft] = useState<Look>(() => ({ ...saved, name: saved.name && saved.name !== 'Mylo' ? saved.name : ob.myloName || saved.name }));
  useFoot({ label: 'Continue', onClick: () => { setSaved({ ...draft, name: draft.name.trim() || 'Mylo' }); next(); } });
  return (
    <>
      <h1 className="si-title si-title-top">Make your Mylo</h1>
      <p className="t-body c-2 si-sub">Pick how {draft.name || 'Mylo'} looks. You can change it any time.</p>
      <LookEditor draft={draft} setDraft={setDraft} />
    </>
  );
}
