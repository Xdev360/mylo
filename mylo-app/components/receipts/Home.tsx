'use client';

import '@/styles/receipts.css';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import ScreenHeader from '@/components/ui/ScreenHeader';
import Mylo from '@/components/mylo/Mylo';
import { fromIso } from '@/lib/core/dates';
import { MONTHS, longOpen, num, receiptOf, shelf, useReceiptData, type Kind, type Receipt } from '@/lib/goals/receipts';
import { useLook } from '@/lib/mylo';
import { tap } from '@/lib/core/spring';

/* Every receipt you have, newest first (Figma "App · 2 Receipts"). */
const TABS: [Kind, string][] = [['day', 'Days'], ['week', 'Weeks'], ['month', 'Months'], ['quarter', 'Quarters'], ['year', 'Years']];
const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function face(kind: Kind, key: string): [string, string] {
  if (kind === 'day') { const d = fromIso(key); return [DAY[d.getDay()], String(d.getDate())]; }
  if (kind === 'week') { const d = fromIso(key); return ['Week of', `${d.getDate()} ${MONTHS[d.getMonth()].slice(0, 3)}`]; }
  if (kind === 'month') return [key.slice(0, 4), MONTHS[+key.slice(5) - 1].slice(0, 3)];
  return kind === 'quarter' ? [key.slice(0, 4), key.slice(5)] : ['All of', key];
}

export default function ReceiptsHome() {
  const data = useReceiptData();
  const [kind, setKind] = useState<Kind>('day');
  const [look] = useLook();
  const [shown, setShown] = useState(30);
  const year = new Date().getFullYear();
  const story = longOpen(year) ? year : year - 1;
  const groups = useMemo(() => {
    if (!data) return [];
    const out = new Map<string, Receipt[]>();
    for (const key of shelf(data, kind).slice(0, shown)) {
      const r = receiptOf(data, kind, key); if (!r) continue;
      const g = kind === 'day' ? `${MONTHS[+key.slice(5, 7) - 1]}${key.startsWith(String(year)) ? '' : ` ${key.slice(0, 4)}`}` : kind === 'week' || kind === 'month' ? key.slice(0, 4) : '';
      out.set(g, [...(out.get(g) ?? []), r]);
    }
    return [...out];
  }, [data, kind, shown, year]);
  if (!data) return <main className="screen on-desk" aria-busy="true" />;
  const any = data.ticks.length > 0 || Object.keys(data.journal).length > 0;
  const hasYear = data.ticks.some(t => t.day.startsWith(String(story)));
  const more = shelf(data, kind).length > shown;
  let n = 0;
  return (
    <main className="screen on-desk rc">
      <ScreenHeader title="Receipts" fallback="/apps" />
      {!any ? (
        <div className="rc-empty"><Mylo look={{ ...look, face: 'wow' }} size={132} /><h2>Nothing printed yet</h2><p>Tick one thing today and your first receipt prints here.</p><Link href="/today" className="btn-primary">Go to Today</Link></div>
      ) : <>
        <div className="rc-tabs" role="tablist" aria-label="Which receipts">
          <i style={{ transform: `translateX(${TABS.findIndex(t => t[0] === kind) * 100}%)` }} />
          {TABS.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={kind === k} onClick={() => { tap(); setKind(k); setShown(30); }}>{l}</button>)}
        </div>
        {hasYear && (
          <Link href={`/receipts/story?year=${story}`} className="rc-long">
            <span><small>{story === year ? 'Your year so far' : `From ${story}`}</small><b>The long receipt</b><em>Your whole {story}, ready to share.</em><span className="rc-long-btn">Open it</span></span>
            <Mylo look={{ ...look, face: look.style ? look.face : 'laugh', eyes: null, mouth: null, outfit: 'party' }} size={104} shadow={false} />
          </Link>
        )}
        {groups.map(([g, list]) => (
          <section key={`${kind}${g}`} className="rc-group">
            {g && <h2>{g}</h2>}
            <div className="rc-grid">
              {list.map(r => { const [a, b] = face(r.kind, r.key); return (
                <Link key={r.key} href={`/receipts/${r.kind}/${r.key}`} className={`rc-mini${b.length > 3 ? ' is-long' : ''}`} style={{ ['--i' as string]: Math.min(n++, 14) }} aria-label={`${r.title}, ${r.sub}, ${r.total} XP`}>
                  <span className="rc-mini-in"><small>{a}</small><b>{b}</b><i /><i /><i /><em className={r.stamp ? 'is-done' : ''}>{num(r.total)} XP</em></span>
                </Link>); })}
            </div>
          </section>
        ))}
        {more && <button type="button" className="rc-more" onClick={() => setShown(x => x + 30)}>Show older</button>}
      </>}
    </main>
  );
}
