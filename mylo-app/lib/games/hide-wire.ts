import { supabase } from '@/lib/account/supabase';
import type { Person, Wire } from '@/components/games/hide/engine';

/* The live line for hide and seek (and Breathe) in a room: who is here (presence) and
   where they are (small broadcasts, ten a second). Nothing is kept.
   Whoever has been here longest starts the rounds. */
export type Here = Person & { at: number };
export const hostOf = (l: Here[]) => [...l].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1))[0]?.id ?? '';
export function openHide(roomId: string, me: Here, onPeople: (l: Here[]) => void, onLink: (ok: boolean) => void, topic = 'hide'): { wire: Wire; close: () => void } {
  let people: Here[] = [me]; const ears = new Set<(t: string, d: never, from: string) => void>();
  const c = supabase().channel(`${topic}:${roomId}`, { config: { presence: { key: me.id }, broadcast: { self: false } } });
  c.on('presence', { event: 'sync' }, () => {
    const st = c.presenceState() as unknown as Record<string, Here[]>;
    people = Object.values(st).map(a => a[a.length - 1]).filter(Boolean); if (!people.some(p => p.id === me.id)) people.push(me);
    onPeople([...people].sort((a, b) => a.at - b.at));
  }).on('broadcast', { event: 'm' }, ({ payload }) => { const p = payload as { t: string; d: never; f: string }; ears.forEach(f => f(p.t, p.d, p.f)); })
    .subscribe(s => { if (s === 'SUBSCRIBED') { onLink(true); void c.track(me); } else if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT') onLink(false); });
  return {
    wire: { me: me.id, host: () => hostOf(people) === me.id, send: (t, d) => { void c.send({ type: 'broadcast', event: 'm', payload: { t, d, f: me.id } }); }, on: f => { ears.add(f); return () => { ears.delete(f); }; } },
    close: () => { void c.untrack(); void supabase().removeChannel(c); }
  };
}
