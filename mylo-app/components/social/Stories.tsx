'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Avatar, SIcon } from './ui';
import { ago, firstName, toneOf } from '@/lib/social';
import { deleteStory, markSeen, useStories, type Story, type StoryGroup } from '@/lib/stories';

/* The stories rail (Chats and Vibe): your story first, a plus to add one,
   then everyone with a story up, a ring on the ones you have not seen. Tap
   one to watch. */
export function StoryRail({ className = '' }: { className?: string }) {
  const { groups, ready } = useStories();
  const [open, setOpen] = useState<number | null>(null);
  const mine = groups.find(g => g.mine);
  const others = groups.filter(g => !g.mine);
  const list = mine ? [mine, ...others] : others;
  return (
    <>
      <nav className={`st-rail ${className}`} aria-label="Stories">
        {mine ? (
          <span className="st-item">
            <button type="button" className={`st-ring${mine.unseen ? '' : ' is-seen'}`} onClick={() => setOpen(0)} aria-label="Watch your story">
              <Avatar name={mine.person.name} size={56} me solid />
            </button>
            <Link href="/stories/new" className="st-plus" aria-label="Add to your story"><SIcon name="plus" size={14} /></Link>
            <span className="st-name">Your story</span>
          </span>
        ) : (
          <Link href="/stories/new" className="st-item" aria-label="Add to your story">
            <span className="st-ring is-none"><Avatar name="You" size={56} me solid /></span>
            <span className="st-plus" aria-hidden><SIcon name="plus" size={14} /></span>
            <span className="st-name">Your story</span>
          </Link>
        )}
        {ready && others.map(g => (
          <button key={g.author} type="button" className="st-item" onClick={() => setOpen(list.indexOf(g))}>
            <span className={`st-ring${g.unseen ? '' : ' is-seen'}`}><Avatar name={g.person.name} handle={g.person.handle} size={56} /></span>
            <span className="st-name">{firstName(g.person.name)}</span>
          </button>
        ))}
      </nav>
      {open !== null && list[open] && <StoryViewer groups={list} start={open} onClose={() => setOpen(null)} />}
    </>
  );
}

const STEP = 5000;

