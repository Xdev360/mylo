'use client';

import { useEffect, useMemo, useRef } from 'react';
import { ME, preview, useRooms, type Message } from '@/lib/rooms';
import { useStore } from '@/lib/store';
import { todayIso } from '@/lib/dates';
import type { Note } from '@/components/profile/Notifications';
import { notifyInApp } from '@/lib/notify';

/* Notifications while Mylo is open or sitting in the background: a new
   message in one of your rooms (unless the room is muted or you are looking
   at it) goes to the phone's tray; a task whose time has come goes there and
   into the Notifications list.
   With push on (lib/push.ts) the server sends them to the tray instead, also
   when the app is fully closed. */
const NOTES = 'mylo.profile.notifications.v1';

function addNote(n: Note) {
  try {
    const list = JSON.parse(localStorage.getItem(NOTES) || '[]') as Note[];
    if (list.some(x => x.id === n.id)) return;
    localStorage.setItem(NOTES, JSON.stringify([n, ...list].slice(0, 60)));
  } catch { /* storage blocked */ }
}

async function tray(title: string, body: string, url: string, tag: string) {
  // On screen: Mylo's own banner, with Mylo peeking over it.
  if (document.visibilityState === 'visible') { notifyInApp({ id: tag, title, body, url }); return; }
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  // With push on, the server sends these to the tray (even when Mylo is closed); the list here still fills.
  try { if (localStorage.getItem('mylo.push.on') === '1') return; } catch { /* blocked */ }
  const opts = { body, tag, icon: '/icon-192.png?v=20261214', badge: '/badge-96.png', data: { url } };
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) { await reg.showNotification(title, opts); return; }
  } catch { /* fall through */ }
  try { new Notification(title, opts); } catch { /* not allowed here */ }
}

/* Chat lines saved there by older versions are cleared out once. */
function dropOldMessages() {
  try {
    const list = JSON.parse(localStorage.getItem(NOTES) || '[]') as Note[];
    const keep = list.filter(n => !n.id.startsWith('msg-'));
    if (keep.length !== list.length) localStorage.setItem(NOTES, JSON.stringify(keep));
  } catch { /* storage blocked */ }
}

export default function Notifier() {
  useEffect(() => { dropOldMessages(); }, []);
  const { ready, rooms: real, privates, messages } = useRooms();
  const rooms = useMemo(() => [...real, ...privates], [real, privates]);
  const seen = useRef<Map<string, number> | null>(null);
  const { items } = useStore();

  // New messages from other people.
  useEffect(() => {
    if (!ready) return;
    const newest = (list: Message[]) => list.reduce((t, m) => Math.max(t, Date.parse(m.at) || 0), 0);
    if (!seen.current) { seen.current = new Map(rooms.map(r => [r.id, newest(messages[r.id] ?? [])])); return; }
    for (const room of rooms) {
      const list = messages[room.id] ?? [];
      const before = seen.current.get(room.id) ?? Date.now();
      const fresh = list.filter(m => !m.pending && m.authorId !== ME && Date.parse(m.at) > before);
      seen.current.set(room.id, Math.max(before, newest(list)));
      if (!fresh.length || room.muted || room.notify === 'Off') continue;
      const looking = document.visibilityState === 'visible' && location.pathname === `/chats/${room.id}`;
      if (looking) continue;
      const m = fresh[fresh.length - 1];
      const url = `/chats/${room.id}`;
      const body = `${m.authorName}: ${preview(m)}`;
      // Messages go to the phone's tray only; the Notifications list is for
      // friends, dares and rewards, not every chat line.
      void tray(room.name, fresh.length > 1 ? `${fresh.length} new messages` : body, url, `room-${room.id}`);
    }
  }, [ready, rooms, messages]);

  // Tasks whose time has come, checked every half minute while the app runs.
  const itemsRef = useRef(items);
  useEffect(() => { itemsRef.current = items; }, [items]);
  useEffect(() => {
    const told = new Set<string>();
    const check = () => {
      const now = new Date();
      const hm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      for (const i of itemsRef.current) {
        if (i.done || !i.time || i.date !== todayIso() || i.time !== hm) continue;
        const key = `${i.id}-${i.date}`;
        if (told.has(key) || sessionStorage.getItem(`mylo.told.${key}`)) continue;
        told.add(key); sessionStorage.setItem(`mylo.told.${key}`, '1');
        addNote({ id: `task-${key}`, title: i.title, sub: 'It’s time', at: now.toISOString(), href: '/today', icon: 'bolt', tone: 'amber' });
        void tray(i.title, 'It’s time. Tap to open Today.', '/today', `task-${i.id}`);
      }
    };
    const t = window.setInterval(check, 30000);
    check();
    return () => window.clearInterval(t);
  }, []);

  return null;
}
