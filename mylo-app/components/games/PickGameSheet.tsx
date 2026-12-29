'use client';

import Icon from '@/components/ui/Icon';
import Sheet from '@/components/ui/Sheet';
import { GAMES, type GameId } from '@/lib/apps';

/* G9 · Pick a game (879:114648), opened from a room's chat. The room's
   people come in as `members`; pick a game and it goes to the chat. */
export default function PickGameSheet({ open, onClose, room, members, onPick, only }: {
  open: boolean; onClose: () => void; room: string; members: { id: string; name: string }[]; onPick: (game: GameId, invite: string | null) => void;
  /* Games to offer; the rest are left off. */
  only?: readonly string[];
}) {
  // No inviting: in a private chat it's the two of you; in a room the game is
  // open, the first person to join plays, and everyone else watches.
  const invite = members.length === 1 ? members[0].id : null;
  return (
    <Sheet open={open} onClose={onClose} title={`Play in ${room}`}>
      <div className="ax-pick-list">
        {GAMES.filter(g => !only || only.includes(g.id)).map(g => (
          <button key={g.id} type="button" className="ax-pick-row" onClick={() => onPick(g.id, invite)}>
            <img src={`/figma/apps/${g.icon}.svg`} alt="" width={48} height={48} />
            <span className="ax-pick-text"><span className="ax-pick-t">{g.name}</span><span className="t-body-s c-2">{g.pick}</span></span>
            <Icon name="chevron-right" size={24} className="c-3" />
          </button>
        ))}
      </div>
    </Sheet>
  );
}
