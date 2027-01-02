/* What there is to do in the house. Numbers are three.js metres: x right,
   z towards you. yaw 0 looks at you. */
export type Pose = 'stand' | 'sit' | 'nap' | 'sleep' | 'read' | 'write' | 'cook' | 'drink' | 'bath' | 'brush' | 'piano' | 'train' | 'hug' | 'draw' | 'spin' | 'water' | 'warm' | 'wash' | 'dance' | 'film' | 'jumpbed' | 'wave' | 'five' | 'talk' | 'eat' | 'fix' | 'build' | 'dress' | 'mirror' | 'play';
export type Act = { id: string; label: string; icon: string; pose: Pose; stand: [number, number]; yaw: number; at?: [number, number]; lift?: number; secs?: number; prop?: string; say?: string[]; real?: string; all?: boolean; app?: string };
export type Thing = { id: string; name: string; x: number; z: number; hx: number; hz: number; y: number; acts: Act[] };
const P = Math.PI, H = P / 2;
export const THINGS: Thing[] = [
  { id: 'sofa', name: 'Sofa', x: -8.2, z: -7.4, hx: 1.6, hz: .6, y: .9, acts: [
    { id: 'sit', label: 'Sit down', icon: 'sofa', pose: 'sit', stand: [-8.2, -6.45], yaw: 0, at: [-8.2, -7.22], say: ['This sofa knows me'] },
    { id: 'nap', label: 'Take a nap', icon: 'moon', pose: 'nap', stand: [-8.2, -6.45], yaw: 0, at: [-8.2, -7.3], secs: 14, say: ['Five minutes. Maybe six.'] },
    { id: 'film', label: 'Film night', icon: 'film', pose: 'film', stand: [-8.2, -6.45], yaw: 0, at: [-8.2, -7.22], all: true } ] },
  { id: 'tv', name: 'TV', x: -8.2, z: -1.9, hx: 1.1, hz: .35, y: 1, acts: [
    { id: 'film', label: 'Film night', icon: 'film', pose: 'film', stand: [-8.2, -6.45], yaw: 0, at: [-8.2, -7.22], all: true },
    { id: 'dance', label: 'Put music on', icon: 'music', pose: 'dance', stand: [-8.2, -3.7], yaw: 0, secs: 16, say: ['This is my song'] } ] },
  { id: 'chair', name: 'Armchair', x: -5.18, z: -5, hx: .5, hz: .6, y: .9, acts: [
    { id: 'read', label: 'Read a book', icon: 'book', pose: 'read', stand: [-6.1, -5], yaw: -H, at: [-5.3, -5], secs: 16, prop: 'book', say: ['One more chapter'], real: 'Read 10 pages' } ] },
  { id: 'fire', name: 'Fireplace', x: -12.6, z: -6.2, hx: .6, hz: 1, y: .9, acts: [
    { id: 'warm', label: 'Warm up', icon: 'flame', pose: 'warm', stand: [-11.55, -6.2], yaw: -H, secs: 9, say: ['Toasty'] } ] },
  { id: 'piano', name: 'Piano', x: -3.6, z: -2.6, hx: .6, hz: .85, y: 1, acts: [
    { id: 'piano', label: 'Play the piano', icon: 'music', pose: 'piano', stand: [-4.95, -3.1], yaw: H, at: [-4.4, -2.6], secs: 15, say: ['I wrote this one'] } ] },
  { id: 'shelf', name: 'Bookshelf', x: -4.5, z: -9.7, hx: .8, hz: .35, y: 1, acts: [
    { id: 'reads', label: 'Read together', icon: 'people', pose: 'read', stand: [-4.5, -9], yaw: P, app: 'reads' },
    { id: 'book', label: 'Pick a book', icon: 'book', pose: 'read', stand: [-4.5, -9], yaw: P, secs: 10, prop: 'book' } ] },
  { id: 'plant', name: 'Big plant', x: -12.1, z: -9.1, hx: .5, hz: .5, y: .9, acts: [
    { id: 'water', label: 'Water it', icon: 'drop', pose: 'water', stand: [-11.3, -8.75], yaw: -2.1, secs: 7, prop: 'can', say: ['Grow, please'] } ] },
  { id: 'sink', name: 'Kitchen sink', x: .6, z: -9.6, hx: 1.3, hz: .4, y: .95, acts: [
    { id: 'drink', label: 'Drink water', icon: 'drop', pose: 'drink', stand: [.7, -8.95], yaw: 0, secs: 7, prop: 'glass', say: ['Ahh'], real: 'Drink water' },
    { id: 'wash', label: 'Wash the plates', icon: 'bubbles', pose: 'wash', stand: [.9, -8.95], yaw: P, secs: 9, prop: 'sponge' } ] },
  { id: 'fridge', name: 'Fridge', x: 4.5, z: -9.5, hx: .5, hz: .45, y: 1.1, acts: [
    { id: 'snack', label: 'Get a snack', icon: 'apple', pose: 'eat', stand: [4.2, -8.75], yaw: .3, secs: 8, prop: 'apple', say: ['Nobody saw that'] } ] },
  { id: 'cooker', name: 'Cooker', x: 4.45, z: -4.9, hx: .45, hz: .95, y: 1, acts: [
    { id: 'cook', label: 'Cook something', icon: 'pan', pose: 'cook', stand: [3.7, -5.35], yaw: H, secs: 13, prop: 'pan', say: ['Who wants some?', 'Smells right'] } ] },
  { id: 'table', name: 'Table', x: 1, z: -4.2, hx: 1.25, hz: .75, y: .85, acts: [
    { id: 'chess', label: 'Play chess', icon: 'chess', pose: 'play', stand: [.4, -2.55], yaw: P, app: 'chess' },
    { id: 'eat', label: 'Eat together', icon: 'apple', pose: 'eat', stand: [.4, -2.55], yaw: P, at: [.4, -3.2], secs: 12, prop: 'bowl', all: true, say: ['Best part of the day'] } ] },
  { id: 'car', name: 'Car', x: 9, z: -6.3, hx: 2.1, hz: .95, y: 1, acts: [
    { id: 'carwash', label: 'Wash the car', icon: 'bubbles', pose: 'wash', stand: [8.5, -5.05], yaw: P, secs: 12, prop: 'sponge', say: ['She shines'] } ] },
  { id: 'bench', name: 'Workbench', x: 9.4, z: -9.7, hx: 1.7, hz: .4, y: .95, acts: [
    { id: 'fix', label: 'Fix something', icon: 'hammer', pose: 'fix', stand: [8.9, -9], yaw: P, secs: 10, prop: 'hammer', say: ['Nearly broke it. Fixed it.'] } ] },
  { id: 'tyres', name: 'Gym corner', x: 12.3, z: -8.2, hx: .6, hz: .9, y: .9, acts: [
    { id: 'train', label: 'Work out', icon: 'dumbbell', pose: 'train', stand: [10.7, -3.4], yaw: 0, secs: 14, prop: 'weights', say: ['Two more. Okay, one.'], real: 'Gym, leg day' } ] },
  { id: 'bed', name: 'Bed', x: -11.6, z: 6.2, hx: 1.35, hz: .95, y: .8, acts: [
    { id: 'sleep', label: 'Sleep', icon: 'moon', pose: 'sleep', stand: [-9.75, 6.2], yaw: H, at: [-11.95, 6.2], secs: 18, say: ['Goodnight'] },
    { id: 'breathe', label: 'Breathe', icon: 'wind', pose: 'sit', stand: [-9.75, 6.2], yaw: H, at: [-11.1, 6.2], app: 'breathe' },
    { id: 'jumpbed', label: 'Jump on it', icon: 'up', pose: 'jumpbed', stand: [-9.75, 6.2], yaw: H, at: [-11.1, 6.2], secs: 10, say: ['Nobody is the boss of me'] } ] },
  { id: 'dresser', name: 'Dresser', x: -6, z: 2.05, hx: .8, hz: .35, y: 1, acts: [
    { id: 'dress', label: 'Change my look', icon: 'shirt', pose: 'mirror', stand: [-6, 2.75], yaw: 0, secs: 600 } ] },
  { id: 'bath', name: 'Bath', x: -2.4, z: 9.3, hx: 1.4, hz: .6, y: .8, acts: [
    { id: 'bath', label: 'Bubble bath', icon: 'bubbles', pose: 'bath', stand: [-2.4, 8.35], yaw: P, at: [-2.4, 9.28], secs: 18, say: ['Do not disturb'] } ] },
  { id: 'basin', name: 'Basin', x: -4.65, z: 4, hx: .35, hz: .7, y: .95, acts: [
    { id: 'brush', label: 'Brush teeth', icon: 'sparkle', pose: 'brush', stand: [-3.95, 4], yaw: -.7, secs: 8, prop: 'brush' } ] },
  { id: 'teddy', name: 'Giant teddy', x: 6.2, z: 2.55, hx: .6, hz: .6, y: 1.05, acts: [
    { id: 'hug', label: 'Hug the teddy', icon: 'heart', pose: 'hug', stand: [5.5, 2.75], yaw: 1.3, secs: 6, say: ['He gets it'] } ] },
  { id: 'board', name: 'Blackboard', x: 2, z: 2.15, hx: .55, hz: .25, y: 1, acts: [
    { id: 'draw', label: 'Draw on it', icon: 'pencil', pose: 'draw', stand: [2, 2.85], yaw: P, secs: 10, prop: 'chalk', say: ['It’s a horse'] } ] },
  { id: 'blocks', name: 'Blocks', x: 3.6, z: 9.35, hx: 1, hz: .35, y: .8, acts: [
    { id: 'build', label: 'Build a tower', icon: 'blocks', pose: 'build', stand: [3.6, 8.55], yaw: 0, secs: 10, say: ['Don’t breathe'] } ] },
  { id: 'desk', name: 'Desk', x: 10.4, z: 4, hx: 1.2, hz: .6, y: .9, acts: [
    { id: 'today', label: 'Today’s list', icon: 'tick', pose: 'write', stand: [10.4, 4.95], yaw: P, prop: 'pencil', app: 'today' },
    { id: 'write', label: 'Write a goal', icon: 'pencil', pose: 'write', stand: [10.4, 4.95], yaw: P, secs: 12, prop: 'pencil', say: ['Written is real'], real: 'Write one goal' } ] },
  { id: 'globe', name: 'Globe', x: 12.4, z: 2.5, hx: .45, hz: .45, y: 1, acts: [
    { id: 'spin', label: 'Spin it', icon: 'globe', pose: 'spin', stand: [11.65, 2.75], yaw: 1.9, secs: 6, say: ['There. We go there.'] } ] },
  { id: 'aisle', name: 'Study shelves', x: 9.3, z: 6.3, hx: 1.15, hz: .3, y: 1, acts: [
    { id: 'study', label: 'Study', icon: 'book', pose: 'read', stand: [9.3, 5.65], yaw: 0, secs: 12, prop: 'book', real: 'Study 25 minutes' } ] }
];
export const SEATS: [number, number][] = [[-8.2, -7.22], [-9.05, -7.22], [-7.35, -7.22]];
export const CHAIRS: { stand: [number, number]; at: [number, number]; yaw: number }[] = [{ stand: [.4, -2.55], at: [.4, -3.2], yaw: P }, { stand: [1.6, -2.55], at: [1.6, -3.2], yaw: P }, { stand: [.4, -5.85], at: [.4, -5.2], yaw: 0 }];
export const ROOM_AT: [string, number, number, number, number][] = [['Living room', -13, -10, -3, -1.5], ['Kitchen', -3, -10, 5, -1.5], ['Garage', 5, -10, 13, -1.5], ['Hall', -13, -1.5, 13, 1.5], ['Bedroom', -13, 1.5, -5, 10], ['Bathroom', -5, 1.5, 0, 10], ['Playroom', 0, 1.5, 7, 10], ['Study', 7, 1.5, 13, 10]];
