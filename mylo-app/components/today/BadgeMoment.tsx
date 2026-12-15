'use client';

import { useEffect, useState } from 'react';
import Sheet from '../Sheet';
import Face from './Face';
import { confetti } from './Confetti';
import { Seal, roleColour } from '../profile/bits';
import { useSession } from '@/lib/session';
import { useLook } from '@/lib/world';

/* Once per badge: "You're a Mylo tester" (green) or a founder (orange), with
   confetti. Seen once on this device, then it never comes back. */
const SEEN = 'mylo.badge.seen.v1';

export default function BadgeMoment() {
  const { profile, name } = useSession();
  const [look] = useLook();
  const role = profile?.badge === 'founder' || profile?.badge === 'tester' ? (profile.badge as 'founder' | 'tester') : null;
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!role) return;
    let seen: string | null = null;
    try { seen = localStorage.getItem(SEEN); } catch { /* private mode */ }
    if (seen === role) return;
    const t = setTimeout(() => { setOpen(true); setTimeout(() => confetti(), 350); }, 900);
    return () => clearTimeout(t);
  }, [role]);
  if (!role) return null;
  const close = () => { setOpen(false); try { localStorage.setItem(SEEN, role); } catch { /* fine */ } };
  const first = (name || 'friend').split(' ')[0];
  return (
    <Sheet open={open} onClose={close} title={role === 'founder' ? 'Founder badge' : 'Tester badge'}>
      <div className="bm">
        <span className="bm-face">
          <Face name={first} photo={typeof profile?.avatar_url === 'string' ? profile.avatar_url : null} look={look as unknown as Record<string, unknown>} size={96} />
          <span className="bm-seal"><Seal size={36} colour={roleColour(role)} label={role === 'founder' ? 'Founder of Mylo' : 'Mylo tester'} /></span>
        </span>
        <h2 className="bm-title">{role === 'founder' ? `You built this, ${first}` : `Congrats ${first}, you're a Mylo tester`}</h2>
        <p className="t-body-s c-2 bm-text">
          {role === 'founder'
            ? 'The orange seal is yours. Only founders wear it.'
            : 'The green seal now sits next to your name everywhere in Mylo. You get first go at everything, and every bug you find makes Mylo better for everyone.'}
        </p>
        {role === 'tester' && <p className="t-caption c-3 bm-text">Found something? Tell Mylo in the Testers room with #bug. Got an idea? Use #feature.</p>}
        <button type="button" className="btn-primary" onClick={close}>Wear it</button>
      </div>
    </Sheet>
  );
}
