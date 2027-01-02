import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { Mylo3D, type Mood } from './mylo3d';
import { MAPS } from '@/components/games/hide/maps';
import type { Look } from '@/lib/mylo/data';
import { outside, shared, surface, type Outside } from './stuff';
import { Board3D } from './board3d';
import { CHAIRS, ROOM_AT, SEATS, THINGS, type Act, type Pose, type Thing } from './acts';

/* Things that stay whole above the cut: x, z, half width, half depth. */
const WHOLE: [number, number, number, number][] = [[6.05, 2.55, .8, .9], [9, -6.3, 2.15, 1.05], [5.7, 8.55, 1.2, 1.25], [2, 2.15, .7, .35], [-3.55, -2.6, .42, .85], [12.3, 2.5, .55, .5], [9.3, 6.25, 1.2, .22], [9.3, 7.75, 1.2, .22], [-12.05, -9.05, .8, .8], [-12.3, 9.15, .6, .7], [12.35, -8.2, .5, 1]];
const map = MAPS.house, CUT = 1.12, GRID = .25, FAT = .25, PI = Math.PI;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), damp = (k: number, dt: number) => 1 - Math.exp(-k * dt), clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v)), mixA = (a: number, b: number, k: number) => a + wrap(b - a) * k;
type V2 = { x: number; z: number };
type Aim = { y: number; pitch: number; roll: number; sq: number; lx: number; lz: number; rx: number; rz: number; fl: number; fr: number; bx: number; bz: number; face: Mood };
const rest = (): Aim => ({ y: 0, pitch: 0, roll: 0, sq: 1, lx: 0, lz: 0, rx: 0, rz: 0, fl: 0, fr: 0, bx: 0, bz: 0, face: 'own' });
type Job = { act?: Act; to?: V2; thing?: Thing; friend?: Actor; at?: [number, number]; stand?: [number, number]; yaw?: number };
export type Actor = {
  id: string; name: string; m: Mylo3D; x: number; z: number; y: number; yaw: number; v: number; vx: number; vz: number; step: number; aim: Aim; now: Aim; bend: T.Vector2; bv: T.Vector2;
  path: V2[]; queue: Job[]; job: Job | null; stage: 'free' | 'walk' | 'turn' | 'in' | 'do' | 'out'; t: number; from: [number, number, number, number]; blink: number; idle: number; bored: number; fidget: string; prop: T.Object3D | null; say: string; sayT: number; hop: number; bot: boolean; foot: number; reach: number;
};
export type Hooks = { bar: (f: number) => void; busy: (a: Actor) => void; real: (t: string) => void; dress: (on: boolean) => void; film: (on: boolean) => void; sound: (s: string, v?: number) => void; room: (r: string) => void; app: (a: string) => void };

/* ── Props ───────────────────────────────────────────────────────────── */
const mat = (c: number, o: T.MeshStandardMaterialParameters = {}) => new T.MeshStandardMaterial({ color: c, roughness: .6, ...o });
const mesh = (g: T.Object3D, geo: T.BufferGeometry, m: T.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const q = new T.Mesh(geo, m); q.position.set(x, y, z); q.rotation.set(rx, ry, rz); q.castShadow = true; g.add(q); return q; };
function prop(k: string) {
  const g = new T.Group(), cy = (a: number, b: number, h: number) => new T.CylinderGeometry(a, b, h, 24);
  if (k === 'book') { [-1, 1].forEach(s => { mesh(g, new T.BoxGeometry(.26, .03, .36), mat(0xd9432f), s * .13, 0, 0, 0, 0, s * .16); mesh(g, new T.BoxGeometry(.24, .03, .33), mat(0xfffaf0), s * .125, .03, 0, 0, 0, s * .16); }); }
  else if (k === 'glass') { mesh(g, cy(.09, .075, .24), mat(0xcfe8ff, { transparent: true, opacity: .55, roughness: .1 })); mesh(g, cy(.078, .068, .15), mat(0x5fb0ff, { roughness: .2 }), 0, -.03, 0); }
  else if (k === 'pan') { mesh(g, cy(.24, .2, .07), mat(0x2b2b31, { roughness: .35, metalness: .4 }), 0, 0, .2); mesh(g, cy(.03, .03, .34), mat(0x8a5a35), 0, 0, -.12, PI / 2); const e = mesh(g, cy(.11, .12, .025), mat(0xffffff), 0, .05, .2); e.name = 'egg'; mesh(e, new T.SphereGeometry(.05, 14, 10), mat(0xffb52e), 0, .015, 0); }
  else if (k === 'can') { mesh(g, cy(.12, .13, .24), mat(0x3e9b6b)); mesh(g, cy(.025, .035, .3), mat(0x3e9b6b), 0, .04, .2, 1.0); mesh(g, new T.TorusGeometry(.1, .018, 8, 20, PI), mat(0x2f7c54), 0, .1, -.05, 0, PI / 2); }
  else if (k === 'sponge') mesh(g, new T.BoxGeometry(.2, .09, .13), mat(0xffd45e, { roughness: 1 }));
  else if (k === 'apple') { mesh(g, new T.SphereGeometry(.11, 20, 16), mat(0xe5483a, { roughness: .35 })); mesh(g, cy(.01, .01, .07), mat(0x6b4426), 0, .12, 0); }
  else if (k === 'bowl') { mesh(g, new T.SphereGeometry(.16, 24, 12, 0, PI * 2, PI / 2, PI / 2), mat(0x3e7bfa, { side: T.DoubleSide })); mesh(g, cy(.145, .145, .02), mat(0xffc46b), 0, -.02, 0); }
  else if (k === 'hammer') { mesh(g, cy(.025, .025, .36), mat(0xb97b4b), 0, .1, 0); mesh(g, cy(.055, .055, .2), mat(0x6d6f7a, { metalness: .6, roughness: .35 }), 0, .28, 0, PI / 2); }
  else if (k === 'brush') { mesh(g, cy(.018, .018, .28), mat(0x3e7bfa), 0, .06, 0); mesh(g, new T.BoxGeometry(.05, .07, .05), mat(0xffffff), 0, .2, .03); }
  else if (k === 'pencil' || k === 'chalk') { mesh(g, cy(.022, .022, .26), mat(k === 'chalk' ? 0xffffff : 0xffc24d), 0, .06, 0); if (k === 'pencil') mesh(g, new T.ConeGeometry(.022, .06, 12), mat(0x2b2b31), 0, -.1, 0, PI); }
  else if (k === 'weight') { mesh(g, cy(.025, .025, .34), mat(0xb9bbc6, { metalness: .6, roughness: .3 }), 0, 0, 0, 0, 0, PI / 2); [-1, 1].forEach(s => mesh(g, cy(.1, .1, .09), mat(0x2b2b31), s * .17, 0, 0, 0, 0, PI / 2)); }
  else if (k === 'popcorn') { mesh(g, cy(.15, .11, .26), mat(0xe5483a)); for (let i = 0; i < 12; i++) mesh(g, new T.SphereGeometry(.05, 10, 8), mat(0xfff3cf, { roughness: 1 }), Math.cos(i * 2.4) * .09, .14 + (i % 3) * .025, Math.sin(i * 2.4) * .09); }
  return g;
}

