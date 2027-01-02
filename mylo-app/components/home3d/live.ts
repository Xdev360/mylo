import { openHide, type Here } from '@/lib/games/hide-wire';

/* Who is in the same place right now, and a line to them. Nothing is kept. */
export function openLine(topic: string, room: string, me: { id: string; name: string }) {
  let here: Here[] = []; const ears = new Set<(l: Here[]) => void>();
  const c = openHide(room, { ...me, skin: 'white', at: Date.now() } as Here, l => { here = l; ears.forEach(f => f(l)); }, () => {}, topic);
  return { wire: c.wire, ids: () => here.map(h => h.id), on: (f: (l: Here[]) => void) => { ears.add(f); if (here.length) f(here); return () => { ears.delete(f); }; }, close: () => { ears.clear(); c.close(); } };
}
