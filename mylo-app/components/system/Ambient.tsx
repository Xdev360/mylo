'use client';

import { useSyncExternalStore } from 'react';
import { usePathname } from 'next/navigation';
import LiveWall from '@/components/rooms/LiveWall';

/* The moving layer behind the whole app for the app theme: petals falling,
   snow, rain, fireflies, leaves, candle glow, embers, a spider on its thread.
   Fixed behind everything, never catches a tap, still for less motion. */
export const AMBIENT: Record<string, string | undefined> = {
  web: 'web', doomsday: 'embers', blush: 'hearts', study: 'motes', ocean: 'bubbles', petals: 'petals',
  fireflies: 'fireflies', rain: 'rain', snow: 'snow', autumn: 'leaves', candle: 'glow', winter: 'snow'
};
/* Themes with a drawn place along the bottom (styles/scenes.css). */
export const SCENES = new Set(['winter', 'summer', 'beach', 'forest', 'spring']);
/* Scenes with different weather by day and by night. */
export const SCENE_FX: Record<string, [string, string]> = {
  summer: ['motes', 'fireflies'], beach: ['motes', 'motes'], forest: ['leaves', 'fireflies'], spring: ['petals', 'petals']
};
const read = () => `${document.documentElement.dataset.theme ?? ''}|${document.documentElement.dataset.mode ?? ''}`;
function subscribe(cb: () => void) {
  const m = new MutationObserver(cb);
  m.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-mode'] });
  return () => m.disconnect();
}

/* Screens where the place itself is the point: the rest read over a soft blur of it. */
const OPEN = ['/today', '/themes'];

export default function Ambient() {
  const path = usePathname();
  const [theme, mode] = useSyncExternalStore(subscribe, read, () => '|').split('|');
  const kind = SCENE_FX[theme] ? SCENE_FX[theme][mode === 'dark' ? 1 : 0] : AMBIENT[theme];
  if (!kind) return null;
  return (
    <div className={`amb-wrap${OPEN.includes(path) ? '' : ' is-calm'}`} aria-hidden>
      {SCENES.has(theme) && <div className="amb-scene"><span className="amb-sky" /><span className="amb-stars" /><span className="amb-moon" /><span className="amb-land" /></div>}
      <LiveWall key={kind} id={kind} amb />
    </div>
  );
}
