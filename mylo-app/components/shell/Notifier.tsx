'use client';

import { useEffect, useMemo, useRef } from 'react';
import { ME, preview, useRooms, type Message } from '@/lib/rooms';
import { useStore } from '@/lib/goals/store';
import { todayIso } from '@/lib/core/dates';
import type { Note } from '@/components/profile/Notifications';
import { notifyInApp } from '@/lib/account/notify';
import { GIFT, letterKind, myLetters } from '@/lib/account/letters';
import { useSession } from '@/lib/account/session';
import { inGame } from '@/lib/games/playing';

/* Notifications while Mylo is open or sitting in the background: a new
   message in one of your rooms (unless the room is muted or you are looking
   at it) goes to the phone's tray; a task whose time has come goes there and
   into the Notifications list.
   With push on (lib/account/push.ts) the server sends them to the tray instead, also
   when the app is fully closed. */
const NOTES = 'mylo.profile.notifications.v1';

function addNote(n: Note) {
  try {
    const list = JSON.parse(localStorage.getItem(NOTES) || '[]') as Note[];
    if (list.some(x => x.id === n.id)) return;
    localStorage.setItem(NOTES, JSON.stringify([n, ...list].slice(0, 60)));
  } catch { /* storage blocked */ }
}

async function tray(title: string, body: string, url: string, tag: string, who?: { id: string; name: string }) {
  // On screen: Mylo's own banner, with Mylo peeking over it.
  // In a game: silence. The message still waits in its chat with its count.
  if (document.visibilityState === 'visible') { if (inGame()) return; notifyInApp({ id: tag, title, body, url, who }); return; }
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
  // A letter nobody has opened yet knocks once each time Mylo is opened. The gift box comes by itself (FirstRun).
  const { user } = useSession(), uid = user?.id;
  useEffect(() => {
    if (!uid) return;
    const t = setTimeout(() => { if (/^\/(letter|notifications)/.test(location.pathname) || inGame()) return; void myLetters().then(l => { const x = l.find(y => !y.opened_at && y.slug !== GIFT); if (x) { const k = letterKind(x.slug); notifyInApp({ id: `letter-${x.slug}`, title: k.title, body: k.knock, url: k.href }); } }, () => {}); }, 3500);
    return () => clearTimeout(t);
  }, [uid]);
  // Only from the account's own list: what came in while Mylo was closed is not news to pop up.
  const { fresh: ready, rooms: real, privates, messages } = useRooms();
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
      // Messages go to the phone's tray only; the Notifications list is for
      // friends, dares and rewards, not every chat line.
      // Like any phone message: who it is from, then what they said. In a
      // group the room's name comes after theirs.
      void tray(room.privateWith ? room.name : `${m.authorName} in ${room.name}`, preview(m), url, `room-${room.id}`, { id: m.authorId, name: m.authorName });
    }
  }, [ready, rooms, messages]);

  // Tasks whose time has come, and ones starting in 15 minutes, checked every
  // half minute while the app runs. The server sends the same two to the phone
  // when the app is closed.
  const itemsRef = useRef(items);
  useEffect(() => { itemsRef.current = items; }, [items]);
  useEffect(() => {
    const told = new Set<string>();
    const stamp = (d: Date) => ({
      hm: `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`,
      day: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
    });
    const clock = (hm: string) => { const [h, m] = hm.split(':').map(Number); return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')}${h < 12 ? 'am' : 'pm'}`; };
    const once = (key: string) => {
      if (told.has(key) || sessionStorage.getItem(`mylo.told.${key}`)) return false;
      told.add(key); sessionStorage.setItem(`mylo.told.${key}`, '1'); return true;
    };
    const check = () => {
      const now = new Date();
      const at = stamp(now); const soon = stamp(new Date(now.getTime() + 15 * 60000));
      for (const i of itemsRef.current) {
        if (i.done || !i.time) continue;
        if (i.date === todayIso() && i.time === at.hm && once(`${i.id}-${i.date}`)) {
          addNote({ id: `task-${i.id}-${i.date}`, title: i.title, sub: 'It’s time', at: now.toISOString(), href: '/today', icon: 'bolt', tone: 'amber' });
          void tray(i.title, 'It’s time. Tap to open Today.', '/today', `task-${i.id}`);
        }
        if (i.date === soon.day && i.time === soon.hm && once(`soon-${i.id}-${i.date}`)) {
          const what = i.kind === 'goal' ? 'Your goal starts at ' : i.kind === 'system' ? 'Your system starts at ' : 'Starts at ';
          addNote({ id: `task-soon-${i.id}-${i.date}`, title: i.title, sub: 'Starts in 15 minutes', at: now.toISOString(), href: '/today', icon: 'bolt', tone: 'amber' });
          void tray(`${i.title} starts in 15 minutes`, `${what}${clock(i.time)}. Tap to get ready.`, '/today', `task-soon-${i.id}`);
        }
      }
    };
    const t = window.setInterval(check, 30000);
    check();
    return () => window.clearInterval(t);
  }, []);

  return null;
}
