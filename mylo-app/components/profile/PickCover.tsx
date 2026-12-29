'use client';
import { useTester } from '@/lib/apps';

import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import Icon from '@/components/ui/Icon';
import ScreenHeader from '@/components/ui/ScreenHeader';
import { useHydrated } from '@/lib/core/local';
import { flash, go, leave } from '@/lib/account/system';
import Room from './Room';
import { useCoverPhoto, useRoom } from './ProfileView';
import { COVERS, sameRoom } from './room-data';

/* P21 · Pick cover (879:180746). A cover is a whole room; using one puts
   that room behind the profile. Locked rooms show where they come from. */
export default function PickCover() {
  const hydrated = useHydrated();
  const router = useRouter();
  const [tester] = useTester();
  const [room, setRoom] = useRoom();
  const [photo, setPhoto] = useCoverPhoto();
  const file = useRef<HTMLInputElement>(null);
  /* Shrink the picked image to cover size so it fits in this device's storage. */
  const pickPhoto = async (f: File | undefined) => {
    if (!f) return;
    try {
      const bmp = await createImageBitmap(f);
      const W = 1200, H = Math.round(W * 210 / 393), k = Math.max(W / bmp.width, H / bmp.height);
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      cv.getContext('2d')!.drawImage(bmp, (W - bmp.width * k) / 2, (H - bmp.height * k) / 2, bmp.width * k, bmp.height * k);
      setPhoto(cv.toDataURL('image/jpeg', .82));
      flash('Cover photo set.');
      leave(router, '/profile');
    } catch { flash('Could not use that image. Try another one.'); }
  };
  const current = COVERS.find(c => (tester || !c.locked) && sameRoom(c.room, room))?.id ?? null;
  const [pick, setPick] = useState<string | null>(null);
  if (!hydrated) return <main className="screen on-desk" aria-busy="true" />;
  const chosen = pick ?? current;

  return (
    <main className="screen on-desk pf-cover-pick">
      <ScreenHeader title="Profile cover" fallback="/profile/edit" />
      <p className="t-body c-2 pf-lead">Your cover is a photo or one of your rooms. Win new walls, floors and backgrounds from chests.</p>
      {photo && <img className="pf-cover-now" src={photo} alt="Your cover photo" />}
      <div className="pf-cover-photo">
        <button type="button" className="pf-chip" onClick={() => file.current?.click()}><Icon name="profile/camera" size={18} />{photo ? 'Change photo' : 'Use a photo'}</button>
        {photo && <button type="button" className="pf-chip" onClick={() => { setPhoto(null); flash('Photo removed. Your room is the cover again.'); }}>Remove photo</button>}
        <input ref={file} type="file" accept="image/*" hidden onChange={e => { void pickPhoto(e.target.files?.[0]); e.target.value = ''; }} />
      </div>
      <div className="pf-covers" role="radiogroup" aria-label="Profile cover">
        {COVERS.map(c => {
          const on = chosen === c.id;
          return (
            <button key={c.id} type="button" role="radio" aria-checked={on} aria-disabled={Boolean(c.locked) && !tester}
                    className={`pf-cover-opt${on ? ' is-on' : ''}${c.locked && !tester ? ' is-locked' : ''}`}
                    onClick={() => { if (c.locked && !tester) go(router, '/chest'); else setPick(c.id); }}>
              <span className="pf-cover-thumb">
                <Room room={c.room} H={298} F={198} />
                {c.locked && !tester && <><span className="pf-veil" /><span className="pf-lock is-big"><Icon name="profile/lock" size={16} /></span></>}
                {on && <span className="pf-opt-check is-big"><Icon name="check" size={16} /></span>}
              </span>
              <span className={c.locked && !tester ? 'pf-opt-from is-big' : 't-body pf-cover-label'}>{c.locked && !tester ? c.locked : c.label}</span>
            </button>
          );
        })}
      </div>
      {/* Back to where the cover was changed from (Edit profile), not a new
          copy of the profile on top of it. Nothing picked, or the cover it
          already is: the button just goes back. */}
      <button type="button" className="btn-primary pf-wide pf-bottom-btn" disabled={!chosen}
              onClick={() => {
                const c = COVERS.find(x => x.id === chosen);
                if (c && (chosen !== current || photo)) {
                  setPhoto(null);
                  setRoom(prev => ({ ...c.room, decor: c.room.decor.map(d => prev.decor.find(p => p.kind === d.kind) ?? d) }));
                  flash('Room saved. Your profile cover is updated.');
                }
                leave(router, '/profile/edit');
              }}>
        Use as cover
      </button>
    </main>
  );
}
