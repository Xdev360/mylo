'use client';

import Sticker from '@/components/motion/Sticker';
import ProofWall from './ProofWall';
import PostWall from './PostWall';
import RwCard from '@/components/rewards/Card';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import Icon from '@/components/ui/Icon';
import Sheet from '@/components/ui/Sheet';
import Confirm from '@/components/ui/Confirm';
import { useHydrated, useLocal } from '@/lib/core/local';
import { badgeHex, profileUrl, useFriend, useProfile } from '@/lib/account/profile';
import { leave, usePeople } from '@/lib/account/system';
import Room from './Room';
import { PhotoPreview } from '@/components/rooms/ui';
import { Avatar, BareSheet, RoleTag, Seal, SheetRow, Tabs, copyText, useTabMotion, useToast } from './bits';
import { ProfileLoading, Stats, useCoverPhoto, useRoom } from './ProfileView';
import Mylo from '@/components/mylo/Mylo';
import { DEFAULT_LOOK, useLook, type Look } from '@/lib/mylo';
import { petArt, petName, useRewards, useXp } from '@/lib/rewards';
import { useStreak } from '@/lib/goals';
import { DEFAULT_ROOM, type RoomState } from './room-data';
import { useUnlocks } from '@/lib/apps/unlocks';
import { gate, useTester } from '@/lib/apps';
import { requestFriend, respondFriend } from '@/lib/social/sync';
import { sendDare as sendDareTo } from '@/lib/social/dares';
import { supabase } from '@/lib/account/supabase';
import { rooms } from '@/lib/rooms';

/* A friend's profile: P4 (877:117049) and its Goals tab P5 (877:117845),
   the menu P6 (877:118162), Dare P7 (877:118995) and P27 · What verified
   means (877:119860). Only what their profiles row holds is shown; their
   room, cards and goals arrive with the social tables. */
/* Blocked and muted people live in the same lists Settings shows (ST3 and
   Muted people, lib/account/system), so unblocking there unblocks here. Removed
   friends and sent dares stay on this device until the social tables. */
type People = { removed: string[]; dares: { to: string; text: string; proof: boolean; at: string }[] };
const DARES = ['Cold shower tomorrow morning', '30 push-ups before bed', 'No phone for the first hour'];
const TABS = [{ id: 'overview', label: 'Overview' }, { id: 'posts', label: 'Posts' }, { id: 'goals', label: 'Goals' }] as const;
const ORDER = TABS.map(t => t.id);

