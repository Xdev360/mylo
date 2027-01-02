'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Avatar, SIcon } from './ui';
import {
  ago, CROPS, FILTERS, firstName, isMe, KIND_LABEL, personHref, REACTIONS, reactionArt, toneOf, usePosts, useMe,
  type Post, type ReactionKey
} from '@/lib/social';

/* A post in the feed (VF1 to VF4) and at the top of its page (VF5): who, when
   and what kind, then the thought, the quote card or the photos, then heart,
   comments, repost and share. A tap on the heart is Love; holding it lifts the
   post and opens the reaction bar (VF11): slide to a Mylo and let go. */
const QUOTE_SIZE = { Small: 17, Medium: 20, Large: 22 } as const;

function QuoteCard({ post, big = false }: { post: Pick<Post, 'text' | 'saidBy' | 'tone' | 'size'>; big?: boolean }) {
  const t = toneOf(post.tone);
  const fs = big ? { Small: 20, Medium: 24, Large: 28 }[post.size ?? 'Large'] : QUOTE_SIZE[post.size ?? 'Large'];
  return (
    <div className={`sx-quote${big ? ' is-big' : ''}`} style={{ background: t.bg, color: t.ink }}>
      <SIcon name="quote" size={big ? 36 : 28} className="sx-quote-mark" />
      <p className="sx-quote-text" style={{ fontSize: fs, lineHeight: 1.25 }}>{post.text}</p>
      {post.saidBy && <p className="sx-quote-by" style={{ color: t.sub }}>{post.saidBy}</p>}
    </div>
  );
}

/* Photos, one at a time like an Instagram carousel: swipe left or right, the
   count in the corner fades after a moment, dots underneath, arrows on a
   computer. The frame takes the first photo's shape, between 4:5 and 1.91:1. */
