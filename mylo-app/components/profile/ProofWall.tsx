'use client';

import { useState } from 'react';
import '@/styles/proof.css';
import Icon from '@/components/ui/Icon';
import Sheet from '@/components/ui/Sheet';
import { useProofs, type Proof } from '@/lib/goals/proof';
import { fromIso } from '@/lib/core/dates';

const when = (day: string) => fromIso(day).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

/* Profile · Goals: the photos someone took as they ticked things off, each
   with a small card of the task it proves. Tap one to see it big. */
export default function ProofWall({ userId, name, isMe }: { userId: string | null | undefined; name: string; isMe: boolean }) {
  const list = useProofs(userId);
  const [open, setOpen] = useState<Proof | null>(null);
  if (!list) return <div className="pr-wall is-loading" aria-busy="true">{[0, 1, 2, 3].map(i => <span key={i} className="pr-tile is-ghost" />)}</div>;
  if (!list.length) return (
    <div className="pf-empty-card"><p className="t-body-s c-2">{isMe ? 'Tick a task and snap your proof. The photos show here.' : `When ${name} ticks a task, their proof shows here.`}</p></div>
  );
  return (
    <>
      <div className="pr-wall">
        {list.map((p, i) => (
          <button key={p.id} type="button" className="pr-tile" style={{ '--i': i } as React.CSSProperties} onClick={() => setOpen(p)} aria-label={`${p.title}, ${when(p.day)}`}>
            <img src={p.photo_url} alt="" loading="lazy" />
            <span className="pr-card">
              <span className="pr-card-check"><Icon name="check" size={12} /></span>
              <span className="pr-card-text"><span className="pr-card-title">{p.title}</span><span className="pr-card-day">{when(p.day)}</span></span>
            </span>
          </button>
        ))}
      </div>
      <Sheet open={!!open} onClose={() => setOpen(null)} title={open?.title ?? ''} sub={open ? `Done ${when(open.day)}` : undefined} labelId="proof-view">
        {open && (
          <div className="pr-view">
            <img src={open.photo_url} alt={`Proof for ${open.title}`} />
            <span className="pr-card is-big">
              <span className="pr-card-check"><Icon name="check" size={14} /></span>
              <span className="pr-card-text"><span className="pr-card-title">{open.title}</span><span className="pr-card-day">{open.tag ? `${open.tag} · ` : ''}{when(open.day)}</span></span>
            </span>
          </div>
        )}
      </Sheet>
    </>
  );
}
