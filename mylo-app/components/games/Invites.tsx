'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import Icon from '@/components/ui/Icon';
import { gameName, type GameId } from '@/lib/apps';
import * as C from '@/lib/games/chess';
import ChessBoard from './ChessBoard';
import { Avatar, Head, useToast } from '@/components/apps/ui';

const START = C.start().board;

/* G10 · Invite sent (879:114702). The invite stays open ten minutes; when
   it runs out, or is cancelled, it goes back to the games. Accepting happens
   on the other phone, through the room. */
export function InviteWaiting({ game, who, room }: { game: GameId; who: string; room: string }) {
  const router = useRouter();
  const [toast, showToast] = useToast();
  const [nudged, setNudged] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => router.replace('/games'), 10 * 60 * 1000);
    return () => clearTimeout(t);
  }, [router]);
  return (
    <main className="screen on-desk ax-no-tabs no-tabs ax-waiting">
      <Head title={`${gameName(game)} · ${who}`} fallback="/games" />
      <div className="ax-wait-art">
        {game === 'chess' ? <ChessBoard board={START} className="is-faded" /> : <img className="ax-wait-icon" src={`/figma/apps/app-${game === 'rush' ? 'rush' : game}.svg`} alt="" />}
        <span className="ax-pulse" />
        <span className="ax-wait-avatar"><Avatar name={who} size={88} tint="var(--tint-amber)" /></span>
      </div>
      <h1 className="ax-moment-title is-24">Waiting for {who}</h1>
      <p className="ax-14 c-2 ax-center ax-wait-sub">We sent the invite to {room || 'the room'}. It stays open for 10 minutes.</p>
      <span className="spacer" />
      <div className="ax-moment-btns">
        <button type="button" className="ax-btn" disabled={nudged} onClick={() => { setNudged(true); showToast(`Nudged ${who}`); }}>
          <Icon name="bell" size={22} />Nudge {who}
        </button>
        <button type="button" className="ax-btn ax-btn-soft" onClick={() => router.replace('/games')}>Cancel invite</button>
      </div>
      {toast}
    </main>
  );
}
