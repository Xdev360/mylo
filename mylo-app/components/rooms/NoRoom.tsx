'use client';

import '@/styles/store.css';
import Link from 'next/link';
import { useState } from 'react';
import { useRooms } from '@/lib/rooms';
import { NewRoomSheet } from './YourRooms';

/* What someone with no room sees, where their people would be: make one
   (private or public), find a public one, or use a key. */
export default function NoRoom({ place }: { place: 'today' | 'chats' }) {
  const { rooms, ready, signedOut } = useRooms();
  const [make, setMake] = useState<boolean | null>(null);
  if (signedOut || !ready || rooms.length) return null;
  return (
    <section className={`nr is-${place}`} aria-label="You have no room yet">
      <img src="/store/art-crew.webp" alt="" width={720} height={260} />
      <h2>{place === 'today' ? 'Mylo is better with people' : 'No room yet'}</h2>
      <p>{place === 'today' ? 'Make a room for two, or for the whole crew. They see when you do what you said.' : 'Your room chats live here. Make one and bring someone in.'}</p>
      <button type="button" className="nr-row is-main" onClick={() => setMake(false)}><b>Make a private room</b><small>Only people with your key get in</small></button>
      <button type="button" className="nr-row" onClick={() => setMake(true)}><b>Make a public room</b><small>Anyone can find it and join</small></button>
      <div className="nr-two"><Link href="/rooms/find">Find a room</Link><Link href="/rooms/join">I have a key</Link></div>
      {make !== null && <NewRoomSheet open onClose={() => setMake(null)} start={make} />}
    </section>
  );
}
