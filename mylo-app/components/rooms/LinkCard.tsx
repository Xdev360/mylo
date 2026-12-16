'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { profileLinkIn, usePreview } from '@/lib/preview';

/* A Mylo link in a chat shows the way WhatsApp and iMessage show it: the
   link's own card picture (the "Outside Mylo" card: picture on the left,
   profile or room on the right), then its title and address. Tapping it
   opens the profile, or the room's join page. */
const ROOM_LINK = /(?:https?:\/\/)?(?:app\.)?(?:staymylo\.com|mylo\.vercel\.app|mylo-app[a-z0-9-]*\.vercel\.app|localhost:\d+)\/(?:r\/|rooms\/join\?code=)([a-z0-9]{4,12})\b/i;
export const roomLinkIn = (text: string | null | undefined) => (text ? text.match(ROOM_LINK)?.[1]?.toUpperCase() ?? null : null);
export const hasMyloLink = (text: string | null | undefined) => !!(profileLinkIn(text) || roomLinkIn(text));

export default function LinkCard({ text }: { text: string | null | undefined }) {
  const user = profileLinkIn(text);
  const code = user ? null : roomLinkIn(text);
  if (user) return <ProfileLink username={user} />;
  if (code) return <Card img={`/r/${encodeURIComponent(code)}/opengraph-image`} title="Join my room on Mylo" sub="Tap to see the room and join" host={`staymylo.com/r/${code}`} href={`/rooms/join?code=${encodeURIComponent(code)}`} />;
  return null;
}

function ProfileLink({ username }: { username: string }) {
  const { data } = usePreview(username);
  const c = data?.card;
  const sub = data ? ([c?.streak != null ? `${c.streak} day streak` : null, c?.level ? `Level ${c.level.number}` : null].filter(Boolean).join(' · ') || 'Add me on Mylo') : 'Add me on Mylo';
  return <Card img={`/u/${encodeURIComponent(username)}/opengraph-image`} title={data ? `${data.name} (@${data.username}) on Mylo` : `@${username} on Mylo`} sub={sub} host={`staymylo.com/u/${username}`} href={`/u/${username}`} />;
}

function Card({ img, title, sub, host, href }: { img: string; title: string; sub: string; host: string; href: string }) {
  const router = useRouter();
  const [loaded, setLoaded] = useState(false);
  const go = () => router.push(href);
  return (
    <div role="link" tabIndex={0} className="r-link" aria-label={title}
         onClick={e => { e.stopPropagation(); go(); }} onKeyDown={e => { if (e.key === 'Enter') go(); }} onPointerDown={e => e.stopPropagation()}>
      <span className={`r-link-img${loaded ? ' is-in' : ''}`}><img src={img} alt="" width={1200} height={630} loading="lazy" onLoad={() => setLoaded(true)} /></span>
      <span className="r-link-text">
        <span className="r-link-title">{title}</span>
        <span className="r-link-sub">{sub}</span>
        <span className="r-link-host">{host}</span>
      </span>
    </div>
  );
}
