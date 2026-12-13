'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Avatar, RIcon } from './ui';
import { rooms } from '@/lib/rooms';
import { supabase } from '@/lib/supabase';
import { cleanUsername } from '@/lib/profile';
import { useFriends, useShared } from '@/lib/social';
import { REQ_KEY, requestFriend, respondFriend, type Request } from '@/lib/social-sync';

/* Friends inside the People tab: find someone by username and add them,
   answer requests, and open a private chat with any friend. A private chat
   holds only the two of you; the room's chat is where everyone talks. */
type Found = { id: string; username: string; name: string; tie: 'friends' | 'sent' | 'incoming' | null };
const NO_REQS: Request[] = [];

export default function FriendsCard() {
  const router = useRouter();
  const [friends] = useFriends();
  const [reqs] = useShared<Request[]>(REQ_KEY, NO_REQS);
  const incoming = reqs.filter(r => r.incoming);
  const sent = reqs.filter(r => !r.incoming);
  const [q, setQ] = useState('');
  const [found, setFound] = useState<Found | null | 'none' | 'looking'>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [note, setNote] = useState('');

  /* Looks the username up a moment after typing stops. */
  useEffect(() => {
    const u = cleanUsername(q);
    if (u.length < 3) { const t = setTimeout(() => setFound(null), 0); return () => clearTimeout(t); }
    let live = true;
    const t = setTimeout(async () => {
      setFound('looking');
      const { data } = await supabase().rpc('public_profile', { p_username: u }).maybeSingle();
      if (!live) return;
      const d = data as { id: string; username: string; display_name?: string | null; friend?: Found['tie'] } | null;
      setFound(d ? { id: d.id, username: d.username, name: d.display_name?.trim() || d.username, tie: d.friend ?? null } : 'none');
    }, 350);
    return () => { live = false; clearTimeout(t); };
  }, [q]);

  async function add(f: Found) {
    setBusy(f.id); setNote('');
    const r = await requestFriend(f.username);
    setBusy(null);
    if (r === 'pending') setFound({ ...f, tie: 'sent' });
    else if (r === 'friends') setFound({ ...f, tie: 'friends' });
    else setNote(r === 'self' ? 'That is you' : r === 'blocked' ? 'You can not add this person' : r === 'missing' ? 'No one goes by that username' : 'Could not send that. Try again.');
  }
  async function answer(id: string, yes: boolean) {
    setBusy(id);
    try { await respondFriend(id, yes); } finally { setBusy(null); }
  }
  async function message(id: string) {
    setBusy(id); setNote('');
    try { const chat = await rooms.openPrivate(null, id); router.push(`/chats/${chat}`); }
    catch { setBusy(null); setNote('Could not open that chat. Try again.'); }
  }

  const f = typeof found === 'object' ? found : null;
  return (
    <div className="card r-friends">
      <div className="r-friends-head">
        <h2 className="r-friends-title">Friends</h2>
        <span className="t-caption c-3">{friends.length} {friends.length === 1 ? 'friend' : 'friends'}</span>
      </div>
      <label className="r-friend-search">
        <RIcon name="search" size={18} className="c-3" />
        <span className="sr-only">Find a friend by username</span>
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Add a friend by username" autoCapitalize="none" autoCorrect="off" spellCheck={false} inputMode="text" enterKeyHint="search" />
      </label>
      {found === 'looking' && <p className="t-caption c-3 r-friend-note">Looking&hellip;</p>}
      {found === 'none' && <p className="t-caption c-3 r-friend-note">No one goes by @{cleanUsername(q)}</p>}
      {f && (
        <div className="r-friend-row">
          <Avatar name={f.name} size={40} />
          <Link href={`/u/${f.username}`} className="r-friend-text"><span className="r-chatrow-name">{f.name}</span><span className="r-chatrow-last">@{f.username}</span></Link>
          {f.tie === 'friends'
            ? <button type="button" className="r-pill is-ink" onClick={() => message(f.id)} disabled={busy === f.id}><RIcon name="chat-20" size={16} />Message</button>
            : f.tie === 'sent' ? <span className="r-pill is-quiet">Request sent</span>
            : f.tie === 'incoming' ? <button type="button" className="r-pill is-ink" onClick={() => answer(f.id, true).then(() => setFound({ ...f, tie: 'friends' }))} disabled={busy === f.id}>Accept</button>
            : <button type="button" className="r-pill is-ink" onClick={() => add(f)} disabled={busy === f.id}><RIcon name="user-plus" size={16} />Add</button>}
        </div>
      )}
      {note && <p className="t-caption r-friend-note is-err" role="alert">{note}</p>}

      {incoming.length > 0 && <>
        <h3 className="t-caption c-2 r-friends-sub">Asked to be your friend</h3>
        {incoming.map(r => (
          <div key={r.id} className="r-friend-row">
            <Avatar name={r.name} size={40} />
            <Link href={`/u/${r.handle}`} className="r-friend-text"><span className="r-chatrow-name">{r.name}</span><span className="r-chatrow-last">@{r.handle}</span></Link>
            <button type="button" className="r-pill is-quiet" onClick={() => answer(r.id, false)} disabled={busy === r.id}>Decline</button>
            <button type="button" className="r-pill is-ink" onClick={() => answer(r.id, true)} disabled={busy === r.id}>Accept</button>
          </div>
        ))}
      </>}

      {friends.length > 0 && <>
        <h3 className="t-caption c-2 r-friends-sub">Message a friend privately</h3>
        {friends.map(fr => (
          <div key={fr.handle} className="r-friend-row">
            <Avatar name={fr.name} size={40} />
            <Link href={`/u/${fr.handle}`} className="r-friend-text"><span className="r-chatrow-name">{fr.name}</span><span className="r-chatrow-last">@{fr.handle}</span></Link>
            {fr.id && <button type="button" className="r-pill is-ink" onClick={() => message(fr.id!)} disabled={busy === fr.id}><RIcon name="chat-20" size={16} />Message</button>}
          </div>
        ))}
      </>}
      {friends.length === 0 && incoming.length === 0 && !f && (
        <p className="t-body-s c-2 r-friend-empty">{sent.length ? `Waiting on ${sent.length} ${sent.length === 1 ? 'request' : 'requests'}. ` : ''}Add friends to message them privately and send dares.</p>
      )}
    </div>
  );
}
