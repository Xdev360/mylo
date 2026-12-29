'use client';

import Link from 'next/link';
import Icon from '@/components/ui/Icon';
import ScreenHeader from '@/components/ui/ScreenHeader';
import { useHydrated } from '@/lib/core/local';
import { profileUrl, useProfile } from '@/lib/account/profile';
import { useStreak } from '@/lib/goals';
import { levelOf, useXp } from '@/lib/rewards';
import { useLook } from '@/lib/mylo';
import { useSession } from '@/lib/account/session';
import { useProofs } from '@/lib/goals/proof';
import type { Preview } from '@/lib/account/preview';
import { copyText, useToast } from './bits';
import { useCoverPhoto, useRoom } from './ProfileView';
import { PreviewCard } from './ProfilePreview';
import { savePicture } from '@/lib/core/picture';

/* P24 · Share profile, redrawn as a mini copy of your profile (Figma
   "01 · Profile preview"). Save image and Story hand over the same card,
   drawn on the server at /u/<you>/card.png, so it matches what other apps
   show for your link. */

export default function ShareCard() {
  const hydrated = useHydrated();
  const { profile: p } = useProfile();
  const { user } = useSession();
  const streak = useStreak();
  const xp = useXp();
  const [room] = useRoom();
  const [coverPhoto] = useCoverPhoto();
  const [look] = useLook();
  const proofs = useProofs(user?.id);
  const toast = useToast();
  if (!hydrated) return <main className="screen on-desk" aria-busy="true" />;

  const l = levelOf(xp);
  const me: Preview = {
    id: user?.id ?? 'me', username: p.username || 'you', name: p.name || 'Mylo', photo: p.photo ?? (p.myloLook ? 'mylo' : null),
    badge: p.role ?? null, look, bio: p.bio || null, visible: true, tie: null, cover: { room, photo: coverPhoto }, verified: p.verified,
    card: { streak: p.showStreak ? streak : null, level: { id: l.level.id, name: l.level.name, number: l.number }, xp },
    proofs: (proofs ?? []).slice(0, 3).map(x => ({ title: x.title, photo: x.photo_url, day: x.day }))
  };
  const url = p.username ? profileUrl(p.username) : '';
  async function file() {
    const r = await fetch(`/u/${encodeURIComponent(p.username)}/card.png?v=${Date.now()}`);
    if (!r.ok) throw new Error('No image');
    return new File([await r.blob()], `mylo-${p.username || 'profile'}.png`, { type: 'image/png' });
  }

  async function copy() {
    if (!url) { toast.show('Add a username first'); return; }
    toast.show((await copyText(url)) ? 'Link copied' : url);
  }
  async function save() {
    if (!p.username || !user) { toast.show(user ? 'Add a username first' : 'Sign in to save your card'); return; }
    try {
      const f = await file();
      const r = await savePicture(f, f.name, 'Add me on Mylo');
      if (r === 'saved') toast.show('Saved to your photos');
    } catch { toast.show('Could not make the image'); }
  }
  async function story() {
    if (!p.username || !user) { toast.show(user ? 'Add a username first' : 'Sign in to share your card'); return; }
    try {
      const f = await file();
      if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f], title: 'Add me on Mylo', url: url || undefined }); return; }
      await save();
    } catch (e) { if ((e as Error)?.name !== 'AbortError') toast.show('Could not share the image'); }
  }
  async function more() {
    if (!url) { toast.show('Add a username first'); return; }
    try { if (navigator.share) { await navigator.share({ title: 'Add me on Mylo', url }); return; } } catch { return; }
    await copy();
  }

  return (
    <main className="screen on-desk pf-share">
      <ScreenHeader title="Share profile" fallback="/profile" />
      <PreviewCard p={me} self />
      {!p.username && <Link href="/profile/edit" className="pf-share-hint">Add a username so people can find you</Link>}
      <div className="pf-share-actions">
        <button type="button" className="pf-share-btn" onClick={copy}><Icon name="profile/copy" size={28} />Copy link</button>
        <button type="button" className="pf-share-btn" onClick={save}><Icon name="profile/download" size={28} />Save image</button>
        <button type="button" className="pf-share-btn" onClick={story}><Icon name="profile/share" size={28} />Story</button>
        <button type="button" className="pf-share-btn" onClick={more}><Icon name="profile/more" size={28} />More</button>
      </div>
      {toast.node}
    </main>
  );
}
