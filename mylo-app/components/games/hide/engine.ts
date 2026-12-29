import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { MAPS, type HideMap, type Spot } from './maps';

/* Hide and seek in 3D. One of you holds the torch, everyone else hides, and
   the light has to stay on somebody for a moment to catch them.
   The world is a Blender room with its light baked in; the torch is live and
   throws real shadows. This file has no React in it: the screen gives it a
   canvas and listens (Hooks), so the same game runs anywhere. */
export type Skin = 'white' | 'pink' | 'blue' | 'violet' | 'sunny' | 'mint' | 'coral';
export const SKINS: Record<Skin, number> = { white: 0xf4f4fa, pink: 0xff8fb4, blue: 0x5b93ff, violet: 0x9a7bff, sunny: 0xffc24d, mint: 0x57c99b, coral: 0xff7a62 };
export type Person = { id: string; name: string; skin: Skin };
export type Phase = 'ready' | 'hide' | 'seek' | 'end';
export type Snap = {
  phase: Phase; role: 'seek' | 'hide'; left: number; me: string; seeker: string;
  people: (Person & { found: boolean; out: number })[]; near: string | null; at: string | null; beam: number; seen: number; last: boolean; won: 'seek' | 'hide' | null;
  x: number; z: number; yaw: number; free: [number, number][]; hear: { side: number; k: number } | null; watching: string | null;
};
/* How a room plays together: anything that can pass small messages. */
export type Wire = { me: string; host: () => boolean; send: (type: string, data: unknown) => void; on: (f: (type: string, data: never, from: string) => void) => () => void };
export type Start = { map: HideMap['id']; seeker: string; people: Person[]; seed: number; bots: string[] };
type Hooks = { snap: (s: Snap) => void; say: (text: string) => void; loaded: (part: number) => void };
type Actor = Person & {
  bot: boolean; role: 'seek' | 'hide'; g: T.Group; parts: Record<string, T.Object3D>; x: number; z: number; y: number; yaw: number; speed: number; step: number;
  spot: Spot | null; path: { x: number; z: number }[]; then: (() => void) | null; found: boolean; out: number; lit: number; calm: number; jump: number; to?: { x: number; z: number; yaw: number }; peek: number; flat: number;
};
const HIDE_TIME = 25, SEEK_TIME = 210, TALL = 0.46, REACH = 5.4, CONE = 0.33, GRID = 0.25;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const rng = (s: number) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

export class HideGame {
  private r: T.WebGLRenderer; private scene = new T.Scene(); private cam = new T.PerspectiveCamera(62, 1, 0.05, 90);
  private loader = new GLTFLoader(); private world: T.Mesh[] = []; private room: T.Object3D | null = null; private body: T.Object3D | null = null; private kept = new Map<string, { room: T.Object3D; meshes: T.Mesh[] }>();
  private torch = new T.SpotLight(0xfff0d2, 0, 15, 0.44, 0.55, 1.0); private halo = new T.PointLight(0x9fb4ff, 0.5, 3.2, 1.6); private fill = new T.HemisphereLight(0xb9c6f5, 0x6a5f8c, 1.2); private beam: T.Mesh; 
  private actors: Actor[] = []; private map: HideMap = MAPS.house; private rand = Math.random;
  private phase: Phase = 'ready'; private clock = 0; private meId = 'me'; private yaw = 0; private pitch = -0.12; private stick = { x: 0, y: 0 }; private keys = new Set<string>();
  private raf = 0; private before = 0; private ray = new T.Raycaster(); private tick = 0; private snapAt = 0; private sentAt = 0; private won: Snap['won'] = null; private lastCall = false; private heard: Snap['hear'] = null; private heardAt = -9;
  private wire: Wire | null = null; private off: (() => void)[] = []; private ears: AudioContext | null = null; private quiet = false; private dead = false; private outs = 0; private low = false; private slow = 0;

