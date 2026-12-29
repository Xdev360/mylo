'use client';

import { useEffect, useState } from 'react';

/* Tapping a reaction in a Mylo email (welcome, launch) opens the app with
   ?react=...&from=email: the reaction pops up and Mylo says thanks. */
const SAY: Record<string, string> = { heart: 'Mylo felt the love', party: 'Mylo is celebrating with you', fire: 'Mylo is fired up too', clap: 'Mylo takes a bow' };

export default function EmailReact() {
  const [r, setR] = useState<string | null>(null);
  const [back, setBack] = useState(false);
  /* Signing up again with an email that already has an account lands here
     with ?account=existing: say so, nothing on the account was changed. */
  useEffect(() => {
    const u = new URL(location.href);
    if (u.searchParams.get('account') !== 'existing') return;
    u.searchParams.delete('account');
    history.replaceState(history.state, '', u.pathname + (u.search ? u.search : '') + u.hash);
    const a = setTimeout(() => setBack(true), 400);
    const b = setTimeout(() => setBack(false), 6500);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, []);
  useEffect(() => {
    const u = new URL(location.href);
    const k = u.searchParams.get('react');
    if (u.searchParams.get('from') !== 'email' || !k || !SAY[k]) return;
    u.searchParams.delete('react'); u.searchParams.delete('from');
    history.replaceState(history.state, '', u.pathname + (u.search ? u.search : '') + u.hash);
    const a = setTimeout(() => setR(k), 500);
    const b = setTimeout(() => setR(null), 4200);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, []);
  if (back) return (
    <div className="email-react is-long" role="status">
      <img src="/email/mylo-wave.gif" alt="" width={44} height={52} />
      <span>You already have a Mylo account with this email, so we signed you in. Nothing on it was changed.</span>
    </div>
  );
  if (!r) return null;
  return (
    <div className="email-react" role="status">
      <img src={`/figma/rooms/rx-${r}.png`} alt="" width={44} height={44} />
      <span>{SAY[r]}. Thanks for saying hi.</span>
    </div>
  );
}
