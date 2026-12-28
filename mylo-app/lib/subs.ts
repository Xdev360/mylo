'use client';

import { openPrivate, subAct, strideShare } from './rooms-remote';
import { ME, type Sub } from './rooms-core';
import { msgs, useRooms } from './rooms';

/* Resub: subscriptions a room shares. One plan, one bill, split between the
   people in it. Money goes straight from each person to the admin's bank;
   Mylo only keeps track of who has paid. */
export const monthKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
export const shareOf = (s: Pick<Sub, 'price' | 'people'>) => Math.ceil(s.price / Math.max(1, s.people));
export const paidIn = (s: Sub, m = monthKey()) => s.in.filter(id => id === s.by || (s.got[m] ?? []).includes(id));
export const saidPaid = (s: Sub, id: string, m = monthKey()) => (s.sent[m] ?? []).includes(id);
export const mine = (s: Sub) => s.by === ME;
export function nextDue(day: number, now = new Date()) {
  const d = new Date(now.getFullYear(), now.getMonth(), day);
  if (d.getTime() < new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) d.setMonth(d.getMonth() + 1);
  return d;
}
const newId = () => `s${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36)}`;

export function useSubs() { const r = useRooms(); return { ...r, subs: r.snap.subs }; }
export const subs = {
  async create(roomId: string, plan: Pick<Sub, 'svc' | 'name' | 'price' | 'people' | 'due' | 'bank' | 'acct' | 'holder'>) { const id = newId(); await subAct(roomId, id, 'new', { plan }); return id; },
  invite: (roomId: string, s: { id: string; name: string; each: string }) => msgs.send(roomId, { kind: 'text', text: `Share ${s.name} with me. ${s.each} a month each.`, sub: { id: s.id } }),
  /* Friends outside the room: a private message with the way in. Joining the
     room is what lets them see the plan, so the link goes there first. */
  async inviteFriend(friendId: string, room: { name: string; link: string }, s: { name: string; each: string }) {
    const chat = await openPrivate(null, friendId);
    await msgs.send(chat, { kind: 'text', text: `Share ${s.name} with me. ${s.each} a month each. Join ${room.name} on Mylo and you\u2019ll see the plan: ${room.link}` });
  },
  join: (s: Sub) => subAct(s.roomId, s.id, 'in'),
  leave: (s: Sub) => subAct(s.roomId, s.id, 'out'),
  remove: (s: Sub, who: string) => subAct(s.roomId, s.id, 'out', { who }),
  sent: (s: Sub) => subAct(s.roomId, s.id, 'sent', { month: monthKey() }),
  got: (s: Sub, who: string, on: boolean) => subAct(s.roomId, s.id, 'got', { month: monthKey(), who, on }),
  access: (s: Sub, on: boolean) => subAct(s.roomId, s.id, 'access', { on }),
  end: (s: Sub) => subAct(s.roomId, s.id, 'end')
};
export { strideShare };
