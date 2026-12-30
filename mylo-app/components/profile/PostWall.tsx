'use client';

import '@/styles/post-wall.css';
import Link from 'next/link';
import { SIcon } from '@/components/social/ui';
import { FILTERS, isMe as isMine, toneOf, useBlocked, useHidden, useMe, usePosts } from '@/lib/social';
import { useSettled } from '@/lib/core/settled';

/* Profile · Posts: what someone has shared on Vibe, newest first, three
   across. Tap one to open it. Only posts you may already see in Vibe are
   here: the server never sends the others. */
export default function PostWall({ handle, name, isMe, closed }: { handle: string; name: string; isMe: boolean; closed: boolean }) {
  const [posts] = usePosts(), [hidden] = useHidden(), [blocked] = useBlocked(), me = useMe(), settled = useSettled();
  const list = posts.filter(p => (isMe ? isMine(p.by, me) : p.by.handle === handle) && !hidden.includes(p.id) && !blocked.includes(p.by.handle)).sort((a, b) => b.at - a.at);
  if (!list.length && !settled && me.handle !== 'you') return <div className="pw is-loading" aria-busy="true">{[0, 1, 2].map(i => <span key={i} className="pw-tile" />)}</div>;
  if (!list.length) return <div className="pf-empty-card"><p className="t-body-s c-2">{isMe ? 'What you post on Vibe shows here.' : closed ? `${name} shares posts with friends. Add them to see what they post.` : `${name} has not posted on Vibe yet.`}</p></div>;
  return (
    <div className="pw">
      {list.map((p, i) => {
        const photo = p.kind === 'photo' ? p.photos?.[0] : null, tone = p.kind === 'quote' ? toneOf(p.tone) : null;
        return (
          <Link key={p.id} href={`/feed/${p.id}`} className={`pw-tile${photo ? ' is-photo' : ''}`} style={{ '--i': Math.min(i, 8), ...(tone ? { background: tone.bg, color: tone.ink } : {}) } as React.CSSProperties} aria-label={p.text ? `Post: ${p.text.slice(0, 80)}` : 'Photo post'}>
            {photo ? <img src={photo} alt="" loading="lazy" style={{ filter: FILTERS[p.filter ?? 'Normal'] }} /> : <span className="pw-text">{p.text}</span>}
            {(p.photos?.length ?? 0) > 1 && <i className="pw-many" aria-hidden><SIcon name="photo" size={14} /></i>}
          </Link>
        );
      })}
    </div>
  );
}
