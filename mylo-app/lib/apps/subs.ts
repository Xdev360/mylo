'use client';

import { openPrivate, subAct, strideShare } from '@/lib/rooms/remote';
import { ME, type Sub } from '@/lib/rooms/core';
import { msgs, useRooms } from '@/lib/rooms';

/* Resub: subscriptions a room shares. One plan, one bill, split between the
   people in it. Money goes straight from each person to the admin's bank;
   Mylo only keeps track of who has paid. */
const monthKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
/* Money in whatever the person running the plan pays in. */
export const CURRENCIES = ['USD', 'NGN', 'GBP', 'EUR', 'CAD', 'AUD', 'GHS', 'KES', 'ZAR', 'INR', 'BRL', 'MXN', 'AED', 'JPY'];
const whole = (cur: string) => cur === 'NGN' || cur === 'JPY' || cur === 'KES';
export const money = (n: number, cur = 'NGN') => {
  const flat = whole(cur) || Math.abs(n - Math.round(n)) < 0.005;
  try { return new Intl.NumberFormat('en', { style: 'currency', currency: cur, currencyDisplay: 'narrowSymbol', minimumFractionDigits: flat ? 0 : 2, maximumFractionDigits: flat ? 0 : 2 }).format(n); } catch { return `${cur} ${n}`; }
};
export const signOf = (cur: string) => { try { return new Intl.NumberFormat('en', { style: 'currency', currency: cur, currencyDisplay: 'narrowSymbol' }).formatToParts(0).find(p => p.type === 'currency')?.value ?? cur; } catch { return cur; } };
const ZONES: [RegExp, string][] = [[/Lagos/, 'NGN'], [/London|Belfast/, 'GBP'], [/Accra/, 'GHS'], [/Nairobi/, 'KES'], [/Johannesburg/, 'ZAR'], [/Kolkata|Calcutta/, 'INR'], [/Sao_Paulo/, 'BRL'], [/Mexico/, 'MXN'], [/Dubai/, 'AED'], [/Tokyo/, 'JPY'], [/Toronto|Vancouver|Edmonton|Winnipeg|Halifax/, 'CAD'], [/^Australia/, 'AUD'], [/^Europe\/(?!Moscow|Istanbul|Kiev|Kyiv|Zurich|Oslo|Stockholm|Copenhagen|Warsaw|Prague|Budapest|Bucharest)/, 'EUR']];
export const homeCurrency = () => { try { const z = Intl.DateTimeFormat().resolvedOptions().timeZone; return ZONES.find(([r]) => r.test(z))?.[1] ?? 'USD'; } catch { return 'USD'; } };
/* Rounded up to the smallest coin, so the shares always cover the bill. */
export const splitOf = (price: number, people: number, cur: string) => (whole(cur) ? Math.ceil(price / Math.max(1, people)) : Math.ceil((price * 100) / Math.max(1, people) - 1e-6) / 100);
export const shareOf = (s: Pick<Sub, 'price' | 'people' | 'cur'>) => splitOf(s.price, s.people, s.cur);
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
  async create(roomId: string, plan: Pick<Sub, 'svc' | 'name' | 'price' | 'cur' | 'people' | 'due' | 'bank' | 'acct' | 'holder'>) { const id = newId(); await subAct(roomId, id, 'new', { plan }); return id; },
  invite: (roomId: string, s: { id: string; name: string; each: string }) => msgs.send(roomId, { kind: 'text', text: `Share ${s.name} with me. ${s.each} a month each.`, sub: { id: s.id } }),
  /* Friends outside the room: a private message with the way in. Joining the
     room is what lets them see the plan, so the link goes there first. */
  async inviteFriend(friendId: string, room: { name: string; link: string }, s: { name: string; each: string }) {
    const chat = await openPrivate(null, friendId);
    await msgs.send(chat, { kind: 'text', text: `Share ${s.name} with me. ${s.each} a month each. Join ${room.name} on Mylo and you\u2019ll see the plan: ${room.link}` });
  },
  ask: (s: Sub) => subAct(s.roomId, s.id, 'ask'),
  unask: (s: Sub) => subAct(s.roomId, s.id, 'unask'),
  letIn: (s: Sub, who: string) => subAct(s.roomId, s.id, 'ok', { who }),
  turnDown: (s: Sub, who: string) => subAct(s.roomId, s.id, 'no', { who }),
  leave: (s: Sub) => subAct(s.roomId, s.id, 'out'),
  remove: (s: Sub, who: string) => subAct(s.roomId, s.id, 'out', { who }),
  sent: (s: Sub) => subAct(s.roomId, s.id, 'sent', { month: monthKey() }),
  got: (s: Sub, who: string, on: boolean) => subAct(s.roomId, s.id, 'got', { month: monthKey(), who, on }),
  access: (s: Sub, on: boolean) => subAct(s.roomId, s.id, 'access', { on }),
  end: (s: Sub) => subAct(s.roomId, s.id, 'end')
};
export { strideShare };