export default function FriendView({ username }: { username: string }) {
  const hydrated = useHydrated();
  // A tap on someone in Vibe opens their profile on their posts (?tab=posts).
  const startAt = useSearchParams().get('tab') === 'posts' ? 'posts' : 'overview';
  const router = useRouter();
  const state = useFriend(username);
  const { profile: me } = useProfile();
  const [, setPeople] = useLocal<People>('mylo.profile.people.v1', { removed: [], dares: [] });
  const [blockedList, setBlocked] = usePeople('blocked');
  const [mutedList, setMuted] = usePeople('muted');
  const [tab, setTab, pane] = useTabMotion<typeof ORDER[number]>(ORDER, startAt);
  const [menu, setMenu] = useState(false);
  const [askBlock, setAskBlock] = useState(false);
  const [peeking, setPeeking] = useState(false);
  const [dare, setDare] = useState(false);
  const [verified, setVerified] = useState(false);
  const [pick, setPick] = useState(DARES[0]);
  const [own, setOwn] = useState('');
  const [proof, setProof] = useState(true);
  const toast = useToast();
  const [myRoom] = useRoom();
  const [myCover] = useCoverPhoto();
  const [myLook] = useLook();
  const rw = useRewards();
  const xp = useXp();
  const streak = useStreak();
  const back = () => leave(router, '/today');
  const [tester] = useTester();
  const { has } = useUnlocks();
  const [opening, setOpening] = useState(false);
  const [tie, setTie] = useState<'friends' | 'sent' | 'incoming' | null | undefined>(undefined);

  if (!hydrated || state.status === 'loading') return <ProfileLoading />;
  if (state.status === 'missing' || !state.profile) {
    return (
      <main className="screen on-desk pf-missing">
        <header className="screen-header">
          <button type="button" className="back-btn" aria-label="Back" onClick={back}><Icon name="chevron-right" size={20} className="flip" /></button>
        </header>
        <img src="/figma/profile/mylo-sleepy.svg" alt="" width={125} height={150} className="pf-empty-mylo" />
        <h1 className="pf-empty-title">No one goes by @{decodeURIComponent(username)}</h1>
        <Link href="/friends/add" className="btn-primary pf-wide">Find friends</Link>
      </main>
    );
  }

  const f = state.profile;
  const isMe = !!me.username && me.username === f.username;
  // Their display name, or their username without the @ when they have none.
  const name = (isMe ? me.name : '') || f.name || f.username;
  // A short name for lines like "Dare Tobi": the first word, unless it is a word like "The".
  const words = name.split(' ');
  const first = words.length > 1 && /^(the|mr|mrs|ms|dr|miss)$/i.test(words[0]) ? words.slice(0, 2).join(' ') : words[0];
  const muted = mutedList.some(x => x.id === f.id);
  const blocked = blockedList.some(x => x.id === f.id);
  const entry = { id: f.id, name, at: new Date().toISOString() };

  async function share() {
    const url = profileUrl(f.username);
    try { if (navigator.share) { await navigator.share({ title: name, url }); return; } } catch { return; }
    toast.show((await copyText(url)) ? 'Link copied' : url);
  }
  function mute(on: boolean) {
    setMuted(all => on ? [...all.filter(x => x.id !== f.id), entry] : all.filter(x => x.id !== f.id));
  }
  function block(on: boolean) {
    setBlocked(all => on ? [...all.filter(x => x.id !== f.id), entry] : all.filter(x => x.id !== f.id));
    // The account holds the block too, so their posts, stories and profile stay hidden everywhere.
    void supabase().rpc('set_block', { p_other: f.id, p_on: on }).then(() => window.dispatchEvent(new Event('mylo:social-refresh')));
    if (on) setTie(null);
  }
  function removeFriend() {
    setPeople(p => ({ ...p, removed: [...new Set([...(p.removed ?? []), f.id])] }));
    void supabase().rpc('friend_remove', { p_other: f.id }).then(() => window.dispatchEvent(new Event('mylo:social-refresh')));
    setTie(null);
  }
  const ties = tie === undefined ? f.tie : tie;
  // Message opens your private chat with them, apart from any room you share.
  async function message() {
    setOpening(true);
    try { const chat = await rooms.openPrivate(null, f.id); router.push(`/chats/${chat}`); }
    catch { setOpening(false); toast.show('Could not open the chat. Try again.'); }
  }
  async function addFriend() {
    if (ties === 'incoming') { await respondFriend(f.id, true); setTie('friends'); toast.show(`You and ${first} are friends`); return; }
    const r = await requestFriend(f.username);
    if (r === 'friends') { setTie('friends'); toast.show(`You and ${first} are friends`); }
    else if (r === 'pending') { setTie('sent'); toast.show(`Request sent to ${first}`); }
    else toast.show(r === 'error' ? 'Sign in to add friends' : 'Could not add right now');
  }
  // Dares come with Flame (update 1.1), with challenges.
  const daresOpen = gate('challenges', rw.level.index, tester || has('challenges')) === 'open';
  async function sendDare() {
    const text = own.trim() || pick;
    setDare(false); setOwn('');
    const r = await sendDareTo(f.id, text, proof);
    toast.show(r === 'sent' ? `Dare sent to ${first}` : r === 'not-allowed' ? `Add ${first} as a friend to dare them` : 'The dare did not send. Try again.');
  }

  const look: Look = { ...DEFAULT_LOOK, ...(isMe ? myLook : f.look ?? {}), shine: false };
  // Their cover, as they set it on their own profile: a photo, or their room.
  const coverPhoto = isMe ? myCover : f.cover?.photo ?? null;
  const theirRoom: RoomState = f.cover?.room && typeof f.cover.room === 'object' ? { ...DEFAULT_ROOM, ...(f.cover.room as Partial<RoomState>) } : DEFAULT_ROOM;
  // In the preview, what friends see is your own room, look, cards, badges and pets.
  const cards = isMe ? rw.owned.slice(0, 5) : [];
  const badges = isMe ? rw.badges.filter(b => b.earned) : [];
  const pets = isMe ? rw.state.pets : [];
  const nothing = !cards.length && !badges.length && !pets.length;
  const preview = () => toast.show('Friends tap this on your profile');

  return (
    <main className={`screen pf-screen on-desk pf-friend${isMe ? ' is-preview' : ''}`}>
      {coverPhoto ? (
        <div className="pf-cover" aria-hidden><img className="pf-cover-img" src={coverPhoto} alt="" /></div>
      ) : (
        <div className="pf-cover" aria-hidden>
          <Room room={isMe ? myRoom : theirRoom} H={210} F={150} className="pf-cover-room" />
          <Mylo look={look} shadow={false} className="pf-cover-mylo" />
        </div>
      )}
      <div className="pf-cover-top">
        <button type="button" className="back-btn" aria-label="Back" onClick={back}><Icon name="chevron-right" size={20} className="flip" /></button>
        {!isMe && <button type="button" className="pf-round" aria-label={`${first}, more`} onClick={() => setMenu(true)}><Icon name="profile/more" size={24} /></button>}
      </div>
      <div className="pf-photo">
        <button type="button" className="r-avatar-tap" aria-label={`See ${name}'s picture`} onClick={() => setPeeking(true)}><Avatar photo={f.photo} look={f.look} name={name} size={96} mode="initial" className="pf-photo-ring" /></button>
        <PhotoPreview id={f.id ?? name} name={name} photo={f.photo ?? null} look={(f.look ?? null) as Record<string, unknown> | null} open={peeking} onClose={() => setPeeking(false)} />
      </div>

      <section className="pf-id">
        <h1 className="pf-name">
          <span>{name}</span>
          {f.role ? <RoleTag role={f.role} /> : f.verified && <button type="button" onClick={() => setVerified(true)} aria-label="What verified means"><Seal /></button>}
        </h1>
        <p className="pf-handle">@{f.username}</p>
        {(isMe ? me.bio : f.bio) && <p className="t-body pf-bio">{isMe ? me.bio : f.bio}</p>}
      </section>

      {blocked && !isMe ? (
        <div className="pf-actions"><button type="button" className="pf-btn" onClick={() => { block(false); toast.show(`${first} unblocked`); }}>Unblock</button></div>
      ) : (
        <div className="pf-actions is-friend">
          {isMe
            ? <button type="button" className="pf-btn is-dark" onClick={preview}><Icon name="profile/chat" size={22} />Message</button>
            : ties === 'friends'
              ? <button type="button" className="pf-btn is-dark" disabled={opening} onClick={message}><Icon name="profile/chat" size={22} />{opening ? 'Opening' : 'Message'}</button>
              : <button type="button" className="pf-btn is-dark" disabled={ties === 'sent'} onClick={addFriend}>
                  <Icon name="social/user-plus" size={22} />{ties === 'sent' ? 'Request sent' : ties === 'incoming' ? 'Accept request' : 'Add friend'}
                </button>}
          <button type="button" className="pf-btn is-narrow" onClick={() => (isMe ? preview() : daresOpen ? setDare(true) : toast.show('Dares open at Flame'))}><Icon name="profile/swords" size={22} />Dare</button>
        </div>
      )}

      {isMe && <Stats days={streak} level={{ ...rw.level.level, number: rw.level.number }} xp={xp} />}

      <Tabs tabs={TABS} value={tab} onChange={setTab} label={`${first}'s profile`} />

      <div className={pane} key={tab} role="tabpanel">
      {tab === 'overview' ? (nothing ? (
        <div className="pf-empty-card">
          <Mylo look={{ ...look, face: 'sleepy', eyes: null, mouth: null, outfit: null, extras: [], style: null }} size={56} shadow={false} />
          <p className="t-body-s c-2">{isMe ? 'Nothing on show yet. Cards from your Sunday chest, badges and pets show here.' : !f.visible ? `${first} keeps their profile for friends. Add them to see more.` : `Cards, badges and pets ${first} shows will appear here.`}</p>
        </div>
      ) : <>
        {cards.length > 0 && (
          <section className="pf-sec">
            <h2 className="pf-sec-title">Showcase</h2>
            <div className="pf-show">{cards.map(c => <span key={c.id} className="pf-show-card is-full" aria-label={c.name}><RwCard card={c} /></span>)}</div>
          </section>
        )}
        {badges.length > 0 && (
          <section className="pf-sec">
            <h2 className="pf-sec-title">Badges</h2>
            <div className="pf-badges">{badges.map(b => <span key={b.id} className="pf-badge is-stk"><Sticker id={b.id} look={look} label={b.name} /></span>)}</div>
          </section>
        )}
        {pets.length > 0 && (
          <section className="pf-sec">
            <h2 className="pf-sec-title">Pets</h2>
            <div className="pf-slots">{pets.map(pet => <span key={pet.id} className="pf-slot is-pet is-filled" aria-label={petName(pet)}><img src={petArt(pet.kind)} alt="" /></span>)}</div>
          </section>
        )}
      </>) : tab === 'posts' ? (
        <PostWall handle={f.username} name={first} isMe={isMe} closed={!f.visible && ties !== 'friends'} />
      ) : (
        <ProofWall userId={f.id} name={first} isMe={isMe} />
      )}
      </div>

      {isMe && (
        <div className="pf-preview-bar" role="status">
          <span className="pf-preview-text"><Icon name="rooms/eye" size={18} />This is what friends see</span>
          <Link href="/profile" className="pf-preview-done">Done</Link>
        </div>
      )}

      {/* P6 */}
      <Sheet open={menu} onClose={() => setMenu(false)} title={name} labelId="pf-friend-menu">
        <div className="pf-rows">
          <SheetRow icon="profile/share" label="Share profile" chevron={false} onClick={() => { setMenu(false); share(); }} />
          <SheetRow icon="profile/bell" label={muted ? 'Unmute updates' : 'Mute updates'} sub={`${first} will not know`} chevron={false}
                    onClick={() => { mute(!muted); setMenu(false); toast.show(muted ? 'Updates on' : 'Updates muted'); }} />
          <SheetRow icon="profile/user-plus" label="Invite to a room" chevron={false} href="/rooms" />
          <SheetRow icon="profile/minus" label="Remove friend" chevron={false} onClick={() => { removeFriend(); setMenu(false); toast.show(`${first} removed`); }} />
          <SheetRow icon="profile/flag" label="Report" danger chevron={false} href="/report-a-bug" />
          <SheetRow icon="profile/ban" label={blocked ? 'Unblock' : 'Block'} danger={!blocked} chevron={false}
                    onClick={() => { setMenu(false); if (blocked) { block(false); toast.show(`${first} unblocked`); } else setTimeout(() => setAskBlock(true), 180); }} />
        </div>
      </Sheet>

      {/* P7 */}
      <Sheet open={dare} onClose={() => setDare(false)} title={`Dare ${first}`} sub={`Pick one or write your own. ${first} has 24 hours.`} labelId="pf-dare">
        <div className="pf-dares" role="radiogroup" aria-label="Dares">
          {DARES.map(d => (
            <button key={d} type="button" role="radio" aria-checked={!own && pick === d} className={`pf-dare${!own && pick === d ? ' is-on' : ''}`}
                    onClick={() => { setPick(d); setOwn(''); }}>{d}</button>
          ))}
          <label className={`pf-dare is-own${own ? ' is-on' : ''}`}>
            <Icon name="profile/pencil" size={20} className="c-3" />
            <input value={own} maxLength={80} placeholder="Write your own dare" onChange={e => setOwn(e.target.value)} />
          </label>
        </div>
        <label className="pf-set-row">
          <span className="pf-row-icon"><Icon name="profile/camera" size={20} /></span>
          <span className="t-body">Proof photo needed</span>
          <span className="spacer" />
          <input type="checkbox" className="pf-switch" checked={proof} onChange={e => setProof(e.target.checked)} />
        </label>
        <button type="button" className="btn-primary pf-wide" onClick={sendDare}><Icon name="profile/swords" size={20} />Send dare</button>
      </Sheet>

      {/* P27 */}
      <BareSheet open={verified} onClose={() => setVerified(false)} label={`${first} is verified`}>
        <div className="pf-verified">
          <Seal size={64} colour={badgeHex('blue')} />
          <h2 className="t-title-m">{first} is verified</h2>
          <p className="t-body c-2">This is the real {first}. Mylo checked their phone number and a selfie. Verified people can host public rooms.</p>
          <Link href="/profile/badge" className="btn-primary pf-wide">Get verified</Link>
          <button type="button" className="pf-btn pf-wide" onClick={() => setVerified(false)}>Close</button>
        </div>
      </BareSheet>
      <Confirm open={askBlock} title={`Block ${first}?`} body="They cannot see your profile, posts or message you. They are not told."
               confirmLabel="Block" cancelLabel="Cancel" onCancel={() => setAskBlock(false)}
               onConfirm={() => { block(true); setAskBlock(false); toast.show(`${first} blocked`); }} />
      {toast.node}
    </main>
  );
}