export class House {
  r: T.WebGLRenderer; scene = new T.Scene(); cam = new T.PerspectiveCamera(30, 1, .1, 160); actors: Actor[] = []; me!: Actor; dead = false; time = 0; night = 0; wantNight = 0; filming = false; things = THINGS;
  private model!: T.Object3D; private walls: T.Mesh[] = []; private skins: T.MeshStandardMaterial[] = []; private out!: Outside; board: Board3D | null = null; private insetB = 0; private insetR = 0; private insB = 0; private insR = 0; private hemi = new T.HemisphereLight(0xffffff, 0xa79bb8, 1.25); private sun = new T.DirectionalLight(0xfff2dd, 1.7); private lamp = new T.PointLight(0xffc98a, 0, 9, 1.4); private tvGlow = new T.PointLight(0x8fb6ff, 0, 7, 1.5);
  private ring: T.Mesh; private pin = 0; private ray = new T.Raycaster(); private raf = 0; private last = 0; private gw = Math.floor(map.half[0] * 2 / GRID); private gh = Math.floor(map.half[1] * 2 / GRID); private open = new Uint8Array(0);
  az = -.35; el = .6; dist = 8.5; touched = -9; tx = 0; tz = 0; private c = { az: -1.3, el: 1.2, d: 52, x: 0, y: 0, z: 0 }; follow: Actor | null = null; whole = true; private keys = new Set<string>(); private off: (() => void)[] = []; private puffs: { m: T.Mesh; t: number; v: T.Vector3; k: number }[] = []; private tv!: T.Mesh; private screen = document.createElement('canvas'); private screenT!: T.CanvasTexture; private water: T.Mesh; private foam = new T.Group(); private shownRoom = '';
  private topM = new T.MeshBasicMaterial({ color: 0xffffff }); eye = .45; calm = matchMedia('(prefers-reduced-motion: reduce)').matches; low = false; private slow = 0;
  constructor(private canvas: HTMLCanvasElement, private h: Hooks) {
    const r = this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.18;
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(1024, 1024); const s = this.sun.shadow.camera; s.left = s.bottom = -9; s.right = s.top = 9; s.near = 1; s.far = 34; this.sun.shadow.bias = -.0008; this.sun.shadow.normalBias = .03; this.sun.shadow.radius = 5;
    this.ring = new T.Mesh(new T.RingGeometry(.2, .27, 40), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false })); this.ring.rotation.x = -PI / 2; this.ring.visible = false;
    this.water = new T.Mesh(new T.PlaneGeometry(2.1, .72, 20, 8), new T.MeshStandardMaterial({ color: 0x9fdcff, transparent: true, opacity: .8, roughness: .1 })); this.water.rotation.x = -PI / 2; this.water.visible = false;
    this.scene.add(this.hemi, this.sun, this.sun.target, this.lamp, this.tvGlow, this.ring, this.water, this.foam); this.scene.background = new T.Color(0xbfe3f7); this.scene.fog = new T.Fog(0xbfe3f7, 30, 90);
    const on = (t: EventTarget, e: string, f: (x: never) => void, o?: AddEventListenerOptions) => { t.addEventListener(e, f as EventListener, o); this.off.push(() => t.removeEventListener(e, f as EventListener, o)); };
    const typing = () => /INPUT|TEXTAREA/.test(document.activeElement?.tagName ?? '');
    on(window, 'keydown', (e: KeyboardEvent) => { if (typing()) return; this.keys.add(e.key.toLowerCase()); if (e.key.startsWith('Arrow')) e.preventDefault(); }); on(window, 'keyup', (e: KeyboardEvent) => this.keys.delete(e.key.toLowerCase())); on(window, 'blur', () => this.keys.clear());
    const ro = new ResizeObserver(() => this.size()); ro.observe(canvas); this.off.push(() => ro.disconnect()); this.paint(); this.size();
  }
  size() { const w = this.canvas.clientWidth || 1, h = this.canvas.clientHeight || 1; this.r.setPixelRatio(Math.min(devicePixelRatio || 1, this.low ? 1 : 1.75)); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.fov = w > h ? 30 : 40; this.cam.updateProjectionMatrix(); }

  /* ── Loading ───────────────────────────────────────────────────────── */
  async load(files: { mylo: ArrayBuffer; house: ArrayBuffer; light: Record<string, string> }, people: { id: string; name: string; look: Look; bot: boolean }[]) {
    const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder); this.model = (await l.parseAsync(files.mylo, '')).scene; const room = (await l.parseAsync(files.house, '')).scene; if (this.dead) return;
    const tx = await Promise.all(map.chunks.map(c => new T.TextureLoader().loadAsync(files.light[c])));
    this.skins = tx.map(t => { t.flipY = false; t.channel = 1; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return surface(s => this.slice(s as never), { lightMap: t, lightMapIntensity: 2.5 }); });
    const glow = this.cutaway(new T.MeshBasicMaterial({ vertexColors: true }));
    room.traverse(o => { const k = o as T.Mesh; if (!k.isMesh) return; const i = map.chunks.findIndex(c => o.name === c || o.name.startsWith(c + '_') || o.parent?.name === c); k.material = (k.material as T.Material).name === 'glow' ? glow : this.skins[Math.max(0, i)]; k.receiveShadow = true; this.walls.push(k); });
    // Clean white tops where the walls are cut.
    const top = this.topM, g = new T.Group(); map.solids.forEach(([x, y, hx, hy]) => { if (Math.min(hx, hy) !== .11) return; const q = new T.Mesh(new T.BoxGeometry(hx * 2 + .06, .03, hy * 2 + .06), top); q.position.set(x, CUT + .005, -y); g.add(q); });
    this.out = outside(this.r, this.scene, CUT);
    this.screen.width = 512; this.screen.height = 256; this.screenT = new T.CanvasTexture(this.screen); this.screenT.colorSpace = T.SRGBColorSpace; this.tv = new T.Mesh(new T.PlaneGeometry(1.72, .86), new T.MeshBasicMaterial({ map: this.screenT, toneMapped: false })); this.tv.position.set(-8.2, 1.02, -1.98); this.tv.rotation.y = PI; this.tv.visible = false;
    const frame = new T.Mesh(new T.BoxGeometry(1.84, .98, .05), mat(0x17171c)); frame.position.set(0, 0, -.035); this.tv.add(frame);
    this.scene.add(room, g, this.tv); await Promise.all(people.map((p, i) => this.join(p, i))); if (this.dead) return; this.me = this.actors[0]; this.follow = this.me;
    this.last = performance.now(); this.raf = requestAnimationFrame(t => this.frame(t));
  }
  private cutaway<M extends T.Material>(m: M): M {
    m.onBeforeCompile = s => this.slice(s as never);
    m.customProgramCacheKey = () => 'cut'; return m;
  }
  private slice(s: { uniforms: Record<string, unknown>; vertexShader: string; fragmentShader: string }) { s.uniforms.uW = { value: WHOLE.map(w => new T.Vector4(...w)) }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=(modelMatrix*vec4(transformed,1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vP;uniform vec4 uW[${WHOLE.length}];`).replace('#include <clipping_planes_fragment>', `if(vP.y>${CUT}){bool ok=false;if(vP.y<2.3)for(int i=0;i<${WHOLE.length};i++){vec2 d=abs(vP.xz-uW[i].xy);if(d.x<uW[i].z&&d.y<uW[i].w)ok=true;}if(!ok)discard;}`);
  }
  async join(p: { id: string; name: string; look: Look; bot: boolean }, i: number) {
    const m = new Mylo3D(this.model, p.look); await m.ready; const at: V2 = [{ x: -7.3, z: -3.6 }, { x: 1, z: -2.4 }, { x: -5.9, z: -6.1 }, { x: 3, z: 0 }][i] ?? { x: 0, z: 0 };
    const a: Actor = { id: p.id, name: p.name, m, x: at.x, z: at.z, y: 0, yaw: 0, v: 0, vx: 0, vz: 0, step: 0, aim: rest(), now: rest(), bend: new T.Vector2(), bv: new T.Vector2(), path: [], queue: [], job: null, stage: 'free', t: 0, from: [0, 0, 0, 0], blink: 1 + Math.random() * 3, idle: 0, bored: 2 + i * 2.5, fidget: '', prop: null, say: '', sayT: 0, hop: 0, bot: p.bot, foot: 0, reach: 0 };
    this.actors.push(a); this.scene.add(m.g); return a;
  }

  /* ── Finding a way ─────────────────────────────────────────────────── */
  private hit(x: number, z: number): [number, number] {
    for (let n = 0; n < 2; n++) for (const [sx, sy, hx, hy, round] of map.solids) { const dx = x - sx, dz = z + sy; if (round) { const d = Math.hypot(dx, dz), R = hx + FAT; if (d < R && d > 1e-4) { x = sx + dx / d * R; z = -sy + dz / d * R; } } else { const px = hx + FAT - Math.abs(dx), pz = hy + FAT - Math.abs(dz); if (px > 0 && pz > 0) { if (px < pz) x = sx + Math.sign(dx || 1) * (hx + FAT); else z = -sy + Math.sign(dz || 1) * (hy + FAT); } } }
    return [x, z];
  }
  private paint() { const [hx, hz] = map.half; this.open = new Uint8Array(this.gw * this.gh); for (let j = 0; j < this.gh; j++) for (let i = 0; i < this.gw; i++) { const x = -hx + (i + .5) * GRID, z = -hz + (j + .5) * GRID, [a, b] = this.hit(x, z); this.open[j * this.gw + i] = Math.hypot(a - x, b - z) < .02 ? 1 : 0; } }
  private cell(x: number, z: number) { const [hx, hz] = map.half, i = clamp(Math.floor((x + hx) / GRID), 0, this.gw - 1), j = clamp(Math.floor((z + hz) / GRID), 0, this.gh - 1); let best = -1, d = 1e9; for (let r = 0; r < 7 && best < 0; r++) for (let v = -r; v <= r; v++) for (let u = -r; u <= r; u++) { const a = i + u, b = j + v; if (a < 0 || b < 0 || a >= this.gw || b >= this.gh || !this.open[b * this.gw + a]) continue; const q = u * u + v * v; if (q < d) { d = q; best = b * this.gw + a; } } return best; }
  private clear(a: V2, b: V2) { const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / .12); for (let i = 1; i < n; i++) { const x = a.x + (b.x - a.x) * i / n, z = a.z + (b.z - a.z) * i / n, [p, q] = this.hit(x, z); if (Math.hypot(p - x, q - z) > .04) return false; } return true; }
  route(a: V2, b: V2): V2[] {
    const W = this.gw, from = this.cell(a.x, a.z), to = this.cell(b.x, b.z), N = W * this.gh; if (from < 0 || to < 0) return [b]; if (this.clear(a, b)) return [b];
    const cost = new Float32Array(N).fill(1e9), back = new Int32Array(N).fill(-1), heap: [number, number][] = [[0, from]], tx = to % W, tz = to / W | 0; cost[from] = 0;
    const put = (v: [number, number]) => { let i = heap.push(v) - 1; while (i) { const p = i - 1 >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } }, get = () => { const t = heap[0], l = heap.pop()!; if (heap.length) { heap[0] = l; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return t; };
    while (heap.length) { const c = get()[1]; if (c === to) break; const x = c % W, z = c / W | 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { if (!u && !v) continue; const p = x + u, q = z + v; if (p < 0 || q < 0 || p >= W || q >= this.gh) continue; const n = q * W + p; if (!this.open[n] || (u && v && (!this.open[z * W + p] || !this.open[q * W + x]))) continue; const g = cost[c] + (u && v ? 1.414 : 1); if (g < cost[n] - 1e-3) { cost[n] = g; back[n] = c; put([g + Math.hypot(p - tx, q - tz), n]); } } }
    if (back[to] < 0 && to !== from) return []; const [hx, hz] = map.half, all: V2[] = []; for (let c = to; c >= 0; c = back[c]) all.push({ x: -hx + (c % W + .5) * GRID, z: -hz + ((c / W | 0) + .5) * GRID }); all.push(a); all.reverse(); all.push(b);
    const out: V2[] = []; let i = 0; while (i < all.length - 1) { let j = Math.min(all.length - 1, i + 30); while (j > i + 1 && !this.clear(all[i], all[j])) j--; out.push(all[j]); i = j; } return out;
  }

  /* ── Telling a Mylo what to do ─────────────────────────────────────── */
  order(a: Actor, j: Job, add = false) { if (!add) { a.queue = []; this.stop(a); } if (a.queue.length < 4) a.queue.push(j); a.bored = 7 + Math.random() * 8; this.h.busy(a); }
  /* Finish what is happening: get up first if sitting or lying down. */
  stop(a: Actor) { if (a.stage === 'do' || a.stage === 'in') { if (a.job?.at) { a.stage = 'out'; a.t = 0; a.from = [a.x, a.y, a.z, a.yaw]; } else this.end(a); } else if (a.stage === 'walk' || a.stage === 'turn') { a.path = []; this.end(a); } }
  private end(a: Actor) { const j = a.job; if (a.prop) { a.prop.removeFromParent(); a.prop = null; } if (a === this.me && j?.act?.pose === 'mirror') this.h.dress(false); if (j?.act?.pose === 'bath') this.foam.clear(); if (a === this.me && (j?.act?.pose === 'dance' || j?.act?.pose === 'piano')) this.h.sound('quiet'); if (a === this.me && j?.act?.app) this.h.app(''); a.job = null; a.stage = 'free'; a.t = 0; a.aim = rest(); a.idle = 0; this.h.busy(a); }
  private begin(a: Actor) {
    const j = a.job = a.queue.shift()!; a.t = 0; a.idle = 0; a.fidget = '';
    if (j.friend) { const f = j.friend; this.stop(f); f.queue = []; f.bored = 12; const d = Math.hypot(a.x - f.x, a.z - f.z) || 1, r = j.act!.pose === 'hug' ? .47 : j.act!.pose === 'five' ? .62 : .95; let sx = f.x + (a.x - f.x) / d * r, sz = f.z + (a.z - f.z) / d * r; [sx, sz] = this.hit(sx, sz); j.to = { x: sx, z: sz }; }
    const to = j.to ?? (j.stand ? { x: j.stand[0], z: j.stand[1] } : { x: j.act!.stand[0], z: j.act!.stand[1] }); a.path = this.route(a, to); a.stage = 'walk'; this.h.busy(a);
  }
  talk(a: Actor, s: string, secs = 3.2) { a.say = s; a.sayT = secs; }
  use(a: Actor, thing: Thing, act: Act, add = false) {
    if (act.pose === 'film') { this.film(true); return; }
    if (act.id === 'eat' && act.all) { this.actors.slice(0, 3).forEach((p, i) => this.order(p, { act, thing, stand: CHAIRS[i].stand, at: CHAIRS[i].at, yaw: CHAIRS[i].yaw }, false)); return; }
    this.order(a, { act, thing, at: act.at, yaw: act.yaw }, add);
  }
  /* Two people at one thing: chess across the table, or books on the sofa. */
  together(kind: 'chess' | 'reads', f: Actor, swap = false) {
    if (this.filming) this.film(false); this.see(this.me); const t = THINGS.find(x => x.id === (kind === 'chess' ? 'table' : 'sofa'))!, [a, b] = swap ? [f, this.me] : [this.me, f];
    const act = (who: Actor): Act => kind === 'chess' ? { id: 'chess', label: 'Chess', icon: 'chess', pose: 'play', stand: [0, 0], yaw: 0, app: who === this.me ? 'chess' : undefined } : { id: 'reads', label: 'Reading', icon: 'book', pose: 'read', stand: [0, 0], yaw: 0, prop: 'book', app: who === this.me ? 'reads' : undefined };
    if (kind === 'chess') { this.setBoard(); this.order(a, { act: act(a), thing: t, stand: CHAIRS[0].stand, at: CHAIRS[0].at, yaw: CHAIRS[0].yaw }); this.order(b, { act: act(b), thing: t, stand: CHAIRS[2].stand, at: CHAIRS[2].at, yaw: CHAIRS[2].yaw }); }
    else [a, b].forEach((p, i) => this.order(p, { act: act(p), thing: t, stand: [SEATS[i][0], -6.45], at: SEATS[i], yaw: 0 }));
  }
  alone(kind: 'reads') { if (this.filming) this.film(false); this.see(this.me); this.order(this.me, { act: { id: kind, label: 'Reading', icon: 'book', pose: 'read', stand: [0, 0], yaw: 0, prop: 'book', app: kind }, thing: THINGS[0], stand: [SEATS[0][0], -6.45], at: SEATS[0], yaw: 0 }); }
  setBoard() { if (this.board) return; this.board = new Board3D(); this.board.g.position.set(.4, this.topAt(.4, -4.2) + .012, -4.2); this.scene.add(this.board.g); }
  film(on: boolean) {
    if (on === this.filming) return; this.filming = on; const act = THINGS[0].acts[2];
    if (on) { this.actors.slice(0, 3).forEach((p, i) => this.order(p, { act, thing: THINGS[0], stand: [SEATS[i][0], -6.45], at: SEATS[i], yaw: 0 })); this.wantNight = 1; this.tv.visible = true; this.whole = false; this.follow = null; this.tx = -8.2; this.tz = -4.9; this.az = PI - .32; this.el = .44; this.dist = this.cam.aspect > 1 ? 10 : 14.5; }
    else { this.actors.forEach(p => { if (p.job?.act?.pose === 'film') this.stop(p); }); this.wantNight = 0; this.tv.visible = false; this.follow = this.me; this.az = -.35; this.el = .6; this.dist = 8.5; }
    this.h.film(on);
  }
  with(f: Actor, pose: Pose, add = false) { this.order(this.me, { friend: f, act: { id: pose, label: '', icon: '', pose, stand: [0, 0], yaw: 0, secs: pose === 'dance' ? 12 : pose === 'talk' ? 7 : 3.2 } }, add); }
  emote(pose: Pose) { const a = this.me; if (a.stage === 'free' || a.stage === 'walk' || a.stage === 'turn') this.order(a, { to: { x: a.x, z: a.z }, act: { id: pose, label: '', icon: '', pose, stand: [0, 0], yaw: 0, secs: pose === 'dance' ? 10 : 2.4 }, yaw: this.c.az }); else if (pose === 'wave') this.talk(a, 'Hey!'); }
  get free() { return this.actors; }

  /* ── Tapping ───────────────────────────────────────────────────────── */
  pick(px: number, py: number): { kind: 'friend'; a: Actor } | { kind: 'thing'; t: Thing } | { kind: 'floor'; x: number; z: number } | null {
    const b = this.canvas.getBoundingClientRect(), v = new T.Vector2((px - b.left) / b.width * 2 - 1, 1 - (py - b.top) / b.height * 2);
    let near: Actor | null = null, nd = 44; for (const a of this.actors) { const s = this.spot(a.x, a.y + .45, a.z), d = Math.hypot(s.x - px + b.left, s.y - py + b.top); if (d < nd) { nd = d; near = a; } } if (near) return { kind: 'friend', a: near };
    this.ray.setFromCamera(v, this.cam); const hit = this.ray.intersectObjects(this.walls, false).find(h => h.point.y < CUT); let p = hit?.point; if (!p) { const q = new T.Vector3(); if (!this.ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), 0), q)) return null; p = q; }
    let best: Thing | null = null, bd = .35; for (const t of THINGS) { const d = Math.hypot(Math.max(0, Math.abs(p.x - t.x) - t.hx), Math.max(0, Math.abs(p.z - t.z) - t.hz)) + (p.y < .06 ? .2 : 0); if (d < bd) { bd = d; best = t; } } if (best) return { kind: 'thing', t: best };
    if (Math.abs(p.x) > 12.9 || Math.abs(p.z) > 9.9) return null; const [x, z] = this.hit(p.x, p.z); return { kind: 'floor', x, z };
  }
  walkTo(x: number, z: number) { this.ring.position.set(x, .03, z); this.pin = 1; this.ring.visible = true; if (this.filming) this.film(false); this.order(this.me, { to: { x, z } }); }
  spot(x: number, y: number, z: number) { const v = new T.Vector3(x, y, z).project(this.cam); return { x: (v.x + 1) / 2 * this.canvas.clientWidth, y: (1 - v.y) / 2 * this.canvas.clientHeight, on: v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1 }; }
  turn(dx: number, dy: number) { this.az -= dx * .006; this.el = clamp(this.el + dy * .004, .26, 1.35); this.touched = this.time; }
  zoom(k: number) { this.dist = clamp(this.dist * k, 4.5, 44); if (this.dist < 30) this.whole = false; }
  pan(dx: number, dy: number) { const k = this.c.d * .0012, s = Math.sin(this.c.az), c = Math.cos(this.c.az); this.follow = null; this.tx = clamp(this.tx - (dx * c + dy * s) * k, -13, 13); this.tz = clamp(this.tz - (dy * c - dx * s) * k, -10, 10); }
  see(a: Actor | null) { this.whole = !a; this.follow = a; if (a) this.dist = Math.min(this.dist, 8.5); }

  /* Where the top of the furniture is, so a seat is never guessed. */
  private tops = new Map<string, number>();
  private topAt(x: number, z: number) { const k = `${x.toFixed(2)},${z.toFixed(2)}`; if (this.tops.has(k)) return this.tops.get(k)!; this.ray.set(new T.Vector3(x, CUT - .02, z), new T.Vector3(0, -1, 0)); const h = this.ray.intersectObjects(this.walls, false)[0], y = h ? Math.max(0, h.point.y) : 0; this.tops.set(k, y); return y; }

  /* ── Every frame ───────────────────────────────────────────────────── */
  private frame(t: number) {
    if (this.dead) return; this.raf = requestAnimationFrame(q => this.frame(q)); const raw = (t - this.last) / 1000, dt = Math.min(.05, raw); this.last = t; if (raw > 0) { this.slow = this.slow * .97 + raw * .03; if (!this.low && this.time > 5 && this.slow > .034) { this.low = true; this.size(); } }
    this.step(dt); this.board?.step(dt); this.r.render(this.scene, this.cam); this.h.bar(dt);
  }
  step(dt: number) {
    this.time += dt; this.drive(dt); for (const a of this.actors) this.live(a, dt); this.look(dt); this.puff(dt);
    if (this.pin > 0) { this.pin -= dt * 1.3; const k = 1 - this.pin; this.ring.scale.setScalar(.6 + k * .9); (this.ring.material as T.MeshBasicMaterial).opacity = Math.max(0, this.pin); if (this.pin <= 0) this.ring.visible = false; }
    this.night += (this.wantNight - this.night) * damp(1.6, dt); const n = this.night; this.skins.forEach(s => { s.lightMapIntensity = 2.5 - n * 2.16; s.envMapIntensity = .8 - n * .55; }); shared.uN.value = this.filming ? n * .22 : n; shared.uT.value = this.time; this.out.glow(n); this.topM.color.setRGB(1 - n * .78, 1 - n * .8, 1 - n * .8); this.scene.environmentIntensity = .3 - n * .24; this.hemi.intensity = 1.15 - n * .9; this.hemi.color.setRGB(1 - n * .42, 1 - n * .36, 1); this.sun.intensity = 1.8 - n * 1.68; this.lamp.intensity = this.filming ? n * 1 : n * 3.4; (this.scene.background as T.Color).setRGB(.5 - n * .492, .74 - n * .727, .93 - n * .895); shared.uSky.value.copy(this.scene.background as T.Color); const fog = this.scene.fog as T.Fog; fog.color.copy(this.scene.background as T.Color); fog.near = this.c.d + 16; fog.far = this.c.d + 62; for (const o of this.out.tall) { const ax = this.cam.position.x - this.c.x, az = this.cam.position.z - this.c.z, L = ax * ax + az * az || 1, t = clamp(((o.x - this.c.x) * ax + (o.z - this.c.z) * az) / L, 0, 1.15), d = Math.hypot(o.x - this.c.x - ax * t, o.z - this.c.z - az * t); o.o.visible = this.whole || t < .12 || d > o.r + .5; } this.actors.forEach(a => { a.m.lit = .2 - n * .1; });
    const f = this.follow ?? { x: this.tx, z: this.tz }; this.lamp.position.set(this.c.x, 2.4, this.c.z); this.sun.position.set(f.x + 4, 11, f.z + 5); this.sun.target.position.set(f.x, 0, f.z); if (this.filming) { this.show(); this.tvGlow.position.set(-8.2, 1.2, -3); this.tvGlow.intensity = 7 + Math.sin(this.time * 7) * 1.2 + Math.sin(this.time * 2.3) * 1.5; } else this.tvGlow.intensity = 0;
    const me = this.me, room = ROOM_AT.find(([, x, z, X, Z]) => me.x >= x && me.x < X && me.z >= z && me.z < Z)?.[0] ?? 'Hall'; if (room !== this.shownRoom) { this.shownRoom = room; this.h.room(room); }
  }
  /* Arrow keys or WASD, as seen from the camera. */
  private stick = { x: 0, z: 0 }; joy(x: number, z: number) { this.stick = { x, z }; }
  private drive(dt: number) {
    const k = this.keys, x = (k.has('arrowright') || k.has('d') ? 1 : 0) - (k.has('arrowleft') || k.has('a') ? 1 : 0) + this.stick.x, z = (k.has('arrowdown') || k.has('s') ? 1 : 0) - (k.has('arrowup') || k.has('w') ? 1 : 0) + this.stick.z, n = Math.hypot(x, z); if (n < .15) return;
    const a = this.me; if (this.filming) this.film(false); if (a.stage !== 'free' && a.stage !== 'out') { a.queue = []; this.stop(a); } if (a.stage !== 'free') return; this.follow = a; this.whole = false; const s = Math.sin(this.c.az), c = Math.cos(this.c.az), dx = (x * c + z * s) / n, dz = (z * c - x * s) / n; this.steer(a, dx, dz, Math.min(1, n) * 1.9, dt); a.idle = 0;
  }
  /* Turning takes time and so does stopping, so he leans and curves. */
  private steer(a: Actor, dx: number, dz: number, want: number, dt: number) {
    const d = wrap(Math.atan2(dx, dz) - a.yaw), turn = clamp(d * 9, -7.5, 7.5); a.yaw = wrap(a.yaw + turn * dt); const sp = want * Math.max(.06, Math.cos(clamp(d, -1.5, 1.5))); a.v += clamp(sp - a.v, -6 * dt, 4.2 * dt); a.aim.roll = clamp(-turn * a.v * .022, -.2, .2);
    const nx = a.x + Math.sin(a.yaw) * a.v * dt, nz = a.z + Math.cos(a.yaw) * a.v * dt; [a.x, a.z] = this.hit(nx, nz);
    for (const o of this.actors) if (o !== a && o.stage !== 'do') { const ex = a.x - o.x, ez = a.z - o.z, q = Math.hypot(ex, ez); if (q < .55 && q > .01) { const p = (.55 - q) * .5; a.x += ex / q * p + ez / q * p * .8; a.z += ez / q * p - ex / q * p * .8; } }
  }
  private live(a: Actor, dt: number) {
    a.t += dt; const pv = a.v, py = a.yaw; if (a.sayT > 0) a.sayT -= dt;
    if (a.stage === 'free') {
      a.aim = rest(); a.idle += dt; if (!(a === this.me && (this.keys.size || this.stick.x || this.stick.z))) a.v = Math.max(0, a.v - 7 * dt);
      if (a.queue.length) this.begin(a); else if (a.bot && !this.filming && (a.bored -= dt) < 0) this.choose(a); else this.fidget(a);
    } else if (a.stage === 'walk') {
      a.aim = rest(); const p = a.path[0];
      if (!p) { a.v = Math.max(0, a.v - 8 * dt); a.stage = 'turn'; a.t = 0; }
      else { let left = Math.hypot(p.x - a.x, p.z - a.z); const last = a.path.length === 1; for (let i = 1; i < a.path.length; i++) left += Math.hypot(a.path[i].x - a.path[i - 1].x, a.path[i].z - a.path[i - 1].z); const d = Math.hypot(p.x - a.x, p.z - a.z); this.steer(a, (p.x - a.x) / (d || 1), (p.z - a.z) / (d || 1), Math.min(left > 6 ? 2.5 : 1.75, .25 + left * 2.4), dt); if (d < (last ? .09 : .3) || a.t > 25) a.path.shift(); }
    } else if (a.stage === 'turn') {
      a.aim = rest(); a.v = Math.max(0, a.v - 8 * dt); const j = a.job!; if (!j.act) { this.end(a); }
      else { const yaw = j.friend ? Math.atan2(j.friend.x - a.x, j.friend.z - a.z) : j.at ? Math.atan2(j.at[0] - a.x, j.at[1] - a.z) : j.yaw ?? j.act.yaw; a.yaw = mixA(a.yaw, yaw, damp(9, dt)); if (j.friend) { const f = j.friend; if (f.stage === 'free') { f.idle = 0; f.bored = 9; f.fidget = ''; f.yaw = mixA(f.yaw, wrap(yaw + PI), damp(9, dt)); } } if (Math.abs(wrap(yaw - a.yaw)) < .08 && a.t > .18) { a.t = 0; if (j.at) { a.stage = 'in'; a.from = [a.x, a.y, a.z, a.yaw]; this.h.sound('hop'); } else this.start(a); } }
    } else if (a.stage === 'in' || a.stage === 'out') {
      const j = a.job!, out = a.stage === 'out', at = out ? (j.stand ?? j.act!.stand) : j.at!, lift = out ? 0 : this.height(j), k = Math.min(1, a.t / .5), e = k * k * (3 - 2 * k), yaw = out ? Math.atan2(at[0] - a.from[0], at[1] - a.from[2]) : j.yaw ?? j.act!.yaw;
      if (!out) a.aim = this.pose(a, j.act!.pose, 0); else { a.aim = rest(); } a.x = a.from[0] + (at[0] - a.from[0]) * e; a.z = a.from[2] + (at[1] - a.from[2]) * e; a.y = a.from[1] + (lift - a.from[1]) * e + Math.sin(k * PI) * .34; a.yaw = mixA(a.from[3], yaw, e); a.aim.rz = a.aim.lz = 1.1 * Math.sin(k * PI);
      if (k >= 1) { a.y = lift; a.bv.y += .9; a.hop = -.22; if (out) { a.y = 0; this.h.sound('land'); this.end(a); } else this.start(a); }
    } else if (a.stage === 'do') {
      const j = a.job!, act = j.act!; a.v = 0; a.aim = this.pose(a, act.pose, a.t); a.y = j.at ? this.height(j) : 0; a.yaw = j.friend || !j.at && j.to && j.yaw === undefined ? a.yaw : mixA(a.yaw, j.yaw ?? act.yaw, damp(8, dt));
      if (j.friend && j.friend.stage === 'free') { const f = j.friend; f.idle = 0; f.bored = 6; f.aim = this.pose(f, act.pose, a.t + .15); f.yaw = mixA(f.yaw, Math.atan2(a.x - f.x, a.z - f.z), damp(8, dt)); }
      const secs = act.secs ?? 1e9; if (a.t > secs || (a.queue.length && a.t > 1.2 && !act.secs)) { if (act.real && a === this.me) this.h.real(act.real); this.stop(a); }
    }
    this.show3d(a, dt, a.v - pv, wrap(a.yaw - py));
  }
  private height(j: Job) { const p = j.act!.pose, [x, z] = j.at!; if (p === 'bath') return .24; if (p === 'sleep' || p === 'jumpbed') return this.topAt(-10.9, 6.2); return this.topAt(x, z) + (p === 'nap' ? .0 : 0); }
  private start(a: Actor) {
    const j = a.job!, act = j.act!; a.stage = 'do'; a.t = 0; if (act.say && (a.bot ? Math.random() < .8 : true)) this.talk(a, act.say[Math.random() * act.say.length | 0]);
    if (a === this.me && !this.filming && this.time - this.touched > 5 && !act.app) { if (j.friend) { this.el = Math.max(this.el, .8); this.dist = Math.min(this.dist, 7); } const yaw = j.friend ? a.yaw : j.yaw ?? act.yaw, d = wrap(this.az - yaw); if (j.friend) this.az = yaw + Math.sign(d || 1) * 1.42; else if (j.at ? Math.abs(d) > 1.05 : Math.abs(d) < 1.35 || Math.abs(d) > 2.2) this.az = yaw + Math.sign(d || 1) * (j.at ? .85 : 1.8); }
    const k = act.pose === 'film' ? 'popcorn' : act.prop; if (k) { const two = k === 'weights'; a.prop = new T.Group(); const mk = (h: number) => { const g = prop(two ? 'weight' : k); g.name = 'held'; if (k === 'book' || k === 'bowl') { g.position.set(-.5, .02, .12); g.rotation.x = k === 'book' ? .75 : 1.1; } a.m.hands[h].add(g); a.prop!.userData[h] = g; }; mk(1); if (two) mk(0); const keep = a.prop; keep.removeFromParent = () => { [0, 1].forEach(h => (keep.userData[h] as T.Object3D | undefined)?.parent?.remove(keep.userData[h])); return keep; }; }
    if (act.pose === 'mirror' && a === this.me) this.h.dress(true); if (act.pose === 'dance') this.h.sound('beat'); if (act.pose === 'piano') this.h.sound('piano'); if (act.pose === 'bath') { this.foam.clear(); for (let i = 0; i < 46; i++) { const s = .05 + Math.random() * .09; mesh(this.foam, new T.SphereGeometry(s, 12, 8), mat(0xffffff, { roughness: .25, transparent: true, opacity: .93 }), -2.4 + (Math.random() - .5) * 2, .58 + Math.random() * .08, 9.28 + (Math.random() - .5) * .62); } }
    if (j.friend) { const s: Record<string, [string, string]> = { wave: ['Heyy', 'Hey you'], five: ['Up top', 'Yes!'], hug: ['Come here', 'Needed that'], dance: ['Copy me', 'Watch this'], talk: ['So, did you do it?', 'Day two. I’m trying'] }; const q = s[act.pose]; if (q) { this.talk(a, q[0], 2.6); setTimeout(() => !this.dead && this.talk(j.friend!, q[1], 2.8), 1100); } if (act.pose === 'five') setTimeout(() => this.h.sound('clap'), 900); }
    if (a === this.me && act.app) this.h.app(act.app);
    if (act.pose === 'read' && a === this.me) this.h.sound('open'); if (act.pose === 'warm') this.h.sound('fire'); if (act.pose === 'write' || act.pose === 'draw') this.h.sound('pencil'); if (act.pose === 'water' || act.pose === 'drink' || act.pose === 'bath') this.h.sound('drip');
    this.h.busy(a);
  }
  /* Friends live their own lives. */
  private choose(a: Actor) {
    a.bored = 5 + Math.random() * 9; const busy = new Set(this.actors.map(o => o.job?.thing?.id)); const list = THINGS.filter(t => !busy.has(t.id) && t.id !== 'dresser' && t.id !== 'tv'), near = list.sort((p, q) => Math.hypot(p.x - a.x, p.z - a.z) - Math.hypot(q.x - a.x, q.z - a.z)).slice(0, 9), t = near[Math.random() * near.length | 0]; if (!t) return;
    const acts = t.acts.filter(x => !x.all), act = acts[Math.random() * acts.length | 0]; if (act) this.order(a, { act: { ...act, secs: Math.min(act.secs ?? 12, 14) }, thing: t, at: act.at, yaw: act.yaw });
  }
  private fidget(a: Actor) {
    const s = a.idle, m = s % 9; a.aim = rest(); if (s < 2.5) return; const night = this.night > .5;
    if (m > 2.5 && m < 4.2) { a.aim.bx = Math.sin((m - 2.5) * 3.7) * .1; a.yaw += Math.sin((m - 2.5) * 3.7) * .006; } else if (m > 5.2 && m < 6.9) { const k = Math.sin((m - 5.2) / 1.7 * PI); a.aim.lz = a.aim.rz = k * 2.5; a.aim.sq = 1 + k * .09; a.aim.face = night ? 'sleep' : 'happy'; } else if (m > 7.6 && m < 8.6) a.aim.fr = Math.max(0, Math.sin((m - 7.6) * 19)) * .5;
  }

  /* ── How each thing looks. Arms: x swings forward, z lifts sideways ── */
  private pose(a: Actor, p: Pose, t: number): Aim {
    const o = rest(), s = Math.sin, b = t * PI * 2;
    const sit = () => { o.sq = .96; o.fl = o.fr = .8; o.lz = .25; o.rz = .25; };
    switch (p) {
      case 'play': sit(); { const k = Math.max(0, a.reach); a.reach = Math.max(0, a.reach - .016); o.rx = -.55 - Math.sin(Math.min(1, k) * PI) * 1.15; o.lx = -.5; o.bz = .06 + Math.sin(Math.min(1, k) * PI) * .1; o.bx = s(t * 1.1) * .03; o.face = k > 0 ? 'happy' : 'focused'; } break;
      case 'sit': sit(); o.bx = s(t * .9) * .03; o.fl = .8 + s(t * 3) * .25; o.fr = .8 - s(t * 3) * .25; o.face = t % 9 > 7 ? 'happy' : 'own'; break;
      case 'film': sit(); { const c = t % 5; o.rx = c < 1.1 ? -1.9 * s(c / 1.1 * PI) : -.5; o.face = t % 14 > 11.5 ? 'laugh' : t % 14 > 8 ? 'wow' : 'own'; o.y = t % 14 > 11.5 ? Math.abs(s(t * 9)) * .03 : 0; } break;
      case 'nap': case 'sleep': o.pitch = p === 'sleep' ? -1.38 : 0; o.roll = p === 'nap' ? .42 : 0; o.face = 'sleep'; o.sq = 1 + s(t * 1.5) * .035; o.y = p === 'sleep' ? .16 : 0; o.fl = o.fr = p === 'nap' ? .7 : 0; break;
      case 'read': if (a.job?.at) sit(); o.lx = o.rx = -1.15; o.lz = o.rz = -.18; o.bz = .07; o.face = 'focused'; o.bx = s(t * .8) * .02; if (t % 4 < .4) o.lx -= s(t % 4 / .4 * PI) * .5; break;
      case 'write': o.rx = -1.25 + s(t * 11) * .1; o.rz = s(t * 5) * .16; o.lx = -.9; o.bz = .09; o.face = 'focused'; break;
      case 'draw': o.rx = -1.9 + s(t * 4) * .32; o.rz = s(t * 6.3) * .3; o.bx = s(t * 3) * .05; o.face = 'happy'; o.y = .02 + Math.max(0, s(t * 2)) * .05; break;
      case 'cook': { const c = t % 2.6, f = c < .7 ? s(c / .7 * PI) : 0; o.rx = -1.25 - f * .5; o.lz = .5; o.bx = s(t * 2.4) * .05; o.face = f ? 'wow' : 'happy'; const e = (a.prop?.userData[1] as T.Object3D | undefined)?.getObjectByName('egg'); if (e) { e.position.y = .05 + f * .75; e.rotation.x = f ? c / .7 * PI * 2 : 0; } } break;
      case 'drink': { const c = clamp((t - .5) / .6, 0, 1) * clamp((5.6 - t) / .5, 0, 1); o.rx = -.9 - c * 1.35; o.rz = -.3 * c; o.bz = -.13 * c; o.face = t > 5.4 ? 'happy' : c > .5 ? 'blink' : 'own'; } break;
      case 'eat': if (a.job?.at) sit(); { const c = t % 1.5; o.rx = -.9 - Math.max(0, s(c / 1.5 * PI * 2)) * 1.25; o.rz = -.25; o.sq = 1 + (c > .8 ? s(t * 22) * .018 : 0); o.face = c > .7 ? 'happy' : 'own'; } break;
      case 'bath': o.lz = o.rz = .9 + s(t * 1.7) * .25; o.bx = s(t * 1.2) * .06; o.face = t % 8 > 5 ? 'blink' : 'happy'; o.y = s(t * 1.6) * .025; break;
      case 'brush': o.rx = -1.95 + s(t * 20) * .09; o.rz = -.35; o.bx = s(t * 20) * .018; o.face = 'laugh'; break;
      case 'piano': sit(); o.fl = o.fr = .4; o.lx = -1.1 + s(t * 7) * .22; o.rx = -1.1 - s(t * 9.3) * .22; o.lz = o.rz = -.05; o.bx = s(t * 1.9) * .11; o.bz = s(t * 3.8) * .03; o.face = t % 6 > 3 ? 'blink' : 'happy'; break;
      case 'train': { const c = s(t * 4.2); o.lx = o.rx = -.5 - (c * .5 + .5) * .6; o.lz = o.rz = .3 + (c * .5 + .5) * 2.1; o.y = 0; o.sq = .93 + (c * .5 + .5) * .1; o.face = c > 0 ? 'focused' : 'own'; } break;
      case 'hug': o.lx = o.rx = -1.45; o.lz = o.rz = -.42 + s(t * 2) * .05; o.bz = .14; o.bx = s(t * 2.1) * .07; o.face = 'love'; break;
      case 'spin': { const c = t % 2; o.rx = -1.4; o.rz = c < .4 ? 1.2 - c * 4 : -.4; o.face = 'wow'; } break;
      case 'water': o.rx = -1.3 + clamp(t, 0, .8) * .25; o.rz = .1; o.bz = .07; o.face = 'happy'; if (Math.random() < .5) this.drop(a); break;
      case 'warm': o.lx = o.rx = -1.3; o.lz = o.rz = s(t * 7) * .06; o.bx = s(t * 1.3) * .04; o.face = t % 5 > 2.5 ? 'blink' : 'happy'; break;
      case 'wash': o.rx = -1.35 + s(t * 7) * .22; o.rz = s(t * 3.5) * .55; o.bx = s(t * 3.5) * .09; o.lz = .2; o.face = 'happy'; if (Math.random() < .07) this.bubble(a); break;
      case 'fix': { const c = t % .62; o.rx = c < .3 ? -2.3 * c / .3 : -2.3 + (c - .3) / .1 * 1.3 > -1 ? -1 : -2.3 + (c - .3) / .1 * 1.3; o.lx = -1; o.bz = .07; o.face = 'focused'; if (c < .02) this.h.sound('knock', .3); } break;
      case 'build': o.lx = -1.2 + s(t * 3) * .4; o.rx = -1.2 - s(t * 3) * .4; o.bz = .13; o.sq = .94; o.face = t % 4 > 3 ? 'wow' : 'focused'; break;
      case 'jumpbed': { const c = t * 1.5 % 1; o.y = s(c * PI) * .75; o.sq = c < .12 || c > .9 ? .82 : 1.06; o.lz = o.rz = .4 + s(c * PI) * 2; o.fl = o.fr = s(c * PI) * .7; o.face = 'laugh'; o.roll = s(t * 4.7) * .1; } break;
      case 'dance': { const bar = Math.floor(t / 3.6) % 4, q = t * 2.15 * PI, up = Math.abs(s(q)); o.y = up * .07; o.sq = 1.04 - (1 - up) * .09; o.face = bar % 2 ? 'laugh' : 'happy'; if (bar === 0) { o.bx = s(q) * .2; o.lz = 1.2 + s(q) * .9; o.rz = 1.2 - s(q) * .9; } else if (bar === 1) { o.roll = s(q) * .2; o.lz = o.rz = 2.4; o.lx = s(q * 2) * .5; o.rx = -s(q * 2) * .5; } else if (bar === 2) { a.yaw += .11; o.lz = o.rz = 1.5; } else { o.lx = s(q) * 1.3; o.rx = -s(q) * 1.3; o.bz = s(q * 2) * .09; o.fl = Math.max(0, s(q)) * .6; o.fr = Math.max(0, -s(q)) * .6; } } break;
      case 'wave': o.rz = 2.45 + s(t * 11) * .36; o.bx = -.07; o.face = 'happy'; o.y = Math.abs(s(t * 5.5)) * .03; break;
      case 'five': { const c = clamp(t / .5, 0, 1), h = t > .9 && t < 1.1; o.rx = -c * 2.5; o.rz = -.1; o.bz = h ? .18 : 0; o.y = t > .6 && t < 1.2 ? s((t - .6) / .6 * PI) * .16 : 0; o.face = t > .9 ? 'laugh' : 'happy'; } break;
      case 'talk': { const me = a === this.me, mine = Math.floor(t / 1.3) % 2 === (me ? 0 : 1); o.rx = mine ? -.8 + s(t * 6) * .4 : 0; o.lx = mine ? -.5 - s(t * 5) * .3 : 0; o.bx = mine ? s(t * 4) * .05 : 0; o.bz = mine ? 0 : s(t * 5) * .035 + .03; o.face = mine ? 'happy' : 'own'; } break;
      case 'mirror': o.bx = s(t * 1.3) * .05; o.face = 'happy'; o.lz = o.rz = .25 + Math.max(0, s(t * .9)) * .35; break;
      default: void b;
    }
    return o;
  }
  /* Blend towards the pose, and let the jelly body catch up by itself. */
  private show3d(a: Actor, dt: number, dv: number, dy: number) {
    const k = damp(13, dt), n = a.now, g = a.aim; (['y', 'pitch', 'roll', 'sq', 'lx', 'lz', 'rx', 'rz', 'fl', 'fr', 'bx', 'bz'] as const).forEach(q => { n[q] += (g[q] - n[q]) * k; }); const w = Math.min(1, a.v / 1.2);
    a.step += a.v * dt * 5.6; const s = Math.sin(a.step), m = a.m, f = Math.floor(a.step / PI); if (f !== a.foot) { a.foot = f; if (w > .3) { if (a === this.me) this.h.sound('step', .5 + w * .4); if (a.v > 2) this.dust(a); } }
    const tx = clamp(-dy / Math.max(dt, .001) * a.v * .02, -.16, .16) + n.bx, tz = clamp(-dv / Math.max(dt, .001) * .024, -.2, .2) + n.bz + w * .05; if (!this.calm) { a.bv.x += ((tx - a.bend.x) * 190 - a.bv.x * 12) * dt; a.bv.y += ((tz - a.bend.y) * 190 - a.bv.y * 12) * dt; a.bend.x = clamp(a.bend.x + a.bv.x * dt, -.34, .34); a.bend.y = clamp(a.bend.y + a.bv.y * dt, -.34, .34); } else a.bend.set(tx, tz);
    a.hop += -a.hop * damp(9, dt); m.bend(a.bend.x, a.bend.y); const br = Math.sin(this.time * 2.1 + a.name.length) * .012, sq = clamp(n.sq + br + a.hop * .7 - Math.abs(Math.cos(a.step)) * .035 * w, .7, 1.25);
    m.g.position.set(a.x, a.y + n.y + Math.abs(s) * .045 * w, a.z); m.g.rotation.set(0, a.yaw, 0); m.inner.rotation.set(n.pitch, 0, n.roll + s * .045 * w); m.inner.scale.set(.5 / Math.sqrt(sq), .5 * sq, .5 / Math.sqrt(sq)); m.inner.position.y = n.pitch < -.3 ? .12 : 0;
    const L = m.part('MainH'), R = m.part('MainH.001'), F = m.part('Maine.010'), G = m.part('Maine.011'); L.rotation.set(n.lx + s * .75 * w, 0, -n.lz - w * .12); R.rotation.set(n.rx - s * .75 * w, 0, n.rz + w * .12);
    F.position.set(-.23, .15 + Math.max(0, -Math.cos(a.step)) * .13 * w + n.fl * .1, -.02 + s * .2 * w + n.fl * .36); G.position.set(.24, .15 + Math.max(0, Math.cos(a.step)) * .13 * w + n.fr * .1, -.02 - s * .2 * w + n.fr * .36); F.rotation.x = -n.fl * .9 - s * .5 * w; G.rotation.x = -n.fr * .9 + s * .5 * w;
    a.blink -= dt; if (a.blink < -.13) a.blink = 1.6 + Math.random() * 3.4; m.face(a.blink < 0 && g.face !== 'sleep' && g.face !== 'laugh' ? 'blink' : g.face);
  }
  private look(dt: number) {
    const f = this.follow, wide = this.cam.aspect > 1; let x = this.tx, z = this.tz, d = this.dist, el = this.el, az = this.az; if (f) { x = this.tx = f.x + Math.sin(f.yaw) * f.v * .35; z = this.tz = f.z + Math.cos(f.yaw) * f.v * .35; } if (this.whole) { x = 0; z = .6; d = wide ? Math.max(36, 50 / this.cam.aspect) : 78 ; el = 1.02; if (!wide) { d = 24 / 2 / (Math.tan(20 * PI / 180) * this.cam.aspect); az = -PI / 2 + .12; } }
    const k = damp(this.whole ? 2.6 : 3.6, dt), c = this.c; c.az = mixA(c.az, az, damp(4, dt)); c.el += (el - c.el) * k; c.d += (d - c.d) * k; c.x += (x - c.x) * damp(5, dt); c.z += (z - c.z) * damp(5, dt); c.y += ((this.whole ? 0 : this.eye) - c.y) * k;
    this.cam.position.set(c.x + Math.sin(c.az) * Math.cos(c.el) * c.d, c.y + Math.sin(c.el) * c.d, c.z + Math.cos(c.az) * Math.cos(c.el) * c.d); this.cam.lookAt(c.x, c.y, c.z); this.insB += (this.insetB - this.insB) * k; this.insR += (this.insetR - this.insR) * k; const W = this.canvas.clientWidth || 1, H = this.canvas.clientHeight || 1; if (this.insB > 1 || this.insR > 1) this.cam.setViewOffset(W, H, this.insR / 2, this.insB / 2, W, H); else if (this.cam.view?.enabled) this.cam.clearViewOffset();
  }
  inset(b: number, r: number) { this.insetB = b; this.insetR = r; }
  snap() { const c = this.c; for (let i = 0; i < 400; i++) this.look(.05); void c; }
  get cameraAz() { return this.c.az; }
  /* Little puffs, drops and bubbles. */
  private bit(m: T.Mesh, x: number, y: number, z: number, v: T.Vector3, k: number) { m.position.set(x, y, z); this.scene.add(m); this.puffs.push({ m, t: 0, v, k }); }
  private dust(a: Actor) { this.bit(new T.Mesh(new T.SphereGeometry(.05, 8, 6), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .6 })), a.x, .05, a.z, new T.Vector3((Math.random() - .5) * .4, .25, (Math.random() - .5) * .4), 2.4); }
  private drop(a: Actor) { const s = Math.sin(a.yaw), c = Math.cos(a.yaw); this.bit(new T.Mesh(new T.SphereGeometry(.018, 6, 5), new T.MeshBasicMaterial({ color: 0x5fb0ff, transparent: true })), a.x + s * .62 + c * .2, .55, a.z + c * .62 - s * .2, new T.Vector3(s * .5, -.6, c * .5), 1.8); }
  private bubble(a: Actor) { const s = Math.sin(a.yaw), c = Math.cos(a.yaw); this.bit(new T.Mesh(new T.SphereGeometry(.03 + Math.random() * .05, 12, 8), new T.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: .6, roughness: .1 })), a.x + s * .5 + (Math.random() - .5) * .6, .7, a.z + c * .5, new T.Vector3((Math.random() - .5) * .3, .4, (Math.random() - .5) * .3), .8); }
  private puff(dt: number) { this.puffs = this.puffs.filter(p => { p.t += dt * p.k; p.m.position.addScaledVector(p.v, dt); (p.m.material as T.Material).opacity = Math.max(0, .7 * (1 - p.t)); if (p.t >= 1) { this.scene.remove(p.m); p.m.geometry.dispose(); (p.m.material as T.Material).dispose(); return false; } return true; }); }
  /* The film: a little paper boat crossing a sea at night. */
  private show() {
    const g = this.screen.getContext('2d')!, t = this.time, day = (Math.sin(t * .12) + 1) / 2, sky = g.createLinearGradient(0, 0, 0, 180); sky.addColorStop(0, `hsl(${228 - day * 200} 60% ${16 + day * 34}%)`); sky.addColorStop(1, `hsl(${18 + day * 14} 85% ${52 + day * 16}%)`); g.fillStyle = sky; g.fillRect(0, 0, 512, 256);
    g.fillStyle = '#fff3d6'; g.beginPath(); g.arc(360, 88 + day * 30, 30, 0, 7); g.fill(); [['#2a3a78', 150, .5, 16], ['#1e2d63', 172, .9, 20], ['#14214d', 196, 1.5, 24]].forEach(([c, y, v, h], i) => { if (i === 2) { const bx = 190 + Math.sin(t * .4) * 70, by = 176 + Math.sin(t * 1.7) * 7; g.save(); g.translate(bx, by); g.rotate(Math.sin(t * 1.7 + .6) * .12); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-44, 0); g.lineTo(44, 0); g.lineTo(26, 24); g.lineTo(-26, 24); g.fill(); g.fillStyle = '#ff8a5c'; g.beginPath(); g.moveTo(2, -6); g.lineTo(2, -66); g.lineTo(40, -6); g.fill(); g.restore(); } g.fillStyle = c as string; g.beginPath(); g.moveTo(0, 256); for (let x = 0; x <= 512; x += 16) g.lineTo(x, (y as number) + Math.sin(x * .02 + t * (v as number) * 1.6) * (h as number) * .5); g.lineTo(512, 256); g.fill(); });
    this.screenT.needsUpdate = true;
  }
  destroy() { this.dead = true; cancelAnimationFrame(this.raf); this.off.forEach(f => f()); this.r.dispose(); this.r.forceContextLoss(); }
}