export function Photos({ post }: { post: Pick<Post, 'photos' | 'crop' | 'filter' | 'sticker' | 'text'> }) {
  const [at, setAt] = useState(0);
  const [shape, setShape] = useState<number | null>(null);
  const [quiet, setQuiet] = useState(false);
  const track = useRef<HTMLDivElement>(null);
  const photos = post.photos ?? [];
  const n = photos.length;
  const ratio = CROPS[post.crop ?? 'Original'] ?? shape ?? 1;
  useEffect(() => { if (n < 2) return; const t = setTimeout(() => setQuiet(true), 2600); return () => { clearTimeout(t); setQuiet(false); }; }, [at, n]);
  const go = (i: number) => track.current?.scrollTo({ left: i * track.current.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  return (
    <div className="sx-carousel">
      <div className="sx-photos" style={{ aspectRatio: String(ratio) }} role={n > 1 ? 'group' : undefined} aria-roledescription={n > 1 ? 'carousel' : undefined} aria-label={n > 1 ? `${n} photos` : undefined}>
        <div ref={track} className="sx-photos-track" onScroll={e => { const el = e.currentTarget; const i = Math.round(el.scrollLeft / Math.max(1, el.clientWidth)); if (i !== at) setAt(i); }}>
          {photos.map((src, i) => (
            <img key={i} src={src} draggable={false} loading={i > 1 ? 'lazy' : undefined} alt={post.text ? `${post.text}, photo ${i + 1}` : `Photo ${i + 1}`} style={{ filter: FILTERS[post.filter ?? 'Normal'] }}
                 ref={el => { if (i === 0 && el?.complete && el.naturalWidth && shape === null) setShape(Math.min(1.91, Math.max(0.8, el.naturalWidth / el.naturalHeight))); }}
                 onLoad={i === 0 ? e => setShape(Math.min(1.91, Math.max(0.8, e.currentTarget.naturalWidth / e.currentTarget.naturalHeight))) : undefined} />
          ))}
        </div>
        {n > 1 && <span className={`sx-count${quiet ? ' is-quiet' : ''}`}>{at + 1}/{n}</span>}
        {n > 1 && at > 0 && <button type="button" className="sx-arrow is-prev" aria-label="Previous photo" onClick={e => { stop(e); e.preventDefault(); go(at - 1); }}><SIcon name="back" size={18} /></button>}
        {n > 1 && at < n - 1 && <button type="button" className="sx-arrow is-next" aria-label="Next photo" onClick={e => { stop(e); e.preventDefault(); go(at + 1); }}><SIcon name="back" size={18} /></button>}
        {post.sticker && <img className="sx-photo-sticker" src={reactionArt(post.sticker)} alt="" />}
      </div>
      {n > 1 && <div className="sx-dots" aria-hidden>{photos.map((_, i) => <i key={i} className={i === at ? 'is-on' : Math.abs(i - at) > 2 ? 'is-far' : ''} />)}</div>}
    </div>
  );
}

export default function PostCard({ post, detail = false, onReactions, onShare, onMenu }: {
  post: Post; detail?: boolean;
  onReactions: (p: Post) => void; onShare: (p: Post) => void; onMenu: (p: Post) => void;
}) {
  const router = useRouter();
  const me = useMe();
  const [, setPosts] = usePosts();
  const [picking, setPicking] = useState(false);
  const [hover, setHover] = useState<ReactionKey | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const held = useRef(false);
  // Counts reactions given here, so the heart pops for a tap and not on every load.
  const [bump, setBump] = useState(0);

  const mine = post.reactions[me.handle];
  const count = Object.keys(post.reactions).length;
  const reposted = post.reposts.includes(me.handle);

  const react = (k: ReactionKey | null) => { if (k) setBump(b => b + 1); setPosts(all => all.map(p => {
    if (p.id !== post.id) return p;
    const r = { ...p.reactions };
    if (k) r[me.handle] = k; else delete r[me.handle];
    return { ...p, reactions: r };
  })); };
  const repost = () => setPosts(all => all.map(p => p.id !== post.id ? p : {
    ...p, reposts: p.reposts.includes(me.handle) ? p.reposts.filter(h => h !== me.handle) : [...p.reposts, me.handle]
  }));

  useEffect(() => {
    if (!picking) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setPicking(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [picking]);

  const under = (x: number, y: number) => {
    const el = document.elementFromPoint(x, y)?.closest('[data-reaction]') as HTMLElement | null;
    return (el?.dataset.reaction as ReactionKey | undefined) ?? null;
  };
  const down = (e: React.PointerEvent) => {
    held.current = false;
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    timer.current = setTimeout(() => { held.current = true; setPicking(true); navigator.vibrate?.(8); }, 380);
  };
  const move = (e: React.PointerEvent) => { if (held.current) setHover(under(e.clientX, e.clientY)); };
  const up = (e: React.PointerEvent) => {
    if (timer.current) clearTimeout(timer.current);
    if (held.current) {
      const k = under(e.clientX, e.clientY);
      if (k) { react(k); setPicking(false); }
      setHover(null);
    }
  };
  const tapHeart = () => { if (held.current) { held.current = false; return; } react(mine ? null : 'love'); };

  const open = () => { if (!detail) router.push(`/feed/${post.id}`); };
  const meta = [ago(post.at), KIND_LABEL[post.kind], detail ? post.audience : null].filter(Boolean).join(' · ');
  const name = isMe(post.by, me) ? me.name : post.by.name;

  return (
    <div className={`sx-post-wrap${picking ? ' is-picking' : ''}`}>
      {picking && <button type="button" className="sx-dim" aria-label="Close reactions" onClick={() => setPicking(false)} />}
      <article className="sx-post" aria-label={`${name}, ${KIND_LABEL[post.kind]}`}>
        <header className="sx-post-head">
          <Link href={personHref(post.by, me)} className="sx-post-by" aria-label={`${name}'s profile and posts`}>
            <Avatar name={name} me={isMe(post.by, me)} handle={post.by.handle} />
            <span className="sx-post-who">
              <span className="t-body sx-name">{name}</span>
              <span className="t-caption c-2">{meta}</span>
            </span>
          </Link>
          <button type="button" className="sx-more" aria-label="Post options" onClick={() => onMenu(post)}><SIcon name="more" size={24} /></button>
        </header>

        <div className={`sx-post-body${detail ? '' : ' is-link'}`} onClick={open} role={detail ? undefined : 'link'}
             tabIndex={detail ? undefined : 0} onKeyDown={e => { if (e.key === 'Enter') open(); }}>
          {post.kind === 'thought' && (post.pattern
            ? <div className={`sx-pattern is-${post.pattern} sx-thought-card`}><img className="sx-pattern-art" src={`/figma/apps/vibe-${post.pattern}.svg`} alt="" /><p className="sx-thought">{post.text}</p></div>
            : <p className="sx-thought">{post.text}</p>)}
          {post.kind === 'thought' && post.sticker && <img className="sx-thought-sticker" src={reactionArt(post.sticker)} alt="" />}
          {post.kind === 'quote' && <QuoteCard post={post} />}
          {post.kind === 'photo' && <>
            <Photos post={post} />
            {post.text && <p className="t-body sx-caption">{post.text}</p>}
            {post.play && <Link href={`/play?game=${post.play}`} className="sx-playme" onClick={e => e.stopPropagation()}>Play this game</Link>}
          </>}
        </div>

        <footer className="sx-actions">
          <span className="sx-act">
            <button type="button" className={`sx-act-btn sx-heart${mine ? ' is-on' : ''}${bump ? ' is-bumped' : ''}`}
                    aria-label={mine ? `Remove your reaction` : 'Love. Hold for more reactions'} aria-pressed={!!mine}
                    onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { if (timer.current) clearTimeout(timer.current); }}
                    onClick={tapHeart} onContextMenu={e => { e.preventDefault(); setPicking(true); }}>
              <SIcon key={bump} name="heart" />
            </button>
            <button type="button" className="sx-act-n" onClick={() => onReactions(post)} aria-label={`${count} reactions, see who`}>{count}</button>
          </span>
          <Link href={`/feed/${post.id}#comment`} className="sx-act" aria-label={`${post.comments.length} comments`}>
            <span className="sx-act-btn"><SIcon name="chat" /></span><span className="sx-act-n">{post.comments.length}</span>
          </Link>
          <button type="button" className={`sx-act${reposted ? ' is-reposted' : ''}`} onClick={repost} aria-pressed={reposted} aria-label={`Repost, ${post.reposts.length}`}>
            <span className="sx-act-btn"><SIcon name="repeat" /></span><span className="sx-act-n">{post.reposts.length}</span>
          </button>
          <span className="spacer" />
          <button type="button" className="sx-act-btn" aria-label="Share" onClick={() => onShare(post)}><SIcon name="share" /></button>
        </footer>
      </article>

      {picking && (
        <div className="sx-react-pop">
          <div className="sx-react-bar" role="menu" aria-label={`React to ${firstName(name)}’s post`}>
            {REACTIONS.map(r => (
              <button key={r.key} type="button" role="menuitem" data-reaction={r.key} aria-label={r.label}
                      className={`sx-react${hover === r.key ? ' is-hover' : ''}${mine === r.key ? ' is-mine' : ''}`}
                      onClick={() => { react(r.key); setPicking(false); }}>
                <img src={r.art} alt="" draggable={false} />
              </button>
            ))}
          </div>
          <p className="sx-react-hint">Hold and slide to pick. Let go to react.</p>
        </div>
      )}
    </div>
  );
}
