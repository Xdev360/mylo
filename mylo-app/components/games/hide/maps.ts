/* The two hide and seek maps, built and lit in Blender (house.py and park.py,
   kept with the .blend files on the Mac). The same script writes the walls you
   bump into and the places to hide, so they always match what you see.
   Numbers are in Blender's axes: x right, y away, metres. */
import house from './house.json';
import park from './park.json';

export type Spot = { id: string; name: string; x: number; y: number; z?: number; face: number; out: [number, number]; flat?: boolean };
export type HideMap = {
  id: 'house' | 'park'; name: string; note: string; about: string; half: [number, number]; start: [number, number]; chunks: string[];
  solids: [x: number, y: number, hx: number, hy: number, round?: 1][]; spots: Spot[]; sky: number; light: number; far: number; open: boolean;
};
const H = house as unknown as Pick<HideMap, 'solids' | 'spots'>, P = park as unknown as Pick<HideMap, 'solids' | 'spots'>;

export const MAPS: Record<HideMap['id'], HideMap> = {
  house: { id: 'house', name: 'The big house', note: `${H.spots.length} places to hide`, about: 'Seven rooms, one long hall', half: [13, 10], start: [0, 0], chunks: ['hall', 'living', 'kitchen', 'garage', 'bedroom', 'bath', 'kids', 'study'], sky: 0x0b0f1f, light: 2.1, far: 34, open: false, ...H },
  park: { id: 'park', name: 'The night park', note: `${P.spots.length} places to hide`, about: 'A maze, a playground, a pond and the woods', half: [18, 14], start: [0, -3.4], chunks: ['ground', 'middle', 'maze', 'play', 'pond', 'woods', 'east'], sky: 0x101a38, light: 2.1, far: 48, open: true, ...P }
};
