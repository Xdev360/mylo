'use client';

import { useState } from 'react';
import Sheet from '@/components/ui/Sheet';
import { Avatar } from '@/components/rooms/ui';
import { tap } from '@/lib/core/spring';
import { ME, errText, msgs, useRooms } from '@/lib/rooms';
import { Btn, I, P, Row } from './kit';

/* ── Telling a room, only when you ask ─────────────────────────────────── */
export default function ShareSheet({ open, onClose, title, sub, text }: { open: boolean; onClose: () => void; title: string; sub: string; text: string }) {
  const { rooms } = useRooms();
  const [sent, setSent] = useState<string[]>([]);
  const [msg, setMsg] = useState('');
  const send = async (id: string) => { try { await msgs.send(id, { kind: 'text', text }); setSent(x => [...x, id]); tap(12); } catch (e) { setMsg(errText(e)); } };
  return (
    <Sheet open={open} onClose={onClose} title={title} sub={sub}>
      <p className="lf-quote">{text}</p>
      <div className="sv-list">{rooms.slice(0, 8).map(r => { const other = r.privateWith ? r.members.find(m => m.id !== ME) : null; return (
        <Row key={r.id} lead={<Avatar name={other?.name ?? r.name} size={42} id={other?.id} />} title={r.name} sub={r.privateWith ? 'Private chat' : `${r.members.length} people`}
             right={<button type="button" className={`sv-pill ${sent.includes(r.id) ? 'is-green' : 'is-solid'}`} disabled={sent.includes(r.id)} onClick={() => void send(r.id)}>{sent.includes(r.id) ? <><I d={P.check} size={13} />Sent</> : 'Send'}</button>} />); })}
        {!rooms.length && <p className="sv-note">Make a room and your friends show up here.</p>}</div>
      {msg && <p className="sv-note" role="status">{msg}</p>}
      <Btn kind="soft" d={P.share} onClick={() => { if (navigator.share) void navigator.share({ text }).catch(() => {}); else void navigator.clipboard?.writeText(text).then(() => setMsg('Copied')); }}>Share somewhere else</Btn>
    </Sheet>
  );
}