export function StoryViewer({ groups, start, onClose }: { groups: StoryGroup[]; start: number; onClose: () => void }) {
  const [gi, setGi] = useState(start);
  const g = groups[gi];
  const firstUnseen = Math.max(0, g?.stories.findIndex(s => !s.seen) ?? 0);
  const [si, setSi] = useState(firstUnseen);
  const [paused, setPaused] = useState(false);
  const [liked, setLiked] = useState<Record<string, boolean>>({});
  const [t, setT] = useState(0);
  const [who, setWho] = useState(false);
  const startY = useRef<number | null>(null);
  const raf = useRef(0);
  const s: Story | undefined = g?.stories[si];
  const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const next = useCallback(() => {
    if (!g) return onClose();
    if (si < g.stories.length - 1) { setSi(si + 1); setT(0); return; }
    if (gi < groups.length - 1) { const ng = groups[gi + 1]; setGi(gi + 1); setSi(Math.max(0, ng.stories.findIndex(x => !x.seen))); setT(0); return; }
    onClose();
  }, [g, gi, si, groups, onClose]);
  const prev = () => {
    if (si > 0) { setSi(si - 1); setT(0); return; }
    if (gi > 0) { setGi(gi - 1); setSi(0); setT(0); }
  };

  useEffect(() => { if (s && !g.mine && !s.seen) void markSeen(s.id); }, [s, g]);

  useEffect(() => {
    if (paused || reduced) return;
    let last = performance.now();
    const tick = (now: number) => {
      setT(v => {
        const nv = v + (now - last); last = now;
        return nv;
      });
      raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [paused, reduced, gi, si]);
  useEffect(() => { if (t >= STEP) next(); }, [t, next]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); if (e.key === 'ArrowRight') next(); if (e.key === 'ArrowLeft') prev(); };
    window.addEventListener('keydown', key);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', key); document.body.style.overflow = ''; };
  });

  if (!g || !s) return null;
  const isLiked = liked[s.id] ?? s.liked;
  const tone = toneOf(s.data.tone ?? s.data.post?.tone);

  return (
    <div className="st-view" role="dialog" aria-modal="true" aria-label={`${g.person.name}'s story`}
         onPointerDown={e => { startY.current = e.clientY; }}
         onPointerUp={e => {
           // Swipe up on your own story: who saw it and who liked it.
           if (g.mine && startY.current !== null && startY.current - e.clientY > 60) { setWho(true); setPaused(true); }
           startY.current = null;
         }}>
      <div className="st-bars">
        {g.stories.map((x, i) => (
          <span key={x.id} className="st-bar"><span style={{ transform: `scaleX(${i < si ? 1 : i > si ? 0 : reduced ? 1 : Math.min(1, t / STEP)})` }} /></span>
        ))}
      </div>
      <header className="st-head">
        <Avatar name={g.person.name} size={36} me={g.mine} solid={g.mine} />
        <span className="st-head-text">
          <span className="st-head-name">{g.mine ? 'Your story' : g.person.name}</span>
          <span className="st-head-time">{ago(s.at)}</span>
        </span>
        <button type="button" className="round-btn" aria-label="Close" onClick={onClose}><SIcon name="close" size={20} /></button>
      </header>

      <div className="st-stage" style={{ background: s.kind === 'photo' ? 'var(--surface-2)' : tone.bg, color: tone.ink }}
           onPointerDown={() => setPaused(true)} onPointerUp={() => setPaused(false)} onPointerLeave={() => setPaused(false)}>
        {s.kind === 'photo' && s.data.photo && <img className="st-photo" src={s.data.photo} alt={s.data.text || 'Story photo'} />}
        {s.kind === 'photo' && s.data.text && <p className="st-caption">{s.data.text}</p>}
        {s.kind === 'text' && <p className="st-text">{s.data.text}</p>}
        {s.kind === 'post' && s.data.post && (
          <Link href={`/feed/${s.data.post.id}`} className="st-post" style={{ background: 'var(--surface)', color: 'var(--ink)' }}>
            {s.data.post.photo && <img src={s.data.post.photo} alt="" className="st-post-photo" />}
            {s.data.post.text && <p className="st-post-text">{s.data.post.kind === 'quote' ? `“${s.data.post.text}”` : s.data.post.text}</p>}
            {s.data.post.saidBy && <p className="st-post-by">{s.data.post.saidBy}</p>}
            <span className="st-post-from">Post by {s.data.post.by}</span>
          </Link>
        )}
        <button type="button" className="st-tap is-prev" aria-label="Previous" onClick={prev} />
        <button type="button" className="st-tap is-next" aria-label="Next" onClick={next} />
      </div>

      <footer className="st-foot">
        {g.mine ? (
          <>
            <button type="button" className="st-stat st-swipe" onClick={() => { setWho(true); setPaused(true); }} aria-label="See who viewed and liked">
              <span className="st-swipe-chev" aria-hidden />
              <SIcon name="eye" size={18} />{s.views ?? 0} seen<SIcon name="heart" size={18} />{s.likes ?? 0}
            </button>
            <button type="button" className="st-del" onClick={async () => { await deleteStory(s.id); onClose(); }}>Delete</button>
          </>
        ) : (
          <button type="button" className={`st-like${isLiked ? ' is-on' : ''}`} aria-pressed={isLiked} aria-label={isLiked ? 'Unlike' : 'Like'}
                  onClick={() => { const v = !isLiked; setLiked(l => ({ ...l, [s.id]: v })); void markSeen(s.id, v); }}>
            <SIcon name={isLiked ? 'heart-on' : 'heart'} size={24} />
          </button>
        )}
      </footer>
      {who && g.mine && (
        <div className="st-who" role="dialog" aria-label="Viewers">
          <button type="button" className="st-who-veil" aria-label="Close" onClick={() => { setWho(false); setPaused(false); }} />
          <section className="st-who-sheet">
            <span className="st-who-grab" />
            <p className="st-who-title">{s.views ?? 0} viewers · {s.likes ?? 0} likes</p>
            {!(s.viewers ?? []).length && <p className="st-who-empty">Nobody has seen this one yet.</p>}
            <ul className="st-who-list">
              {(s.viewers ?? []).map(v => (
                <li key={v.person.handle}>
                  <Avatar name={v.person.name} size={40} handle={v.person.handle} />
                  <span className="st-who-name">@{v.person.handle}</span>
                  {v.liked && <span className="st-who-heart"><SIcon name="heart-on" size={20} /></span>}
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </div>
  );
}
