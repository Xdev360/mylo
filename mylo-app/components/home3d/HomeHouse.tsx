'use client';

import '@/styles/home3d.css';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { thingsOn, useToggleThing } from '@/components/goals/DayItems';
import Sheet from '@/components/ui/Sheet';
import { canGoBack, goBack } from '@/components/shell/NavMotion';
import { useSession } from '@/lib/account/session';
import { todayIso } from '@/lib/core/dates';
import { useMeta } from '@/lib/goals';
import { useStore } from '@/lib/goals/store';
import { firstName, msgs, useRooms } from '@/lib/rooms';
import { faceOf } from '@/lib/rooms/remote';
import { breathe } from './breathe-water';
import { L, dressed, sound, state } from './kit';
import { openLine } from './live';
import { reads } from './reads';
import { openHouse, type HouseOpts } from './stage';
import { useReads } from './useReads';
import { useSharedLook } from './useLook3d';

/* Your house. On your own it is you and the Mylos of the people you talk to
   most, keeping busy while they are away. With ?room=<id> it is everyone in
   that chat: whoever opens it walks in and you are really there together. */
export default function HomeHouse() {
  const router = useRouter(), roomId = useSearchParams().get('room'), look = useSharedLook(), { user, profile, name, loading } = useSession(), { rooms, privates, ready, signedOut } = useRooms(), { api } = useReads();
  const day = todayIso(), { items } = useStore(), { all } = useMeta(), things = thingsOn(items, all, day), toggle = useToggleThing(day);
  const box = useRef<HTMLDivElement>(null), water = useRef<HTMLDivElement>(null), [ask, setAsk] = useState(false), [wet, setWet] = useState<null | (() => void)>(null);
  const room = roomId ? [...rooms, ...privates].find(r => r.id === roomId) : undefined, me = user?.id ?? 'me', mine = firstName((profile?.display_name || name || 'You').trim()).slice(0, 18);
  const now = { things, toggle, api }, live = useRef(now); useEffect(() => { live.current = now; });
  const can = !loading && (signedOut || ready), key = can ? `${me}|${room?.id ?? ''}` : '';
  const guests = useMemo(() => {
    const ids: { id: string; name: string }[] = []; const add = (id: string, n: string) => { if (id !== me && id !== 'me' && !ids.some(x => x.id === id)) ids.push({ id, name: firstName(n).slice(0, 16) }); };
    if (room) room.members.forEach(m => add(m.id, m.name)); else { privates.forEach(p => { const m = p.members.find(x => x.id === p.privateWith); if (m) add(m.id, m.name); }); rooms.forEach(r => r.members.forEach(m => add(m.id, m.name))); }
    return ids.slice(0, room ? 6 : 2).map(g => ({ ...g, look: L(faceOf(g.id).look) }));
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  const leave = () => (canGoBack() ? goBack(router) : router.push('/apps'));
  useEffect(() => {
    if (!key || !box.current) return; let off = false, end: (() => void) | null = null; const el = box.current, line = room && user ? openLine('house', room.id, { id: me, name: mine }) : null;
    const o: HouseOpts = {
      title: room ? room.name : `${mine === 'You' ? 'Your' : `${mine}’s`} house`, me: { id: 'me', name: mine, look: state.look }, guests, wire: line?.wire, onHere: line ? f => line.on(l => f(l.map(h => h.id).filter(i => i !== me))) : undefined,
      tasks: () => live.current.things.map(t => ({ id: t.id, title: t.title, at: t.time, done: t.done })), tick: async id => { const t = live.current.things.find(x => x.id === id); return t ? live.current.toggle(t) : false; }, add: () => router.push('/goals?new=1'),
      reads: (e, h) => { const s = live.current.api.shelf().filter(x => x.state === 'now' && !x.own).sort((a, b) => b.at - a.at)[0]; const r = reads(e, live.current.api, { book: s?.id, room: s ? room?.id : undefined, house: true, close: h.close, feel: h.feel }); return () => r.destroy(); },
      breathe: done => setWet(() => done), invite: () => setAsk(true), customise: () => router.push('/mylo'), leave
    };
    void dressed(state.look, L(look)).then(() => openHouse(el, o)).then(f => { if (off) f(); else end = f; });
    return () => { off = true; end?.(); line?.close(); sound.hush(); };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!wet || !water.current) return; const b = breathe(water.current, () => { wet(); setWet(null); }); return () => b.stop(); }, [wet]);
  const invite = async (id: string) => { setAsk(false); try { await msgs.send(id, { kind: 'text', text: `Come over to my house\n${window.location.origin}/house?room=${id}` }); } catch { /* they can still come in */ } if (id !== roomId) router.replace(`/house?room=${id}`); };
  const chats = [...privates, ...rooms];
  return (
    <main className="screen no-tabs" aria-busy={!key}>
      {typeof document !== 'undefined' && createPortal(<><div ref={box} className="mx is-house" aria-label="Your house" />{wet && <div ref={water} className="mx is-breathe" />}</>, document.body)}
      <Sheet open={ask} onClose={() => setAsk(false)} title="Who is coming over?" sub={chats.length ? 'They get a message, and walk in when they open it' : undefined}>
        {chats.length ? <div className="mx"><div className="rlist">{chats.map(r => <button key={r.id} type="button" onClick={() => void invite(r.id)}><span>{r.name}</span></button>)}</div></div> : <p className="t-body-s c-2">Add a friend or join a room first. Then they can walk in with their own Mylo.</p>}
      </Sheet>
    </main>
  );
}
