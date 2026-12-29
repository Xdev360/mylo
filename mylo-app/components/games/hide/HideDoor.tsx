'use client';

import dynamic from 'next/dynamic';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import ScreenHeader from '@/components/ui/ScreenHeader';
import { NeedApp } from '@/components/apps/AppPage';
import { useSession } from '@/lib/account/session';
import { hostOf, openHide, type Here } from '@/lib/games/hide-wire';
import { firstName, useRooms } from '@/lib/rooms';
import type { Skin } from './engine';
import type { RoomPlay } from './HideSeek';

const HideSeek = dynamic(() => import('./HideSeek'), { ssr: false, loading: () => <main className="screen" aria-busy="true" /> });
const SKIN: Skin[] = ['pink', 'blue', 'violet', 'sunny', 'mint', 'coral', 'white'];
const skinOf = (id: string) => SKIN[[...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % SKIN.length];

/* Hide and seek, on your own or with a room (?room=<room id>). */
function Play() {
  const q = useSearchParams(), router = useRouter(), { user, name } = useSession(), { rooms, privates, ready } = useRooms();
  const roomId = q.get('room'), room = roomId ? [...rooms, ...privates].find(r => r.id === roomId) : undefined;
  const uid = user?.id, mine = !!room, [at] = useState(() => Date.now());
  const [people, setPeople] = useState<Here[]>([]), [line, setLine] = useState<ReturnType<typeof openHide> | null>(null), [lost, setLost] = useState(false);
  const who = useRef(name); useEffect(() => { who.current = name; }, [name]);
  useEffect(() => {
    if (!roomId || !mine || !uid) return;
    const l = openHide(roomId, { id: uid, name: firstName(who.current || 'Mylo'), skin: skinOf(uid), at }, setPeople, ok => setLost(!ok));
    queueMicrotask(() => setLine(l));
    return () => { l.close(); setLine(null); };
  }, [roomId, mine, uid, at]);
  const wire = line?.wire;
  const play = useMemo<RoomPlay | undefined>(() => (wire && room && uid ? { wire, people: people.length ? people : [{ id: uid, name: 'You', skin: skinOf(uid), at }], host: hostOf(people) || uid, name: room.name } : undefined), [wire, room, uid, people, at]);
  const leave = () => router.replace(roomId ? `/chats/${roomId}` : '/games');
  if (roomId && ready && !room) return <main className="screen on-desk st2"><ScreenHeader title="Hide and seek" fallback="/games" /><h1>You are not in this room</h1><p className="st2-p">Ask for the key, or play on your own.</p><Link className="st2-btn" href="/games/hide">Play on my own</Link><Link className="st2-link" href="/games">Back to games</Link></main>;
  if (roomId && !play) return <main className="screen" aria-busy="true" />;
  return <><HideSeek key={roomId ?? 'solo'} room={play} onLeave={leave} />{lost && <p className="hx-lost" role="status">The connection dropped. Trying again</p>}</>;
}
export default function HideDoor() { return <NeedApp app="games"><Play /></NeedApp>; }
