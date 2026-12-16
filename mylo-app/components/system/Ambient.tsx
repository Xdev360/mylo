'use client';

import { useSyncExternalStore } from 'react';
import LiveWall from '@/components/rooms/LiveWall';

/* The moving layer behind the whole app for the app theme: petals falling,
   snow, rain, fireflies, leaves, candle glow, embers, a spider on its thread.
   Fixed behind everything, never catches a tap, still for less motion. */
export const AMBIENT: Record<string, string | undefined> = {
  web: 'web', doomsday: 'embers', blush: 'hearts', study: 'motes', ocean: 'bubbles', petals: 'petals',
  fireflies: 'fireflies', rain: 'rain', snow: 'snow', autumn: 'leaves', candle: 'glow', winter: 'snow'
};
/* Themes with a drawn place along the bottom (styles/scenes.css). */
export const SCENES = new Set(['winter']);
const read = () => document.documentElement.dataset.theme ?? '';
function subscribe(cb: () => void) {
  const m = new MutationObserver(cb);
  m.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-mode'] });
  return () => m.disconnect();
}

export default function Ambient() {
  const theme = useSyncExternalStore(subscribe, read, () => '');
  const kind = AMBIENT[theme];
  if (!kind) return null;
  return (
    <div className="amb-wrap" aria-hidden>
      {SCENES.has(theme) && <div className="amb-scene"><span className="amb-sky" /><span className="amb-stars" /><span className="amb-moon" /><span className="amb-land" /></div>}
      <LiveWall key={kind} id={kind} amb />
    </div>
  );
}
