'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import ScreenHeader from '@/components/ui/ScreenHeader';
import { Gate, RIcon } from '@/components/rooms/ui';
import { useGone } from './ChatSettings';
import LiveWall, { isLive } from './LiveWall';
import { PICK_WALLPAPERS, WALLPAPERS, rooms, useRoom, type WallpaperId } from '@/lib/rooms';

/* CT19 · Chat wallpaper. The locked ones come from chests. */
export default function Wallpaper({ id }: { id: string }) {
  const router = useRouter();
  const { ready, signedOut, error, retry, room } = useRoom(id);
  const [pick, setPick] = useState<WallpaperId | null | undefined>(undefined);
  useGone(ready, room && !room.peek ? room : null);
  if (!ready || !room || room.peek) return <Gate signedOut={signedOut} error={error} retry={retry} />;
  const chosen = pick === undefined ? room.wallpaper : pick;
  return (
    <main className="screen on-desk r-wallpaper">
      <ScreenHeader title="Wallpaper" fallback={`/chats/${room.id}/settings`} />
      <p className="t-body-s c-2">Backgrounds you win from chests show up here too.</p>
      <div className="r-wallgrid" role="radiogroup" aria-label="Wallpaper">
        <button type="button" role="radio" aria-checked={!chosen} aria-label="Default background"
                className={`r-wall is-default${!chosen ? ' is-on' : ''}`} onClick={() => setPick(null)}>Default</button>
        {WALLPAPERS.filter((w, i, all) => PICK_WALLPAPERS.includes(w.id) && all.findIndex(x => x.id === w.id) === i).map(w => (
          <button key={w.id} type="button" role="radio" aria-checked={chosen === w.id} aria-label={w.locked ? `${w.label}, locked` : w.label}
                  aria-disabled={w.locked} className={`r-wall${chosen === w.id ? ' is-on' : ''}${w.locked ? ' is-locked' : ''}`}
                  onClick={() => { if (!w.locked) setPick(w.id); }}>
            {isLive(w.id) ? <><LiveWall id={w.id} small /><span className="r-wall-moving">Moving</span></> : <img src={`/figma/rooms/wall-${w.id}.svg`} alt="" />}
            {w.locked && <span className="r-wall-lock"><RIcon name="lock" size={24} /></span>}
          </button>
        ))}
      </div>
      <span className="spacer" />
      <button type="button" className="btn-primary r-bottom-btn" onClick={() => { rooms.update(room.id, { wallpaper: chosen ?? null }); router.push(`/chats/${room.id}`); }}>{chosen ? 'Set wallpaper' : 'Use default'}</button>
    </main>
  );
}
