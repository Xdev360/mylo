'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { Avatar } from '@/components/profile/bits';
import { ProfileLoading } from '@/components/profile/ProfileView';
import { RoleTag, Seal } from '@/components/profile/bits';
import { useFriend, useProfile } from '@/lib/account/profile';
import { leave } from '@/lib/account/system';
import { useHydrated } from '@/lib/core/local';
import { useSettled } from '@/lib/core/settled';
import { useLook } from '@/lib/mylo';
import { rooms } from '@/lib/rooms';
import { FILTERS, isMe as isMine, useBlocked, useHidden, useMe, usePosts, type Post } from '@/lib/social';
import PostCard from './PostCard';
import { usePostSheets } from './PostSheets';
import { Segment, SIcon, useToast } from './ui';

/* Who someone is on Vibe: their posts, what they reposted and their photos.
   Apart from their Mylo profile, which is about goals. Only posts you may
   already see are here; the server never sends the others. */
const TABS = ['Posts', 'Reposts', 'Photos'] as const;
const COVERS = ['#a8e6cf, #ffe9b0', '#ffd3b6, #d5c6ff', '#b5d8ff, #ffe0f0', '#ffe29a, #ffb6a3', '#c9f0d8, #b9d4ff', '#e3c8ff, #ffd9c0'];

export default function VibeProfile({ handle }: { handle: string }) {
  const router = useRouter(), ready = useHydrated(), settled = useSettled(), me = useMe(), f = useFriend(handle), { profile: mine } = useProfile(), [look] = useLook();
  const want = useSearchParams().get('tab'), start = TABS.find(t => t.toLowerCase() === want) ?? 'Posts';
  const [tab, setTab] = useState<typeof TABS[number]>(start), [busy, setBusy] = useState(false), [toastNode, toast] = useToast(), sheets = usePostSheets(toast);
  const [posts] = usePosts(), [hidden] = useHidden(), [blocked] = useBlocked();
  if (!ready || f.status === 'loading') return <ProfileLoading />;
  const p = f.profile;
  if (!p) return <main className="screen on-desk pf-missing"><header className="screen-header"><button type="button" className="back-btn" aria-label="Back" onClick={() => leave(router, '/feed')}><SIcon name="back" /></button></header><h1 className="pf-empty-title">No one goes by @{handle}</h1><Link href="/friends/add" className="btn-primary pf-wide">Find friends</Link></main>;

  const isMe = me.handle === p.username, name = (isMe ? mine.name : '') || p.name || p.username, first = name.split(' ')[0], shut = blocked.includes(p.username);
  const seen = posts.filter(x => !hidden.includes(x.id) && !blocked.includes(x.by.handle)).sort((a, b) => b.at - a.at);
  const own = seen.filter(x => (isMe ? isMine(x.by, me) : x.by.handle === p.username)), again = seen.filter(x => x.reposts.includes(p.username)), shots = own.filter(x => x.kind === 'photo' && x.photos?.length);
  const waiting = !settled && !own.length && !again.length, list: Post[] = tab === 'Posts' ? own : again;
  const cover = COVERS[[...p.username].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % COVERS.length];
  const none = tab === 'Posts' ? (isMe ? 'Nothing yet. What you post shows here.' : !p.visible && p.tie !== 'friends' ? `${first} shares posts with friends.` : `${first} has not posted yet.`)
    : tab === 'Reposts' ? (isMe ? 'Posts you repost show here.' : `Nothing reposted yet.`) : 'No photos yet.';
  const message = async () => { setBusy(true); try { router.push(`/chats/${await rooms.openPrivate(null, p.id)}`); } catch { setBusy(false); toast('Could not open the chat. Try again'); } };

  return (
    <main className="screen on-desk pf-screen vbp">
      <div className="pf-cover vbp-cover" style={{ backgroundImage: `linear-gradient(115deg, ${cover})` }} aria-hidden />
      <div className="pf-cover-top"><button type="button" className="back-btn" aria-label="Back" onClick={() => leave(router, '/feed')}><SIcon name="back" /></button></div>
      <div className="vbp-top">
        <div className="pf-photo"><Avatar photo={p.photo} look={isMe ? look : p.look} name={name} size={96} mode="initial" className="pf-photo-ring" /></div>
        {isMe ? <Link href="/feed/new" className="vbp-btn">New post</Link> : p.tie === 'friends' && !shut && <button type="button" className="vbp-btn" disabled={busy} onClick={() => void message()}>{busy ? 'Opening' : 'Message'}</button>}
      </div>
      <section className="pf-id"><h1 className="pf-name"><span>{name}</span>{p.role ? <RoleTag role={p.role} /> : p.verified && <Seal />}</h1><p className="pf-handle">@{p.username}</p>{(isMe ? mine.bio : p.bio) && <p className="t-body pf-bio">{isMe ? mine.bio : p.bio}</p>}
        <Link href={isMe ? '/profile' : `/u/${encodeURIComponent(p.username)}`} className="vbp-mylo">{isMe ? 'Your Mylo profile' : 'See their Mylo profile'}</Link></section>
      <Segment label={`${first} on Vibe`} value={tab} options={TABS} onChange={setTab} />
      <div key={tab} className="vbp-pane" role="tabpanel">
        {shut ? <p className="vbp-none">You blocked {first}.</p> : waiting ? <div className="pw is-loading" aria-busy="true">{[0, 1, 2].map(i => <span key={i} className="pw-tile" />)}</div>
          : tab === 'Photos' ? (shots.length ? <div className="pw">{shots.map((x, i) => <Link key={x.id} href={`/feed/${x.id}`} className="pw-tile is-photo" style={{ ['--i' as string]: Math.min(i, 8) }} aria-label={x.text || `Photo ${i + 1}`}><img src={x.photos![0]} alt="" loading="lazy" style={{ filter: FILTERS[x.filter ?? 'Normal'] }} />{x.photos!.length > 1 && <i className="pw-many" aria-hidden><SIcon name="photo" size={14} /></i>}</Link>)}</div> : <p className="vbp-none">{none}</p>)
          : list.length ? <div className="sx-list">{list.map(x => <PostCard key={x.id} post={x} {...sheets} />)}</div> : <p className="vbp-none">{none}</p>}
      </div>
      {sheets.node}{toastNode}
    </main>
  );
}
