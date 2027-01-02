'use client';

import { useState } from 'react';
import { supabase } from '@/lib/account/supabase';
import { ME, type Message, type Room } from '@/lib/rooms';

/* Under a note from Oladele: answers you can just tap, and a way to stop the
   notes for good. They go once you write anything back. */
export default function QuickReplies({ room, last, onSend, onSay }: { room: Room; last?: Message; onSend: (text: string) => void; onSay: (text: string) => void }) {
  const [gone, setGone] = useState('');
  if (!last || last.authorId === ME || last.deleted || gone === last.id || !(last.quick?.length || last.stop)) return null;
  const from = room.members.find(m => m.id === last.authorId); if (from?.badge !== 'founder') return null;
  const stop = async () => { const { error } = await supabase().rpc('founder_stop'); if (error) { onSay('That did not work. Try again'); return; } setGone(last.id); onSay('Okay. No more of these'); };
  return (
    <div className="r-quick">
      {!!last.quick?.length && <><p>Or just tap one</p><div>{last.quick.map(q => <button key={q} type="button" onClick={() => { setGone(last.id); onSend(q); }}>{q}</button>)}</div></>}
      {last.stop && <button type="button" className="r-quick-stop" onClick={() => void stop()}>Stop these messages</button>}
    </div>
  );
}