  constructor(private canvas: HTMLCanvasElement, private base: string, private hooks: Hooks, private files: Record<string, string> = {}) {
    this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = T.PCFSoftShadowMap;
    this.r.toneMapping = T.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.12;
    this.loader.setMeshoptDecoder(MeshoptDecoder);
    this.torch.castShadow = true; this.torch.shadow.mapSize.set(1024, 1024); this.torch.shadow.camera.near = 0.12; this.torch.shadow.camera.far = 15; this.torch.shadow.bias = -0.0006; this.torch.shadow.normalBias = 0.02;
    const cone = new T.ConeGeometry(1, 1, 40, 1, true); cone.translate(0, -0.5, 0); cone.rotateX(-Math.PI / 2);
    this.beam = new T.Mesh(cone, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { p: { value: 0 } },
      vertexShader: 'varying float d;varying vec3 n;varying vec3 v;void main(){d=position.z;n=normalize(normalMatrix*normal);vec4 q=modelViewMatrix*vec4(position,1.);v=normalize(-q.xyz);gl_Position=projectionMatrix*q;}',
      fragmentShader: 'uniform float p;varying float d;varying vec3 n;varying vec3 v;void main(){float e=pow(abs(dot(normalize(n),normalize(v))),1.6);gl_FragColor=vec4(1.,.93,.78,p*e*pow(1.-clamp(d,0.,1.),1.7));}' }));
    this.beam.frustumCulled = false;
    this.scene.add(this.torch, this.torch.target, this.halo, this.fill, this.beam, this.cam);
    const add = (t: EventTarget, e: string, f: (x: never) => void) => { t.addEventListener(e, f as EventListener); this.off.push(() => t.removeEventListener(e, f as EventListener)); };
    add(window, 'resize', () => this.size()); add(window, 'orientationchange', () => setTimeout(() => this.size(), 250));
    const ro = new ResizeObserver(() => this.size()); ro.observe(canvas); this.off.push(() => ro.disconnect());
    add(window, 'keydown', (e: KeyboardEvent) => { this.keys.add(e.key.toLowerCase()); if (e.key === ' ' && this.phase !== 'ready') { e.preventDefault(); this.act(); } });
    add(window, 'keyup', (e: KeyboardEvent) => this.keys.delete(e.key.toLowerCase())); add(window, 'blur', () => this.keys.clear());
    add(document, 'visibilitychange', () => { this.before = 0; });
    this.size();
  }

  /* ── Loading ─────────────────────────────────────────────────────────── */
  /* Packed copies (the one-file version) come as data, which isn't fetched. */
  private async glb(f: string, on?: (e: ProgressEvent) => void) {
    const u = this.url(f); if (!u.startsWith('data:')) return (await this.loader.loadAsync(u, on)).scene;
    const raw = atob(u.slice(u.indexOf(',') + 1)), b = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) b[i] = raw.charCodeAt(i); return (await this.loader.parseAsync(b.buffer, '')).scene;
  }
  private url(f: string) { return this.files[f] ?? `${this.base}/${f}`; }
  async load(id: HideMap['id']) {
    const map = MAPS[id], had = this.kept.get(id), jobs = had ? 1 : map.chunks.length + 3; let done = 0, share = 0;
    const tell = () => this.hooks.loaded(Math.min(0.97, (done + share) / jobs)), step = <X,>(p: Promise<X>) => p.then(x => { done++; share = 0; tell(); return x; });
    const [body, room, ...lights] = await Promise.all([
      this.body ? null : step(this.glb('mylo.glb')),
      had ? null : step(this.glb(`${id}.glb`, e => { if (e.total) { share = 2 * Math.min(1, e.loaded / e.total); tell(); } })),
      ...(had ? [] : map.chunks.map(c => step(new T.TextureLoader().loadAsync(this.url(`${id}-${c}.webp`)))))
    ]);
    if (this.dead) return;
    if (body) this.body = body;
    if (this.room) this.scene.remove(this.room);
    if (room) {
      const meshes: T.Mesh[] = [], glow = new T.MeshBasicMaterial({ vertexColors: true });
      const skins = map.chunks.map((_, i) => { const t = lights[i]; t.flipY = false; t.channel = 1; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return new T.MeshLambertMaterial({ vertexColors: true, lightMap: t, lightMapIntensity: map.light, side: T.DoubleSide, shadowSide: T.DoubleSide }); });
      room.traverse(o => {
        const m = o as T.Mesh; if (!m.isMesh) return;
        const k = map.chunks.findIndex(c => o.name === c || o.name.startsWith(`${c}_`) || o.parent?.name === c), lamp = (m.material as T.Material).name === 'glow';
        m.material = lamp ? glow : skins[Math.max(0, k)]; m.receiveShadow = !lamp; m.castShadow = !lamp; meshes.push(m);
      });
      this.kept.set(id, { room, meshes });
      try { await this.r.compileAsync(room, this.cam, this.scene); } catch { /* it compiles on the first frame instead */ }
      if (this.dead) return;
    }
    const k = this.kept.get(id)!; if (this.map !== map || !this.walk0.length) { this.map = map; this.seenFrom.clear(); this.paint(); } this.room = k.room; this.world = k.meshes; this.scene.add(k.room);
    this.scene.background = map.open ? this.dusk : new T.Color(map.sky); this.scene.fog = new T.Fog(map.sky, map.far * 0.45, map.far); this.night.visible = map.open;
    this.hooks.loaded(1);
    if (!this.raf) this.raf = requestAnimationFrame(t => this.frame(t));
  }
  /* The outdoor sky: a gradient, a moon and stars. */
  private dusk = (() => { const c = document.createElement('canvas'); c.width = 4; c.height = 256; const g = c.getContext('2d')!, l = g.createLinearGradient(0, 0, 0, 256); l.addColorStop(0, '#0a1030'); l.addColorStop(0.32, '#1f2f70'); l.addColorStop(0.5, '#3d4f9c'); l.addColorStop(1, '#3d4f9c'); g.fillStyle = l; g.fillRect(0, 0, 4, 256); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; })();
  private night = (() => {
    const g = new T.Group(), n = 260, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = ((i * 0.5698403) % 1) * 6.2832, h = 0.1 + ((i * 0.7548777) % 1) * 0.87, r = Math.sqrt(1 - h * h); p.set([Math.cos(a) * r * 48, h * 48, Math.sin(a) * r * 48], i * 3); }
    const b = new T.BufferGeometry(); b.setAttribute('position', new T.BufferAttribute(p, 3)); const st = new T.Points(b, new T.PointsMaterial({ color: 0xdfe8ff, size: 2.2, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.8 }));
    const moon = new T.Mesh(new T.SphereGeometry(2.4, 32, 20), new T.MeshBasicMaterial({ color: 0xfff6df, fog: false })); moon.position.set(-17, 19, -38); g.add(st, moon); g.visible = false; this.scene.add(g); return g;
  })();

  /* ── Finding a way ───────────────────────────────────────────────────── */
  /* The floor as small squares: 1 where a Mylo fits. */
  private walk0 = new Uint8Array(0); private gw = 0; private gh = 0;
  private paint() {
    const [hx, hy] = this.map.half; this.gw = Math.floor((hx * 2) / GRID); this.gh = Math.floor((hy * 2) / GRID); this.walk0 = new Uint8Array(this.gw * this.gh);
    for (let j = 0; j < this.gh; j++) for (let i = 0; i < this.gw; i++) { const x = -hx + (i + 0.5) * GRID, z = -hy + (j + 0.5) * GRID, [a, b] = this.hit(x, z); this.walk0[j * this.gw + i] = Math.hypot(a - x, b - z) < 0.02 ? 1 : 0; }
  }
  private cell(x: number, z: number) {
    const [hx, hy] = this.map.half, i = Math.max(0, Math.min(this.gw - 1, Math.floor((x + hx) / GRID))), j = Math.max(0, Math.min(this.gh - 1, Math.floor((z + hy) / GRID))); let best = -1, d = 1e9;
    for (let r = 0; r < 5 && best < 0; r++) for (let v = -r; v <= r; v++) for (let u = -r; u <= r; u++) { const a = i + u, b = j + v; if (a < 0 || b < 0 || a >= this.gw || b >= this.gh || !this.walk0[b * this.gw + a]) continue; const q = u * u + v * v; if (q < d) { d = q; best = b * this.gw + a; } }
    return best;
  }
  private open(ax: number, az: number, bx: number, bz: number) { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.12); for (let i = 0; i <= n; i++) { const x = ax + ((bx - ax) * i) / n, z = az + ((bz - az) * i) / n, [p, q] = this.hit(x, z); if (Math.hypot(p - x, q - z) > 0.03) return false; } return true; }
  private route(ax: number, az: number, bx: number, bz: number): { x: number; z: number }[] {
    const W = this.gw, from = this.cell(ax, az), to = this.cell(bx, bz); if (from < 0 || to < 0) return [{ x: bx, z: bz }];
    const cost = new Float32Array(W * this.gh).fill(1e9), back = new Int32Array(W * this.gh).fill(-1), heap: [number, number][] = [[0, from]]; cost[from] = 0;
    const put = (v: [number, number]) => { let i = heap.push(v) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const get = () => { const t = heap[0], l = heap.pop()!; if (heap.length) { heap[0] = l; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c; } } return t; };
    const tx = to % W, tz = (to / W) | 0;
    while (heap.length) {
      const [, c] = get(); if (c === to) break; const x = c % W, z = (c / W) | 0;
      for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) {
        if (!u && !v) continue; const a = x + u, b = z + v; if (a < 0 || b < 0 || a >= W || b >= this.gh) continue; const n = b * W + a;
        if (!this.walk0[n] || (u && v && (!this.walk0[z * W + a] || !this.walk0[b * W + x]))) continue;
        const g = cost[c] + (u && v ? 1.414 : 1); if (g < cost[n] - 1e-3) { cost[n] = g; back[n] = c; put([g + Math.hypot(a - tx, b - tz), n]); }
      }
    }
    if (back[to] < 0 && to !== from) return [{ x: bx, z: bz }];
    const [hx, hy] = this.map.half, all: { x: number; z: number }[] = []; for (let c = to; c >= 0; c = back[c]) all.push({ x: -hx + ((c % W) + 0.5) * GRID, z: -hy + (((c / W) | 0) + 0.5) * GRID }); all.reverse(); all.push({ x: bx, z: bz });
    const out: { x: number; z: number }[] = []; let i = 0; while (i < all.length - 1) { let j = Math.min(all.length - 1, i + 24); while (j > i + 1 && !this.open(all[i].x, all[i].z, all[j].x, all[j].z)) j--; out.push(all[j]); i = j; } return out.length ? out : [{ x: bx, z: bz }];
  }
  /* What the little map draws. */
  plan() { return { half: this.map.half, solids: this.map.solids }; }

  private make(p: Person, bot: boolean, role: Actor['role']): Actor {
    const g = new T.Group(), inner = this.body!.clone(true), parts: Record<string, T.Object3D> = {};
    const skin = new T.MeshStandardMaterial({ color: SKINS[p.skin], roughness: 0.82, emissive: SKINS[p.skin], emissiveIntensity: p.id === this.meId ? 0.13 : 0.03 }), ink = new T.MeshStandardMaterial({ color: 0x17171d, roughness: 0.35 }), shine = new T.MeshBasicMaterial({ color: 0xffffff }), cheek = new T.MeshStandardMaterial({ color: 0xff9d9a, roughness: 0.9 });
    inner.traverse(o => {
      parts[o.name] = o; const m = o as T.Mesh; if (!m.isMesh) return;
      const n = o.name.replace(/\D/g, '').replace(/^0+/, '');
      m.material = /^MainBody/.test(o.name) ? skin : /^Main(fr|sm)/.test(o.name) ? ink : /^Maine/.test(o.name) ? (n === '' || n === '3' ? ink : ['1', '2', '4', '5'].includes(n) ? shine : n === '6' || n === '7' ? cheek : skin) : skin;
      m.castShadow = true; m.receiveShadow = true;
      if (/^Mainfr/.test(o.name)) o.visible = false;
    });
    // The bar between the eyes, as on every Mylo.
    const bar = new T.Mesh(new T.CylinderGeometry(0.009, 0.009, 0.37, 8), ink); bar.rotation.z = Math.PI / 2; bar.position.set(0, 0.665, 0.487); parts.MainP?.add(bar);
    if (role === 'seek') {
      const t = new T.Group(); t.name = 'torch';
      const tube = new T.Mesh(new T.CylinderGeometry(0.045, 0.045, 0.3, 16), new T.MeshStandardMaterial({ color: 0x30323d, roughness: 0.4, metalness: 0.5 })); tube.rotation.x = Math.PI / 2;
      const head = new T.Mesh(new T.CylinderGeometry(0.085, 0.05, 0.12, 20), new T.MeshStandardMaterial({ color: 0xf5a524, roughness: 0.45 })); head.rotation.x = Math.PI / 2; head.position.z = 0.2;
      const lens = new T.Mesh(new T.CircleGeometry(0.076, 20), new T.MeshBasicMaterial({ color: 0xfff6dc })); lens.position.z = 0.262;
      t.add(tube, head, lens); t.position.set(-0.6, 0.62, 0.32); inner.add(t); parts.torch = t;
      tube.castShadow = head.castShadow = false;
    }
    inner.scale.setScalar(TALL); g.add(inner); parts.inner = inner; this.scene.add(g);
    return { ...p, bot, role, g, parts, x: this.map.start[0], z: -this.map.start[1], y: 0, yaw: 0, speed: 0, step: 0, spot: null, path: [], then: null, found: false, out: 0, lit: 0, calm: 3 + this.rand() * 5, jump: 0, peek: 0, flat: 1 };
  }

  /* ── A round ─────────────────────────────────────────────────────────── */
  async start(s: Start, me: string, wire: Wire | null = null) {
    await this.load(s.map); if (this.dead) return;
    this.actors.forEach(a => this.scene.remove(a.g)); this.actors = [];
    this.rand = rng(s.seed); this.meId = me; this.wire = wire; this.won = null; this.lastCall = false; this.outs = 0; this.keys.clear(); this.stick = { x: 0, y: 0 };
    if (wire) { this.unwire?.(); this.unwire = wire.on((t, d, from) => this.hear(t, d, from)); }
    for (const p of s.people) this.actors.push(this.make(p, s.bots.includes(p.id), p.id === s.seeker ? 'seek' : 'hide'));
    this.actors.forEach((a, i) => { const t = (i / this.actors.length) * Math.PI * 2; a.x += Math.sin(t) * 0.7; a.z += Math.cos(t) * 0.7; a.yaw = t; });
    const mine = this.me; this.yaw = mine.role === 'seek' ? 0 : mine.yaw; this.pitch = -0.1; this.heard = null;
    this.phase = 'hide'; this.clock = mine.role === 'seek' && !wire ? 8 : HIDE_TIME;
    this.bots(a => { if (a.role === 'hide') this.pick(a, this.rand() * 0.8); });
    this.push(true);
  }
  private unwire: (() => void) | null = null;
  private get me() { return this.actors.find(a => a.id === this.meId)!; }
  private get seeker() { return this.actors.find(a => a.role === 'seek')!; }
  /* Whoever starts the round thinks for the bots. */
  private bots(f: (a: Actor) => void) { if (!this.wire || this.wire.host()) this.actors.filter(a => a.bot).forEach(f); }
  private free() { const used = new Set(this.actors.filter(a => a.spot && !a.found).map(a => a.spot!.id)); return this.map.spots.filter(s => !used.has(s.id)); }
  private pick(a: Actor, wait = 0) {
    const l = this.free(); if (!l.length) return; const s = l[Math.floor(this.rand() * l.length)];
    setTimeout(() => { if (!this.dead && this.actors.includes(a) && !a.found) this.goHide(a, s); }, wait * 1000);
  }
  private goHide(a: Actor, s: Spot) {
    const from = a.spot; a.spot = s; a.flat = 1;
    const ax = from ? from.out[0] : a.x, az = from ? -from.out[1] : a.z;
    a.path = [...(from ? [{ x: ax, z: az }] : []), ...this.route(ax, az, s.out[0], -s.out[1]), { x: s.x, z: -s.y }];
    a.then = () => { this.settle(a, s); };
  }
  private settle(a: Actor, s: Spot) { a.x = s.x; a.z = -s.y; a.y = s.z ?? 0; a.yaw = s.face; a.flat = s.flat ? 0.45 : 1; a.speed = 0; a.spot = s; a.calm = 9 + this.rand() * 16; }

  /* The one button: hide here, or come out and move. */
  act() {
    const m = this.actors.length ? this.me : null; if (!m || m.role !== 'hide' || m.found || (this.phase !== 'hide' && this.phase !== 'seek')) return;
    if (m.spot) { const s = m.spot; m.spot = null; m.flat = 1; m.y = 0; m.x = s.out[0]; m.z = -s.out[1]; this.wire?.send('spot', { id: null, x: m.x, z: m.z }); }
    else { const s = this.near(m); if (s) { this.settle(m, s); this.yaw = Math.atan2(s.out[0] - s.x, s.y - s.out[1]); this.beep(520, 0.07, 0.05); this.wire?.send('spot', { id: s.id }); } }
    this.push(true);
  }
  private near(a: Actor) { let best: Spot | null = null, d = 1.15; for (const s of this.free()) { const q = Math.min(Math.hypot(a.x - s.out[0], a.z + s.out[1]), Math.hypot(a.x - s.x, a.z + s.y)); if (q < d) { d = q; best = s; } } return best; }

  private catch(a: Actor, tell = true) {
    if (a.found) return;
    a.found = true; a.out = ++this.outs; a.spot = null; a.path = []; a.flat = 1; a.jump = 1; a.y = 0;
    this.beep(660, 0.12, 0.1); this.beep(880, 0.14, 0.1, 0.1); this.beep(1175, 0.2, 0.1, 0.2); navigator.vibrate?.([30, 40, 60]);
    this.hooks.say(a.id === this.meId ? 'You were found' : this.seeker.id === this.meId ? `You found ${a.name}` : `${a.name} was found`);
    if (tell) this.wire?.send('got', { id: a.id });
    const left = this.actors.filter(x => x.role === 'hide' && !x.found);
    if (!left.length) this.finish('seek');
    else if (left.length === 1 && !this.lastCall && this.actors.length > 2) { this.lastCall = true; this.clock = Math.min(this.clock, 30); setTimeout(() => this.hooks.say(left[0].id === this.meId ? 'You are the last one hiding' : `${left[0].name} is the last one`), 1500); }
    this.push(true);
  }
  private finish(w: 'seek' | 'hide', tell = true) { if (this.phase === 'end') return; this.phase = 'end'; this.won = w; this.clock = 0; if (tell) this.wire?.send('end', { w }); const good = (w === 'seek') === (this.me.role === 'seek'); [523, 659, 784, good ? 1047 : 622].forEach((f, i) => this.beep(f, 0.22, 0.09, i * 0.13)); this.push(true); }

  /* ── Playing with a room ─────────────────────────────────────────────── */
  private hear(t: string, d: never, from: string) {
    const v = d as Record<string, never>; const a = this.actors.find(x => x.id === (t === 'bot' ? v.id : from)); if (!a && t !== 'got' && t !== 'end') return;
    if (t === 'at' || t === 'bot') { a!.to = { x: v.x, z: v.z, yaw: v.w }; if (a!.role === 'seek') a!.peek = v.p; }
    else if (t === 'spot') { const s = this.map.spots.find(q => q.id === v.id); if (s) this.settle(a!, s); else { a!.spot = null; a!.flat = 1; a!.y = 0; a!.x = v.x; a!.z = v.z; } a!.to = undefined; }
    else if (t === 'got') { const x = this.actors.find(q => q.id === v.id); if (x) this.catch(x, false); }
    else if (t === 'end') this.finish(v.w, false);
  }
  leave(id: string) { const a = this.actors.find(x => x.id === id); if (!a || this.phase === 'end') return; this.hooks.say(`${a.name} left`); if (a.role === 'seek') this.finish('hide'); else if (!a.found) this.catch(a, false); }

  /* ── Looking around ──────────────────────────────────────────────────── */
  held = false;
  move(x: number, y: number) { this.stick = { x, y }; }
  look(dx: number, dy: number) { this.yaw = wrap(this.yaw - dx * 0.0052); this.pitch = Math.max(-0.75, Math.min(0.5, this.pitch - dy * 0.0042)); }
  mute(v: boolean) { this.quiet = v; }
  wakeSound() { try { this.ears ??= new AudioContext(); void this.ears.resume(); } catch { /* no sound here */ } }
  private beep(f: number, len: number, vol: number, wait = 0, pan = 0, slide = 1) {
    const c = this.ears; if (!c || this.quiet) return; const t = c.currentTime + wait, o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner();
    o.type = 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * slide, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0005, t + len); p.pan.value = pan; o.connect(g).connect(p).connect(c.destination); o.start(t); o.stop(t + len + 0.03);
  }
  /* A giggle comes from where somebody hides, louder when you are near. */
  private giggle(a: Actor) {
    const m = this.me, dx = a.x - m.x, dz = a.z - m.z, d = Math.hypot(dx, dz), side = Math.sin(wrap(Math.atan2(dx, dz) - this.yaw)), v = Math.max(0.012, 0.09 * (1 - d / 14));
    if (m.role === 'seek' && d < 13) { this.heard = { side: Math.max(-1, Math.min(1, -side)), k: Math.max(0.25, 1 - d / 13) }; this.heardAt = this.tick; }
    [0, 0.11, 0.2, 0.3].forEach((w, i) => this.beep(780 + (i % 2) * 170 + a.name.length * 12, 0.09, v, w, Math.max(-1, Math.min(1, -side)), 1.25)); a.peek = 1;
  }

  /* ── Every frame ─────────────────────────────────────────────────────── */
  private hit(x: number, z: number) {
    const R = 0.21, [hx, hy] = this.map.half; x = Math.max(-hx + R, Math.min(hx - R, x)); z = Math.max(-hy + R, Math.min(hy - R, z));
    for (const [sx, sy, w, h, round] of this.map.solids) {
      const cz = -sy;
      if (round) { const d = Math.hypot(x - sx, z - cz), m = w + R; if (d < m && d > 1e-4) { x = sx + ((x - sx) / d) * m; z = cz + ((z - cz) / d) * m; } continue; }
      const nx = Math.max(sx - w, Math.min(sx + w, x)), nz = Math.max(cz - h, Math.min(cz + h, z)), dx = x - nx, dz = z - nz, d = Math.hypot(dx, dz);
      if (d >= R) continue;
      if (d > 1e-4) { x = nx + (dx / d) * R; z = nz + (dz / d) * R; }
      else { const px = w + R - Math.abs(x - sx), pz = h + R - Math.abs(z - cz); if (px < pz) x = sx + Math.sign(x - sx || 1) * (w + R); else z = cz + Math.sign(z - cz || 1) * (h + R); }
    }
    return [x, z] as const;
  }
  private clear(from: T.Vector3, to: T.Vector3) { const d = to.clone().sub(from), n = d.length(); this.ray.set(from, d.normalize()); this.ray.far = n - 0.2; return n < 0.25 || !this.ray.intersectObjects(this.world, false).length; }
  private aim(a: Actor) { const y = a.id === this.meId ? this.yaw : a.yaw, p = a.id === this.meId ? this.pitch : a.peek; return new T.Vector3(Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)); }

  private walk(a: Actor, dt: number, sp: number) {
    const t = a.path[0]; if (!t) { a.speed = 0; return false; }
    const dx = t.x - a.x, dz = t.z - a.z, d = Math.hypot(dx, dz), s = sp * dt;
    a.yaw = wrap(a.yaw + wrap(Math.atan2(dx, dz) - a.yaw) * Math.min(1, dt * 9)); a.speed = sp;
    if (d <= s) { a.x = t.x; a.z = t.z; a.path.shift(); if (!a.path.length) { a.speed = 0; const f = a.then; a.then = null; f?.(); } }
    else { a.x += (dx / d) * s; a.z += (dz / d) * s; }
    return true;
  }
  /* The bot with the torch: walks from place to place, looks into each one. */
  private hunt = { spot: null as Spot | null, look: 0, seen: [] as string[] };
  private seekBot(a: Actor, dt: number) {
    if (this.walk(a, dt, 2.45)) { a.peek = -0.12 + Math.sin(this.tick * 2) * 0.05; return; }
    if (this.hunt.spot && this.hunt.look > 0) { const s = this.hunt.spot, w = Math.atan2(s.x - a.x, -s.y - a.z); a.yaw = wrap(a.yaw + wrap(w + Math.sin(this.tick * 2.2) * 0.22 - a.yaw) * dt * 6); a.peek = -0.22; this.hunt.look -= dt; return; }
    let l = this.map.spots.filter(s => !this.hunt.seen.includes(s.id)); if (!l.length) { this.hunt.seen = []; l = this.map.spots; }
    l = [...l].sort((p, q) => Math.hypot(p.out[0] - a.x, p.out[1] + a.z) - Math.hypot(q.out[0] - a.x, q.out[1] + a.z)).slice(0, 3);
    const s = l[Math.floor(Math.random() * l.length)]; this.hunt = { spot: s, look: 1.25, seen: [...this.hunt.seen, s.id] };
    a.path = this.route(a.x, a.z, s.out[0], -s.out[1]);
  }

  private frame(t: number) {
    if (this.dead) return; this.raf = requestAnimationFrame(x => this.frame(x));
    const dt = this.before ? Math.min(0.05, (t - this.before) / 1000) : 0.016; if (this.before && t - this.before > 34) this.slow++; else this.slow = Math.max(0, this.slow - 0.3); this.before = t; this.tick += dt;
    if (!this.low && this.slow > 45) { this.low = true; this.size(); this.torch.shadow.mapSize.set(512, 512); this.torch.shadow.map?.dispose(); this.torch.shadow.map = null; }
    if (this.actors.length) this.play(dt); else this.idle();
    this.r.render(this.scene, this.cam);
  }
  /* Behind the menu: a slow look round the room by torchlight. */
  private idle() {
    const k = this.tick * 0.09, [sx, sy] = this.map.start, r = this.map.open ? 6 : 1.1; this.cam.position.set(sx + Math.sin(k) * r, this.map.open ? 2.3 : 1.35, -sy + Math.cos(k) * r * (this.map.open ? 1 : 0.35)); const v = new T.Vector3(sx + Math.sin(k * 1.7) * 9, 0.5, -sy - Math.cos(k * 1.3) * 8); this.cam.lookAt(v);
    this.torch.position.copy(this.cam.position).add(new T.Vector3(0.2, -0.3, 0)); this.torch.target.position.lerp(v, 0.06); this.torch.intensity = 26; this.halo.intensity = 0; (this.beam.material as T.ShaderMaterial).uniforms.p.value = 0;
  }

  private play(dt: number) {
    const m = this.me, sk = this.seeker, host = !this.wire || this.wire.host();
    if (this.phase === 'hide' || this.phase === 'seek') {
      this.clock -= dt;
      if (this.clock <= 0) {
        if (this.phase === 'hide') {
          this.phase = 'seek'; this.clock = SEEK_TIME; this.hunt = { spot: null, look: 0, seen: [] };
          for (const a of this.actors) if (a.role === 'hide' && !a.spot && (a.id === this.meId || (a.bot && host))) { const s = this.near(a) ?? this.free()[0]; if (s) { a.path = []; this.settle(a, s); if (a.id === this.meId) this.yaw = Math.atan2(s.out[0] - s.x, s.y - s.out[1]); this.wire?.send(a.id === this.meId ? 'spot' : 'spot', { id: s.id }); } }
          this.hooks.say(m.role === 'seek' ? 'Go and find them' : 'Stay still. The torch is out'); this.beep(392, 0.25, 0.09); this.beep(587, 0.35, 0.09, 0.16);
        } else this.finish('hide');
        this.push(true);
      }
    }
    // Me
    const kx = (this.keys.has('d') ? 1 : 0) - (this.keys.has('a') ? 1 : 0), ky = (this.keys.has('w') || this.keys.has('arrowup') ? 1 : 0) - (this.keys.has('s') || this.keys.has('arrowdown') ? 1 : 0);
    if (this.keys.has('arrowleft') || this.keys.has('q')) this.yaw = wrap(this.yaw + dt * 2.2); if (this.keys.has('arrowright') || this.keys.has('e')) this.yaw = wrap(this.yaw - dt * 2.2);
    let sx = this.stick.x + kx, sy = this.stick.y + ky; const sl = Math.hypot(sx, sy); if (sl > 1) { sx /= sl; sy /= sl; }
    const canGo = !m.spot && !m.found && this.phase !== 'end' && !(m.role === 'seek' && this.phase === 'hide');
    if (canGo && sl > 0.08) {
      const sp = (m.role === 'seek' ? 2.6 : 2.9) * Math.min(1, sl), f = [Math.sin(this.yaw), Math.cos(this.yaw)], r = [-Math.cos(this.yaw), Math.sin(this.yaw)];
      const vx = f[0] * sy + r[0] * sx, vz = f[1] * sy + r[1] * sx; [m.x, m.z] = this.hit(m.x + vx * sp * dt, m.z + vz * sp * dt); m.speed = sp;
      const want = m.role === 'seek' ? this.yaw : Math.atan2(vx, vz); m.yaw = wrap(m.yaw + wrap(want - m.yaw) * Math.min(1, dt * 11));
    } else { m.speed = 0; if (!m.spot && m.role === 'seek') m.yaw = wrap(m.yaw + wrap(this.yaw - m.yaw) * Math.min(1, dt * 11)); }
    // Everyone else
    for (const a of this.actors) {
      if (a === m) continue;
      if (a.bot && host) {
        if (a.role === 'seek') { if (this.phase === 'seek') this.seekBot(a, dt); }
        else if (!a.found) {
          const going = this.walk(a, dt, this.phase === 'hide' ? (this.me.role === 'seek' ? 5 : 3.1) : 2);
          if (!going && this.phase === 'seek') {
            a.calm -= dt; if (a.calm < 0) { a.calm = 11 + Math.random() * 16; const far = Math.hypot(a.x - sk.x, a.z - sk.z) > 3.2, away = Math.abs(wrap(Math.atan2(a.x - sk.x, a.z - sk.z) - (sk === m ? this.yaw : sk.yaw))) > 1; if (far && away && Math.random() < 0.3) this.pick(a); else this.giggle(a); }
          }
        }
        if (this.wire && this.tick - this.sentAt > 0.1) this.wire.send('bot', { id: a.id, x: a.x, z: a.z, w: a.yaw, p: a.peek });
      } else if (a.to && !a.spot) { const d = Math.hypot(a.to.x - a.x, a.to.z - a.z); const k = Math.min(1, dt * 9); a.x += (a.to.x - a.x) * k; a.z += (a.to.z - a.z) * k; a.yaw = wrap(a.yaw + wrap(a.to.yaw - a.yaw) * k); a.speed = Math.min(2, d * 9); }
    }
    if (this.wire && this.tick - this.sentAt > 0.1) { this.sentAt = this.tick; if (!m.spot || m.role === 'seek') this.wire.send('at', { x: +m.x.toFixed(2), z: +m.z.toFixed(2), w: +(m.role === 'seek' ? this.yaw : m.yaw).toFixed(2), p: +this.pitch.toFixed(2) }); }

    // Found people wait together on the floor
    this.actors.filter(a => a.found).forEach((a, i) => { a.jump = Math.max(0, a.jump - dt * 0.8); if (a.jump < 0.4) { const w = (i / 6) * 6.28, tx = this.map.start[0] + Math.sin(w) * 0.75, tz = -this.map.start[1] + Math.cos(w) * 0.75; if (Math.hypot(tx - a.x, tz - a.z) > 4) { a.x = tx; a.z = tz; } a.x += (tx - a.x) * dt * 2.4; a.z += (tz - a.z) * dt * 2.4; a.speed = Math.min(2, Math.hypot(tx - a.x, tz - a.z) * 3); } });
    for (const a of this.actors) this.pose(a, dt);

    // Torch
    const dir = this.aim(sk), hand = new T.Vector3(sk.x - Math.cos(sk.yaw) * 0.24 + Math.sin(sk.yaw) * 0.22, 0.42, sk.z + Math.sin(sk.yaw) * 0.24 + Math.cos(sk.yaw) * 0.22), on = this.phase !== 'hide' || sk.bot === false;
    const lit = this.phase === 'hide' ? 0 : 1; this.torch.position.copy(hand); this.torch.target.position.copy(hand).addScaledVector(dir, 4); this.torch.intensity += ((on && lit ? 34 : 0) - this.torch.intensity) * Math.min(1, dt * 8);
    this.beam.position.copy(hand); this.beam.lookAt(this.torch.target.position); const len = 3.4; this.beam.scale.set(Math.tan(0.36) * len, Math.tan(0.36) * len, len); (this.beam.material as T.ShaderMaterial).uniforms.p.value = 0.085 * lit;
    this.halo.position.set(m.x, 1.0, m.z); this.halo.intensity = m.role === 'hide' ? 1 : 0.6; this.fill.intensity = (this.phase === 'hide' ? 1.5 : m.role === 'hide' ? 1.3 : 0.95) * (this.map.open ? 1.35 : 1);

    // Who is in the light. Only the seeker's own screen (or the bot's) decides.
    let best = 0; const judge = this.phase === 'seek' && (sk.id === this.meId || (sk.bot && host));
    if (this.phase === 'seek') for (const a of this.actors) {
      if (a.role !== 'hide' || a.found) continue;
      const v = new T.Vector3(a.x - hand.x, a.y + 0.33 - hand.y, a.z - hand.z), d = v.length(), ang = v.normalize().angleTo(dir); let see = false;
      if (d < REACH && ang < CONE + (d < 1.2 ? 0.25 : 0)) { const H = new T.Vector3(a.x, a.y + 0.62, a.z), B = new T.Vector3(a.x, a.y + 0.25, a.z); const by = a.spot && Math.hypot(sk.x - a.spot.out[0], sk.z + a.spot.out[1]) < 0.75; see = !!by || (d < 1.15 && this.clear(new T.Vector3(sk.x, 1.45, sk.z), new T.Vector3(a.x, 1.45, a.z))) || this.clear(hand, H) || this.clear(hand, B); }
      a.lit = Math.max(0, Math.min(1, a.lit + (see ? dt / (0.75 + d * 0.12) : -dt * 0.9))); best = Math.max(best, a.lit);
      if (see && a.lit > 0.25) a.peek = 1;
      if (judge && a.lit >= 1) this.catch(a);
    }
    // Heartbeat when the torch comes near you
    if (this.phase === 'seek' && m.role === 'hide' && !m.found) { const d = Math.hypot(sk.x - m.x, sk.z - m.z); if (d < 5.5 && this.tick - this.beatAt > 0.42 + d * 0.16) { this.beatAt = this.tick; this.beep(62, 0.12, 0.28, 0, 0, 0.7); this.beep(56, 0.1, 0.2, 0.14, 0, 0.7); } }

    // Camera: over the shoulder. Once you are out, you follow the torch.
    const w = m.found && this.phase === 'seek' && !sk.found ? sk : m; if (w !== m && !this.held) { this.yaw = wrap(this.yaw + wrap(sk.yaw - this.yaw) * Math.min(1, dt * 2.5)); }
    const back = 2.15, head = new T.Vector3(w.x, w.y + 0.74, w.z), y = this.yaw, p = m.spot ? Math.min(this.pitch, -0.12) : this.pitch;
    const out = new T.Vector3(-Math.sin(y) * Math.cos(p) * back - Math.cos(y) * 0.42, 0.4 - Math.sin(p) * back, -Math.cos(y) * Math.cos(p) * back + Math.sin(y) * 0.42), n = out.length();
    this.ray.set(head, out.clone().normalize()); this.ray.far = n; const h = this.ray.intersectObjects(this.world, false)[0]; const reach = h ? Math.max(0.42, h.distance - 0.14) : n; this.camD += (reach - this.camD) * Math.min(1, dt * (reach < this.camD ? 18 : 4));
    this.cam.position.copy(head).addScaledVector(out.normalize(), this.camD); const L = this.aim(m); if (m.spot) L.y = Math.sin(p); this.cam.lookAt(head.clone().addScaledVector(L, 3).add(new T.Vector3(0, 0.08, 0)));
    for (const a of this.actors) a.g.visible = true; w.g.visible = this.camD > 0.62;
    // Hiding: you look out through your own eyes.
    if (m.spot && !m.found) { const q = Math.min(0.24, Math.max(-0.4, this.pitch)), f = new T.Vector3(Math.sin(y) * Math.cos(q), Math.sin(q), Math.cos(y) * Math.cos(q)); const k = this.eyes(m.spot); this.cam.position.set(m.x + k[0], k[1] + Math.sin(this.tick * 1.6) * 0.008, m.z + k[2]); this.cam.lookAt(this.cam.position.clone().add(f)); m.g.visible = false; }
    if (this.tick - this.snapAt > 0.12) this.push(false, best);
  }
  private camD = 1.5; private beatAt = 0;

  /* Where you can see out from: your own height, or up and over what hides you. */
  private seenFrom = new Map<string, [number, number, number]>();
  private eyes(s: Spot): [number, number, number] {
    const id = `${this.map.id}-${s.id}`, had = this.seenFrom.get(id); if (had) return had;
    const base = new T.Vector3(s.x, 0, -s.y), to = new T.Vector3(s.out[0], 0, -s.out[1]), way = to.clone().sub(base).normalize(); let best: [number, number, number] = [way.x * 0.2, 1.2, way.z * 0.2], far = 0;
    for (const up of [0.42, 0.62, 0.85, 1.1, 1.35, 1.6]) for (const on of [0.18, 0.4, 0.75, 1.05]) {
      const e = base.clone().addScaledVector(way, on).setY((s.z ?? 0) + up); let sum = 0;
      for (const t of [-0.5, 0, 0.5]) { this.ray.set(e, way.clone().applyAxisAngle(new T.Vector3(0, 1, 0), t)); this.ray.far = 4; sum += this.ray.intersectObjects(this.world, false)[0]?.distance ?? 4; }
      sum -= up * 1.3 + on * 1.2; if (sum > far + 0.4) { far = sum; best = [way.x * on, (s.z ?? 0) + up, way.z * on]; }
    }
    this.seenFrom.set(id, best); return best;
  }

  private pose(a: Actor, dt: number) {
    a.step += a.speed * dt * 6.2; const s = Math.sin(a.step), w = Math.min(1, a.speed / 1.4), P = a.parts, sit = a.spot && a.speed === 0;
    a.g.position.set(a.x, a.y + Math.abs(Math.sin(a.step)) * 0.035 * w + Math.sin(Math.min(1, a.jump) * Math.PI) * 0.4, a.z); a.g.rotation.y = a.yaw; a.g.rotation.z = Math.sin(a.step) * 0.05 * w;
    a.peek = a.role === 'hide' ? Math.max(0, a.peek - dt * 1.6) : a.peek; const sc = 1 - (sit ? 0.07 : 0) + Math.sin(this.tick * 2.4 + a.name.length) * 0.012 + (a.role === 'hide' ? a.peek * 0.05 : 0); a.g.scale.set(1 / Math.sqrt(sc), sc, a.flat);
    const feet = [P.Maine010, P['Maine.010'], P.Maine011, P['Maine.011']].filter(Boolean); feet.forEach((f, i) => { const k = (i ? -1 : 1) * s * w; f.position.z = k * 0.17; f.position.y = 0.15 + Math.max(0, i ? -s : s) * 0.12 * w; });
    const L = P.MainH, R = P.MainH001 ?? P['MainH.001'];
    if (L) L.rotation.x = a.role === 'seek' ? -1.05 : s * 0.7 * w; if (R) { R.rotation.x = -s * 0.7 * w; R.rotation.z = a.found || a.jump > 0 ? 2.3 + Math.sin(this.tick * 9) * 0.35 : 0; }
    if (P.torch) P.torch.rotation.x = -(a.id === this.meId ? this.pitch : a.peek);
  }

  private push(now = false, beam = 0) {
    this.snapAt = this.tick; if (!this.actors.length) return; const m = this.me, n = m.role === 'hide' && !m.spot && !m.found ? this.near(m) : null;
    this.hooks.snap({ phase: this.phase, role: m.role, left: Math.max(0, Math.ceil(this.clock)), me: this.meId, seeker: this.seeker.id, people: this.actors.map(({ id, name, skin, found, out }) => ({ id, name, skin, found, out })), near: n?.name ?? null, at: m.spot?.name ?? null, beam: m.role === 'seek' ? beam : 0, seen: m.role === 'hide' ? m.lit : 0, last: this.lastCall, won: this.won,
      x: +m.x.toFixed(2), z: +m.z.toFixed(2), yaw: +this.yaw.toFixed(2), free: m.role === 'hide' && !m.found ? this.free().map(s => [s.x, -s.y] as [number, number]) : [], hear: this.tick - this.heardAt < 1.4 ? this.heard : null, watching: m.found && this.phase === 'seek' ? this.seeker.name : null });
    void now;
  }
  /* Leave the round and go back to the menu. */
  clearRound() { this.actors.forEach(a => this.scene.remove(a.g)); this.actors = []; this.phase = 'ready'; this.unwire?.(); this.unwire = null; this.wire = null; }
  private size() { const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight; this.r.setPixelRatio(Math.min(devicePixelRatio || 1, this.low ? 1 : 1.6)); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.fov = w > h ? 54 : 70; this.cam.updateProjectionMatrix(); }
  /* For tests. */
  skip(sec: number) { for (let i = 0; i < sec * 20 && this.phase !== 'end'; i++) { this.tick += 0.05; this.play(0.05); } }
  peek() { return { phase: this.phase, me: this.actors.length ? { x: this.me.x, z: this.me.z, yaw: this.yaw, spot: this.me.spot?.id } : null, all: this.actors.map(a => ({ id: a.id, x: a.x, z: a.z, spot: a.spot?.id, found: a.found, lit: a.lit })), fps: this.slow, info: this.r.info.render }; }
  set(x: number, z: number, yaw: number, pitch = -0.1) { this.me.x = x; this.me.z = z; this.yaw = yaw; this.pitch = pitch; }
  destroy() { this.dead = true; cancelAnimationFrame(this.raf); this.off.forEach(f => f()); this.unwire?.(); void this.ears?.close().catch(() => {}); this.r.dispose(); this.r.forceContextLoss(); }
}
