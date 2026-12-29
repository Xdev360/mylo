'use client';

import { useRef } from 'react';
import { RIcon } from '@/components/rooms/ui';

/* A chat row you can slide: right to pin (or unpin), left to archive (or
   bring back). The action shows under the row as it moves, and fires once
   the row has gone far enough when you let go. A plain tap still opens it. */
export default function SwipeRow({ pinned, archived, onPin, onArchive, children }: {
  pinned: boolean; archived: boolean; onPin: () => void; onArchive: () => void; children: React.ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const s = useRef<{ x: number; y: number; dx: number; on: boolean | null } | null>(null);
  const FIRE = 76;
  const set = (dx: number) => {
    const el = box.current; if (!el) return;
    el.style.setProperty('--dx', `${dx}px`);
    el.dataset.side = dx > 0 ? 'pin' : dx < 0 ? 'archive' : '';
    el.classList.toggle('is-ready', Math.abs(dx) >= FIRE);
  };
  return (
    <div ref={box} className="r-swipe"
         onTouchStart={e => { const t = e.touches[0]; s.current = { x: t.clientX, y: t.clientY, dx: 0, on: null }; box.current?.classList.add('is-moving'); }}
         onTouchMove={e => {
           const c = s.current; if (!c) return;
           const t = e.touches[0]; const dx = t.clientX - c.x, dy = t.clientY - c.y;
           if (c.on === null) { if (Math.abs(dx) < 12 && Math.abs(dy) < 12) return; c.on = Math.abs(dx) > Math.abs(dy) * 1.6; }
           if (!c.on) return;
           const was = c.dx;
           c.dx = Math.max(-120, Math.min(120, dx * .8));
           if (Math.abs(was) < FIRE && Math.abs(c.dx) >= FIRE) navigator.vibrate?.(8);
           set(c.dx);
         }}
         onTouchEnd={() => {
           const c = s.current; s.current = null; box.current?.classList.remove('is-moving');
           if (!c?.on) { set(0); return; }
           if (c.dx >= FIRE) onPin(); else if (c.dx <= -FIRE) onArchive();
           set(0);
         }}
         onClickCapture={e => { if (box.current?.classList.contains('is-moving')) e.preventDefault(); }}>
      <span className="r-swipe-act is-pin" aria-hidden><RIcon name="pin" size={20} />{pinned ? 'Unpin' : 'Pin'}</span>
      <span className="r-swipe-act is-archive" aria-hidden>{archived ? 'Unarchive' : 'Archive'}</span>
      <div className="r-swipe-row">{children}</div>
    </div>
  );
}
