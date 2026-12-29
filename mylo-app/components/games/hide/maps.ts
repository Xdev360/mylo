/* The two hide and seek maps. The rooms are modelled and lit in Blender
   (hide-and-seek.blend on the Mac); this file only says where you bump into
   things and where you can hide. Numbers are in Blender's axes: x right,
   y away, metres. */
export type Spot = { id: string; name: string; x: number; y: number; z?: number; face: number; out: [number, number]; flat?: boolean };
export type HideMap = {
  id: 'bedroom' | 'garden'; name: string; note: string; half: [number, number]; start: [number, number];
  solids: [x: number, y: number, hx: number, hy: number, round?: 1][]; spots: Spot[];
  sky: number; light: number; glow: { at: [number, number, number]; color: number; power: number }[];
};
const N = Math.PI, S = 0, E = Math.PI / 2, W = -Math.PI / 2;   // which way someone hiding looks

export const MAPS: Record<HideMap['id'], HideMap> = {
  bedroom: {
    id: 'bedroom', name: 'Bedroom', note: '11 places to hide', half: [4.2, 3.6], start: [-0.7, 0.1], sky: 0x0b0f1f, light: 2.6,
    glow: [{ at: [3.75, 0.32, 1.3], color: 0xffb469, power: 2.2 }],
    solids: [[2.75, 1.75, 1.35, 1.05], [3.75, 0.32, 0.35, 0.31], [-3.78, 1.7, 0.42, 1], [-3.12, 0.5, 0.4, 0.26], [-3.08, 2.86, 0.42, 0.2], [-2.6, -2.95, 1.1, 0.5], [-1.35, -1.95, 0.36, 0.36, 1], [0.6, -3.3, 0.75, 0.25], [3, -2.35, 0.78, 0.72], [0.55, 1.9, 0.4, 0.72], [-3.55, -0.55, 0.47, 0.47, 1], [3.65, -0.75, 0.45, 0.42], [2.9, -0.95, 0.3, 0.28], [-0.05, 3.1, 0.3, 0.3, 1]],
    spots: [
      { id: 'bed', name: 'Under the bed', x: 2.35, y: 1.35, face: S, out: [2.2, 0.35] },
      { id: 'bedside', name: 'Behind the bed', x: 3.1, y: 3.2, face: W, out: [1.75, 3.1] },
      { id: 'wardrobe', name: 'In the wardrobe', x: -3.7, y: 2.25, z: 0.1, face: E, out: [-2.5, 1.6] },
      { id: 'door', name: 'Behind the wardrobe door', x: -3.75, y: 3.22, face: E, out: [-2.45, 2.5] },
      { id: 'curtain', name: 'Behind the curtain', x: -2.62, y: 3.46, face: S, out: [-2.2, 2.55], flat: true },
      { id: 'desk', name: 'Under the desk', x: -2.9, y: -2.98, face: N, out: [-2.6, -1.95] },
      { id: 'shelf', name: 'Beside the bookshelf', x: -0.5, y: -3.2, face: N, out: [-0.45, -2.45] },
      { id: 'chair', name: 'Behind the armchair', x: 3.82, y: -3.2, face: W, out: [1.9, -2.7] },
      { id: 'chest', name: 'Behind the toy chest', x: 0.68, y: 3.08, face: S, out: [-0.35, 2.35] },
      { id: 'basket', name: 'In the laundry basket', x: -3.55, y: -0.55, z: 0.16, face: E, out: [-2.7, -0.5] },
      { id: 'boxes', name: 'Behind the boxes', x: 3.72, y: -1.5, face: W, out: [2.3, -1.5] }
    ]
  },
  garden: {
    id: 'garden', name: 'Garden', note: '13 places to hide', half: [6.3, 5.5], start: [-0.4, 0.2], sky: 0x101a38, light: 2.4,
    glow: [{ at: [2.25, -3.4, 1.4], color: 0xffb35c, power: 2 }],
    solids: [[-4.1, 3, 0.85, 0.85, 1], [3.55, 4.2, 0.1, 1], [5.85, 4.2, 0.1, 1], [4.7, 5.2, 1.2, 0.1], [3.85, 3.22, 0.32, 0.1], [5.55, 3.22, 0.32, 0.1], [4.95, 4.75, 0.45, 0.25], [-5.4, -1.2, 0.8, 0.8, 1], [-5.3, -2.2, 0.66, 0.66, 1], [5.5, 0.6, 0.76, 0.76, 1], [5.4, -0.5, 0.64, 0.64, 1], [1.9, 5, 0.7, 0.7, 1], [0.9, 5.05, 0.56, 0.56, 1], [-2, -4.9, 0.68, 0.68, 1], [-3, -4.95, 0.58, 0.58, 1], [5.73, -2.42, 0.42, 0.85], [2.5, -3.3, 1.02, 1.02, 1], [-5.6, -3.9, 0.46, 0.46, 1], [-2.9, -1, 1.05, 1.05, 1], [2.4, 1.4, 1.1, 1.1, 1], [3.65, 2.05, 0.7, 0.7, 1], [-0.9, 4.75, 0.58, 0.7], [2, -0.85, 0.9, 0.08]],
    spots: [
      { id: 'tent', name: 'In the tent', x: -2.95, y: -0.9, face: 0.5, out: [-1.95, -2.75] },
      { id: 'tree', name: 'Behind the tree', x: -5.2, y: 4.1, face: E, out: [-3.1, 4.5] },
      { id: 'shed', name: 'In the shed', x: 4.15, y: 4.75, face: S, out: [4.7, 2.75] },
      { id: 'table', name: 'Under the tablecloth', x: 2.5, y: -3.2, face: W, out: [0.95, -3] },
      { id: 'bins', name: 'Behind the bins', x: 5.75, y: -3.75, face: W, out: [4.5, -3.8] },
      { id: 'barrel', name: 'Behind the barrel', x: -5.85, y: -4.75, face: E, out: [-4.5, -3.9] },
      { id: 'bushl', name: 'Behind the big bush', x: -6, y: -1.8, face: E, out: [-4.4, -2.7] },
      { id: 'bushr', name: 'Behind the round bush', x: 6.05, y: 0.05, face: W, out: [4.4, -0.1] },
      { id: 'bushn', name: 'Behind the back bushes', x: 1.4, y: 5.35, face: S, out: [1.4, 4] },
      { id: 'bushs', name: 'Behind the front bushes', x: -2.5, y: -5.3, face: N, out: [-2.5, -3.9] },
      { id: 'logs', name: 'Behind the logs', x: -1.75, y: 5.1, face: S, out: [-2, 4] },
      { id: 'rocks', name: 'Behind the rocks', x: 4.55, y: 2.2, face: S, out: [4.6, 1.5] },
      { id: 'sheet', name: 'Behind the washing', x: 1.8, y: -0.58, face: S, out: [1.2, 0.0], flat: true }
    ]
  }
};
