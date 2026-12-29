'use client';

import { useUnlocks } from '@/lib/apps/unlocks';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useMemo, useState } from 'react';
import { Avatar } from '@/components/rooms/ui';
import { useSession } from '@/lib/account/session';
import { useRooms } from '@/lib/rooms';
import { insideNow, useMyVisits, useNow } from '@/lib/social/house-visits';
import '@/styles/rooms.css';

/* While a movie night (or any house visit) is on and you are not in it: a
   pill that says who is inside and takes you in. It also catches a fresh
   invite, so a movie night never happens without you knowing. */
export default function VisitPill() {
  const { user } = useSession();
  const uid = user?.id ?? null;
  const path = usePathname();
  const visits = useMyVisits(uid);
  const now = useNow(), { has } = useUnlocks();
  const { rooms, privates } = useRooms();
  const [shut, setShut] = useState<string[]>([]);
  const names = useMemo(() => {
    const m = new Map<string, string>();
    for (const r of [...privates, ...rooms]) for (const p of r.members) m.set(p.id, p.name.split(' ')[0]);
    return m;
  }, [rooms, privates]);
  if (!uid || !now || !has('visits') || path.startsWith('/visits') || path.startsWith('/games')) return null;
  const v = visits.find(x => !shut.includes(x.id) && (insideNow(x, now).some(id => id !== uid) || (x.host !== uid && x.status === 'invited' && now - Date.parse(x.created_at) < 15 * 60_000)));
  if (!v) return null;
  const inside = insideNow(v, now).filter(id => id !== uid);
  const name = (id: string) => names.get(id) ?? 'A friend';
  const face = inside[0] ?? v.host;
  return (
    <div className="vp" role="status" key={v.id}>
      <Avatar name={name(face)} size={34} id={face} />
      <span className="vp-t">{v.activity}<small>{inside.length ? `${inside.map(name).join(', ')} ${inside.length > 1 ? 'are' : 'is'} inside` : `${name(v.host)} invited you`}</small></span>
      <Link href={`/visits/live/${v.id}`} className="vp-go">Go in</Link>
      <button type="button" className="vp-x" aria-label="Hide" onClick={() => setShut(s => [...s, v.id])}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg></button>
    </div>
  );
}
