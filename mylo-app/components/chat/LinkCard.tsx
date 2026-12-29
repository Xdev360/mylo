'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { profileLinkIn, usePreview } from '@/lib/account/preview';
import { CHAPTERS, isOut, page } from '@/lib/comics';
import { minsOf, planOf } from '@/lib/apps/workouts';

/* A Mylo link in a chat shows the way WhatsApp and iMessage show it: the
   link's own card picture (the "Outside Mylo" card: picture on the left,
   profile or room on the right), then its title and address. Tapping it
   opens the profile, or the room's join page. */
const ROOM_LINK = /(?:https?:\/\/)?(?:app\.)?(?:staymylo\.com|mylo\.vercel\.app|mylo-app[a-z0-9-]*\.vercel\.app|localhost:\d+)\/(?:r\/|rooms\/join\?code=)([a-z0-9]{4,12})\b/i;
const roomLinkIn = (text: string | null | undefined) => (text ? text.match(ROOM_LINK)?.[1]?.toUpperCase() ?? null : null);
/* A workout someone wants to do together (components/apps/mini/Lift.tsx). */
const LIFT_LINK = /(?:app\.staymylo\.com|mylo-app[a-z0-9-]*\.vercel\.app|localhost:\d+)\/apps\/soon\/lift\?plan=([a-z0-9]+(?:[.-][a-z0-9]+)*)/i;
const liftIn = (text: string | null | undefined) => planOf(text?.match(LIFT_LINK)?.[1]);
/* A chapter of Mylo Comics. */
const COMIC_LINK = /(?:app\.staymylo\.com|mylo-app[a-z0-9-]*\.vercel\.app|localhost:\d+)\/comics\/(\d{1,3})\b/i;
const comicIn = (text: string | null | undefined) => { const n = Number(text?.match(COMIC_LINK)?.[1]); return n ? CHAPTERS.find(c => c.n === n && isOut(c)) : undefined; };
/* A breath to do together (components/apps/breathe). */
const BREATHE_LINK = /(?:app\.staymylo\.com|mylo-app[a-z0-9-]*\.vercel\.app|localhost:\d+)\/breathe\?room=([0-9a-f-]{36})\b/i;
const breatheIn = (text: string | null | undefined) => text?.match(BREATHE_LINK)?.[1];
export const hasMyloLink = (text: string | null | undefined) => !!(breatheIn(text) || comicIn(text) || profileLinkIn(text) || roomLinkIn(text) || liftIn(text));

export default function LinkCard({ text }: { text: string | null | undefined }) {
  const user = profileLinkIn(text);
  const code = user ? null : roomLinkIn(text);
  if (user) return <ProfileLink username={user} />;
  const lift = user || code ? null : liftIn(text);
  if (lift) return <Card img="/store/lift-card.webp" title={lift.title} sub={`${minsOf(lift)} minutes, ${lift.level.toLowerCase()}. Tap to do it too`} host="Lift on Mylo" href={`/apps/soon/lift?plan=${lift.id}`} />;
  const comic = user || code ? null : comicIn(text);
  if (comic) return <Card img={page(comic.n, 0)} title={comic.title} sub={comic.line} host={`Mylo Comics, chapter ${comic.n}`} href={`/comics/${comic.n}`} />;
  const air = user || code ? undefined : breatheIn(text);
  if (air) return <Card img="/store/breathe-card.webp" title="Breathe with me" sub="Hold your thumb down and breathe in time" host="Breathe on Mylo" href={`/breathe?room=${air}`} />;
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
    <div role="link" tabIndex={0} className="r-lcard" aria-label={title}
         onClick={e => { e.stopPropagation(); go(); }} onKeyDown={e => { if (e.key === 'Enter') go(); }} onPointerDown={e => e.stopPropagation()}>
      <span className={`r-lcard-img${loaded ? ' is-in' : ''}`}><img src={img} alt="" width={1200} height={630} loading="lazy" onLoad={() => setLoaded(true)} /></span>
      <span className="r-lcard-text">
        <span className="r-lcard-title">{title}</span>
        <span className="r-lcard-sub">{sub}</span>
        <span className="r-lcard-host">{host}</span>
      </span>
    </div>
  );
}
