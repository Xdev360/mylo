'use client';

import { useRef, useState } from 'react';
import Sheet from '@/components/ui/Sheet';
import { RIcon } from '@/components/rooms/ui';
import { useLocal } from '@/lib/core/local';
import { ME, msgs, useRooms, type Room } from '@/lib/rooms';
import { shrinkPhoto } from '@/lib/rooms/core';
import type { DayThing } from '@/lib/goals';

/* C2 · Proof before tick. A task shared with a room asks for a photo of it
   done; the photo posts to the room and the tick lands with it. A private
   task ticks straight away. */
export function useProofRoom(): Room | null {
  const { rooms } = useRooms();
  const [current] = useLocal<string | null>('mylo.rooms.current.v1', null);
  const mine = rooms.filter(r => !r.privateWith && r.members.some(m => m.id === ME));
  return mine.find(r => r.id === current) ?? mine[0] ?? null;
}

export default function ProofSheet({ thing, room, onClose, onTicked }: { thing: DayThing | null; room: Room | null; onClose: () => void; onTicked: (t: DayThing) => void }) {
  const camera = useRef<HTMLInputElement>(null);
  const library = useRef<HTMLInputElement>(null);
  const [shot, setShot] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const close = () => { setShot(null); setErr(''); setBusy(false); onClose(); };
  const pick = async (f?: File | null) => {
    if (!f) return;
    try { setShot(await shrinkPhoto(f, 1080)); setErr(''); } catch { setErr('Could not read that photo. Try another.'); }
  };
  const post = async () => {
    if (!thing || !shot || !room) return;
    setBusy(true);
    try {
      await msgs.send(room.id, { kind: 'photo', photo: { src: shot, once: false, caption: `Done: ${thing.title}`, openedBy: [] } });
      onTicked(thing);
      close();
    } catch { setErr('That didn’t post. Check your connection and try again.'); setBusy(false); }
  };
  return (
    <Sheet open={!!thing} onClose={close} title="Show it's done" sub={thing ? `${thing.title} · posts to ${room?.name ?? 'your room'}` : undefined}>
      <div className="proof">
        <input ref={camera} type="file" accept="image/*" capture="environment" hidden onChange={e => { void pick(e.target.files?.[0]); e.target.value = ''; }} />
        <input ref={library} type="file" accept="image/*" hidden onChange={e => { void pick(e.target.files?.[0]); e.target.value = ''; }} />
        {shot
          ? <div className="proof-shot"><img src={shot} alt="Your proof" /><button type="button" className="proof-retake" onClick={() => setShot(null)}>Retake</button></div>
          : <button type="button" className="proof-empty" onClick={() => camera.current?.click()}>
              <span className="proof-tile"><RIcon name="camera" size={28} /></span>
              <span className="t-title-s">Take a photo of it done</span>
              <span className="t-caption c-2">It posts to {room?.name ?? 'your room'} with your tick.</span>
            </button>}
        {err && <p className="t-caption proof-err" role="alert">{err}</p>}
        {shot
          ? <button type="button" className="btn-primary proof-btn" onClick={post} disabled={busy} aria-busy={busy || undefined}>{busy ? 'Posting…' : 'Post and tick'}</button>
          : <>
              <button type="button" className="btn-primary proof-btn" onClick={() => camera.current?.click()}>Take a photo</button>
              <button type="button" className="proof-soft" onClick={() => library.current?.click()}>Choose from photos</button>
            </>}
        <p className="t-caption c-3 proof-note">The tick lands once your photo is in.</p>
      </div>
    </Sheet>
  );
}
