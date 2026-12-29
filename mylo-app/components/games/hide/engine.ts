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
  people: (Person & { found: boolean; out: number })[]; near: string | null; at: string | null; beam: number; seen: number; last: boolean; won: 'seek' | 'hide' | null; tilt: boolean;
};
/* How a room plays together: anything that can pass small messages. */
export type Wire = { me: string; host: () => boolean; send: (type: string, data: unknown) => void; on: (f: (type: string, data: never, from: string) => void) => () => void };
export type Start = { map: HideMap['id']; seeker: string; people: Person[]; seed: number; bots: string[] };
type Hooks = { snap: (s: Snap) => void; say: (text: string) => void; loaded: (part: number) => void };
type Actor = Person & {
  bot: boolean; role: 'seek' | 'hide'; g: T.Group; parts: Record<string, T.Object3D>; x: number; z: number; y: number; yaw: number; speed: number; step: number;
  spot: Spot | null; path: { x: number; z: number }[]; then: (() => void) | null; found: boolean; out: number; lit: number; calm: number; jump: number; to?: { x: number; z: number; yaw: number }; peek: number; flat: number;
};
const HIDE_TIME = 15, SEEK_TIME = 100, TALL = 0.46, REACH = 3.9, CONE = 0.33;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const rng = (s: number) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

export class HideGame {
  private r: T.WebGLRenderer; private scene = new T.Scene(); private cam = new T.PerspectiveCamera(62, 1, 0.05, 60);
  private loader = new GLTFLoader(); private world: T.Mesh[] = []; private room: T.Object3D | null = null; private body: T.Object3D | null = null; private kept = new Map<string, { room: T.Object3D; meshes: T.Mesh[] }>();
  private torch = new T.SpotLight(0xfff0d2, 0, 11, 0.44, 0.55, 1.15); private halo = new T.PointLight(0x9fb4ff, 0.5, 3.2, 1.6); private fill = new T.HemisphereLight(0x8fa6e8, 0x2a2438, 0.1); private beam: T.Mesh; private glows: T.PointLight[] = [];
  private actors: Actor[] = []; private map: HideMap = MAPS.bedroom; private rand = Math.random;
  private phase: Phase = 'ready'; private clock = 0; private meId = 'me'; private yaw = 0; private pitch = -0.12; private stick = { x: 0, y: 0 }; private keys = new Set<string>();
  private raf = 0; private before = 0; private ray = new T.Raycaster(); private tick = 0; private snapAt = 0; private sentAt = 0; private won: Snap['won'] = null; private lastCall = false; private tiltOn = false; private tilt0: { a: number; b: number } | null = null; private tiltYaw = 0; private tiltPitch = 0;
  private wire: Wire | null = null; private off: (() => void)[] = []; private ears: AudioContext | null = null; private quiet = false; private dead = false; private outs = 0; private low = false; private slow = 0;

  constructor(private canvas: HTMLCanvasElement, private base: string, private hooks: Hooks, private files: Record<string, string> = {}) {
    this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = T.PCFSoftShadowMap;
    this.r.toneMapping = T.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.12;
    this.loader.setMeshoptDecoder(MeshoptDecoder);
    this.torch.castShadow = true; this.torch.shadow.mapSize.set(1024, 1024); this.torch.shadow.camera.near = 0.12; this.torch.shadow.camera.far = 11; this.torch.shadow.bias = -0.0006; this.torch.shadow.normalBias = 0.02;
    const cone = new T.ConeGeometry(1, 1, 40, 1, true); cone.translate(0, -0.5, 0); cone.rotateX(-Math.PI / 2);
    this.beam = new T.Mesh(cone, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, uniforms: { p: { value: 0 } },
      vertexShader: 'varying float d;varying vec3 n;varying vec3 v;void main(){d=position.z;n=normalize(normalMatrix*normal);vec4 q=modelViewMatrix*vec4(position,1.);v=normalize(-q.xyz);gl_Position=projectionMatrix*q;}',
      fragmentShader: 'uniform float p;varying float d;varying vec3 n;varying vec3 v;void main(){float e=pow(abs(dot(normalize(n),normalize(v))),1.6);gl_FragColor=vec4(1.,.93,.78,p*e*pow(1.-clamp(d,0.,1.),1.7));}' }));
    this.beam.frustumCulled = false;
    this.scene.add(this.torch, this.torch.target, this.halo, this.fill, this.beam, this.cam);
    const add = (t: EventTarget, e: string, f: (x: never) => void) => { t.addEventListener(e, f as EventListener); this.off.push(() => t.removeEventListener(e, f as EventListener)); };
    add(window, 'resize', () => this.size()); add(window, 'orientationchange', () => { this.tilt0 = null; setTimeout(() => this.size(), 250); });
    add(window, 'keydown', (e: KeyboardEvent) => { this.keys.add(e.key.toLowerCase()); if (e.key === ' ' && this.phase !== 'ready') { e.preventDefault(); this.act(); } });
    add(window, 'keyup', (e: KeyboardEvent) => this.keys.delete(e.key.toLowerCase())); add(window, 'blur', () => this.keys.clear());
    add(window, 'deviceorientation', (e: DeviceOrientationEvent) => this.lean(e));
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
    const map = MAPS[id];
    const had = this.kept.get(id);
    const [body, room, light] = await Promise.all([
      this.body ? null : this.glb('mylo.glb'),
      had ? null : this.glb(`${id}.glb`, e => e.total && this.hooks.loaded(Math.min(0.9, e.loaded / e.total))),
      had ? null : new T.TextureLoader().loadAsync(this.url(`${id}.webp`))
    ]);
    if (this.dead) return;
    if (body) this.body = body;
    if (this.room) this.scene.remove(this.room);
    if (room && light) {
      light.flipY = false; light.channel = 1; light.colorSpace = T.SRGBColorSpace; light.anisotropy = 4;
      const meshes: T.Mesh[] = [];
      room.traverse(o => {
        const m = o as T.Mesh; if (!m.isMesh) return;
        const s = m.material as T.MeshStandardMaterial;
        s.lightMap = light; s.lightMapIntensity = map.light; s.side = T.DoubleSide; s.shadowSide = T.DoubleSide; s.envMapIntensity = 0;
        m.receiveShadow = true; m.castShadow = true; meshes.push(m);
      });
      this.kept.set(id, { room, meshes });
    }
    const k = this.kept.get(id)!; this.map = map; this.room = k.room; this.world = k.meshes; this.scene.add(k.room);
    this.scene.background = new T.Color(map.sky); this.scene.fog = new T.Fog(map.sky, 9, 26);
    this.glows.forEach(g => this.scene.remove(g));
    this.glows = map.glow.map(g => { const l = new T.PointLight(g.color, g.power, 5, 1.7); l.position.set(g.at[0], g.at[2], -g.at[1]); this.scene.add(l); return l; });
    this.hooks.loaded(1);
    if (!this.raf) this.raf = requestAnimationFrame(t => this.frame(t));
  }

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
    const mine = this.me; this.yaw = mine.role === 'seek' ? 0 : mine.yaw; this.pitch = -0.1; this.tilt0 = null;
    this.phase = 'hide'; this.clock = mine.role === 'seek' && !wire ? 6 : HIDE_TIME;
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
    a.path = [...(from ? [{ x: from.out[0], z: -from.out[1] }] : []), { x: this.map.start[0] + this.rand() - 0.5, z: -this.map.start[1] + this.rand() - 0.5 }, { x: s.out[0], z: -s.out[1] }, { x: s.x, z: -s.y }];
    a.then = () => { this.settle(a, s); };
  }
  private settle(a: Actor, s: Spot) { a.x = s.x; a.z = -s.y; a.y = s.z ?? 0; a.yaw = s.face; a.flat = s.flat ? 0.45 : 1; a.speed = 0; a.spot = s; a.calm = 7 + this.rand() * 12; }

  /* The one button: hide here, or come out and move. */
  act() {
    const m = this.actors.length ? this.me : null; if (!m || m.role !== 'hide' || m.found || (this.phase !== 'hide' && this.phase !== 'seek')) return;
    if (m.spot) { const s = m.spot; m.spot = null; m.flat = 1; m.y = 0; m.x = s.out[0]; m.z = -s.out[1]; this.wire?.send('spot', { id: null, x: m.x, z: m.z }); }
    else { const s = this.near(m); if (s) { this.settle(m, s); this.yaw = Math.atan2(s.out[0] - s.x, s.y - s.out[1]); this.beep(520, 0.07, 0.05); this.wire?.send('spot', { id: s.id }); } }
    this.push(true);
  }
  private near(a: Actor) { let best: Spot | null = null, d = 1.05; for (const s of this.free()) { const q = Math.min(Math.hypot(a.x - s.out[0], a.z + s.out[1]), Math.hypot(a.x - s.x, a.z + s.y)); if (q < d) { d = q; best = s; } } return best; }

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
  move(x: number, y: number) { this.stick = { x, y }; }
  look(dx: number, dy: number) { this.yaw = wrap(this.yaw - dx * 0.0052); this.pitch = Math.max(-0.75, Math.min(0.5, this.pitch - dy * 0.0042)); }
  async tilt(on: boolean) {
    if (on) {
      const D = (window as unknown as { DeviceOrientationEvent?: { requestPermission?: () => Promise<string> } }).DeviceOrientationEvent;
      try { if (D?.requestPermission && (await D.requestPermission()) !== 'granted') { this.hooks.say('Tilt is off. Drag to look instead'); return false; } } catch { this.hooks.say('Tilt is not allowed here. Drag to look'); return false; }
    }
    this.tiltOn = on; this.tilt0 = null; this.push(true); return on;
  }
  private lean(e: DeviceOrientationEvent) {
    if (!this.tiltOn || e.alpha == null || e.beta == null || e.gamma == null) return;
    const side = Math.abs((screen.orientation?.angle ?? 0) % 180) === 90;
    const a = -(e.alpha * Math.PI) / 180, b = ((side ? -Math.abs(e.gamma) + 90 : e.beta) * Math.PI) / 180;
    if (!this.tilt0) { this.tilt0 = { a, b }; this.tiltYaw = this.tiltPitch = 0; return; }
    const y = wrap(a - this.tilt0.a), p = wrap(b - this.tilt0.b);
    this.yaw = wrap(this.yaw - wrap(y - this.tiltYaw) * 1.5); this.pitch = Math.max(-0.75, Math.min(0.5, this.pitch + (p - this.tiltPitch) * 1.1)); this.tiltYaw = y; this.tiltPitch = p;
  }
  mute(v: boolean) { this.quiet = v; }
  wakeSound() { try { this.ears ??= new AudioContext(); void this.ears.resume(); } catch { /* no sound here */ } }
  private beep(f: number, len: number, vol: number, wait = 0, pan = 0, slide = 1) {
    const c = this.ears; if (!c || this.quiet) return; const t = c.currentTime + wait, o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner();
    o.type = 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * slide, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0005, t + len); p.pan.value = pan; o.connect(g).connect(p).connect(c.destination); o.start(t); o.stop(t + len + 0.03);
  }
  /* A giggle comes from where somebody hides, louder when you are near. */
  private giggle(a: Actor) {
    const m = this.me, dx = a.x - m.x, dz = a.z - m.z, d = Math.hypot(dx, dz), side = Math.sin(wrap(Math.atan2(dx, dz) - this.yaw)), v = Math.max(0.012, 0.09 * (1 - d / 8));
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
    if (this.walk(a, dt, 1.55)) { a.peek = -0.12 + Math.sin(this.tick * 2) * 0.05; return; }
    if (this.hunt.spot && this.hunt.look > 0) { const s = this.hunt.spot, w = Math.atan2(s.x - a.x, -s.y - a.z); a.yaw = wrap(a.yaw + wrap(w + Math.sin(this.tick * 2.2) * 0.22 - a.yaw) * dt * 6); a.peek = -0.22; this.hunt.look -= dt; return; }
    let l = this.map.spots.filter(s => !this.hunt.seen.includes(s.id)); if (!l.length) { this.hunt.seen = []; l = this.map.spots; }
    l = [...l].sort((p, q) => Math.hypot(p.out[0] - a.x, p.out[1] + a.z) - Math.hypot(q.out[0] - a.x, q.out[1] + a.z)).slice(0, 4);
    const s = l[Math.floor(Math.random() * l.length)]; this.hunt = { spot: s, look: 1.5, seen: [...this.hunt.seen, s.id] };
    a.path = [{ x: this.map.start[0] + (Math.random() - 0.5) * 0.8, z: -this.map.start[1] + (Math.random() - 0.5) * 0.8 }, { x: s.out[0], z: -s.out[1] }];
    if (Math.hypot(s.out[0] - a.x, s.out[1] + a.z) < 1.4) a.path.shift();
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
    const k = this.tick * 0.16, [w, h] = this.map.half; this.cam.position.set(Math.sin(k) * w * 0.35 - 0.3, 1.5, Math.cos(k) * h * 0.3); const v = new T.Vector3(Math.sin(k * 1.7) * w, 0.7, -Math.cos(k * 1.3) * h); this.cam.lookAt(v);
    this.torch.position.copy(this.cam.position).add(new T.Vector3(0.2, -0.3, 0)); this.torch.target.position.lerp(v, 0.06); this.torch.intensity = 20; this.halo.intensity = 0; (this.beam.material as T.ShaderMaterial).uniforms.p.value = 0;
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
      const sp = (m.role === 'seek' ? 1.75 : 1.95) * Math.min(1, sl), f = [Math.sin(this.yaw), Math.cos(this.yaw)], r = [-Math.cos(this.yaw), Math.sin(this.yaw)];
      const vx = f[0] * sy + r[0] * sx, vz = f[1] * sy + r[1] * sx; [m.x, m.z] = this.hit(m.x + vx * sp * dt, m.z + vz * sp * dt); m.speed = sp;
      const want = m.role === 'seek' ? this.yaw : Math.atan2(vx, vz); m.yaw = wrap(m.yaw + wrap(want - m.yaw) * Math.min(1, dt * 11));
    } else { m.speed = 0; if (!m.spot && m.role === 'seek') m.yaw = wrap(m.yaw + wrap(this.yaw - m.yaw) * Math.min(1, dt * 11)); }
    // Everyone else
    for (const a of this.actors) {
      if (a === m) continue;
      if (a.bot && host) {
        if (a.role === 'seek') { if (this.phase === 'seek') this.seekBot(a, dt); }
        else if (!a.found) {
          const going = this.walk(a, dt, this.phase === 'hide' ? 2.3 : 1.35);
          if (!going && this.phase === 'seek') {
            a.calm -= dt; if (a.calm < 0) { a.calm = 9 + Math.random() * 14; const far = Math.hypot(a.x - sk.x, a.z - sk.z) > 3.2, away = Math.abs(wrap(Math.atan2(a.x - sk.x, a.z - sk.z) - (sk === m ? this.yaw : sk.yaw))) > 1; if (far && away && Math.random() < 0.3) this.pick(a); else this.giggle(a); }
          }
        }
        if (this.wire && this.tick - this.sentAt > 0.1) this.wire.send('bot', { id: a.id, x: a.x, z: a.z, w: a.yaw, p: a.peek });
      } else if (a.to && !a.spot) { const d = Math.hypot(a.to.x - a.x, a.to.z - a.z); const k = Math.min(1, dt * 9); a.x += (a.to.x - a.x) * k; a.z += (a.to.z - a.z) * k; a.yaw = wrap(a.yaw + wrap(a.to.yaw - a.yaw) * k); a.speed = Math.min(2, d * 9); }
    }
    if (this.wire && this.tick - this.sentAt > 0.1) { this.sentAt = this.tick; if (!m.spot || m.role === 'seek') this.wire.send('at', { x: +m.x.toFixed(2), z: +m.z.toFixed(2), w: +(m.role === 'seek' ? this.yaw : m.yaw).toFixed(2), p: +this.pitch.toFixed(2) }); }

    // Found people wait together on the floor
    this.actors.filter(a => a.found).forEach((a, i) => { a.jump = Math.max(0, a.jump - dt * 0.8); if (a.jump < 0.4) { const w = (i / 6) * 6.28, tx = this.map.start[0] + Math.sin(w) * 0.75, tz = -this.map.start[1] + Math.cos(w) * 0.75; a.x += (tx - a.x) * dt * 2.4; a.z += (tz - a.z) * dt * 2.4; a.speed = Math.min(2, Math.hypot(tx - a.x, tz - a.z) * 3); } });
    for (const a of this.actors) this.pose(a, dt);

    // Torch
    const dir = this.aim(sk), hand = new T.Vector3(sk.x - Math.cos(sk.yaw) * 0.24 + Math.sin(sk.yaw) * 0.22, 0.42, sk.z + Math.sin(sk.yaw) * 0.24 + Math.cos(sk.yaw) * 0.22), on = this.phase !== 'hide' || sk.bot === false;
    const lit = this.phase === 'hide' ? 0 : 1; this.torch.position.copy(hand); this.torch.target.position.copy(hand).addScaledVector(dir, 4); this.torch.intensity += ((on && lit ? 24 : 0) - this.torch.intensity) * Math.min(1, dt * 8);
    this.beam.position.copy(hand); this.beam.lookAt(this.torch.target.position); const len = 2.6; this.beam.scale.set(Math.tan(0.36) * len, Math.tan(0.36) * len, len); (this.beam.material as T.ShaderMaterial).uniforms.p.value = 0.085 * lit;
    this.halo.position.set(m.x, 1.0, m.z); this.halo.intensity = m.role === 'hide' ? 0.9 : 0.5; this.fill.intensity = this.phase === 'hide' ? 0.55 : m.role === 'hide' ? 0.34 : 0.12;

    // Who is in the light. Only the seeker's own screen (or the bot's) decides.
    let best = 0; const judge = this.phase === 'seek' && (sk.id === this.meId || (sk.bot && host));
    if (this.phase === 'seek') for (const a of this.actors) {
      if (a.role !== 'hide' || a.found) continue;
      const v = new T.Vector3(a.x - hand.x, a.y + 0.33 - hand.y, a.z - hand.z), d = v.length(), ang = v.normalize().angleTo(dir); let see = false;
      if (d < REACH && ang < CONE + (d < 1.2 ? 0.25 : 0)) { const H = new T.Vector3(a.x, a.y + 0.62, a.z), B = new T.Vector3(a.x, a.y + 0.25, a.z); const by = a.spot && Math.hypot(sk.x - a.spot.out[0], sk.z + a.spot.out[1]) < 0.75; see = d < 1.15 || !!by || this.clear(hand, H) || this.clear(hand, B); }
      a.lit = Math.max(0, Math.min(1, a.lit + (see ? dt / (0.75 + d * 0.12) : -dt * 0.9))); best = Math.max(best, a.lit);
      if (see && a.lit > 0.25) a.peek = 1;
      if (judge && a.lit >= 1) this.catch(a);
    }
    // Heartbeat when the torch comes near you
    if (this.phase === 'seek' && m.role === 'hide' && !m.found) { const d = Math.hypot(sk.x - m.x, sk.z - m.z); if (d < 4 && this.tick - this.beatAt > 0.42 + d * 0.16) { this.beatAt = this.tick; this.beep(62, 0.12, 0.28, 0, 0, 0.7); this.beep(56, 0.1, 0.2, 0.14, 0, 0.7); } }

    // Camera: over the shoulder, or beside you while you hide
    const back = m.spot ? 2 : 2.05, head = new T.Vector3(m.x, m.y + 0.74, m.z), y = this.yaw, p = m.spot ? Math.min(this.pitch, -0.12) : this.pitch;
    const out = new T.Vector3(-Math.sin(y) * Math.cos(p) * back - Math.cos(y) * 0.42, 0.4 - Math.sin(p) * back, -Math.cos(y) * Math.cos(p) * back + Math.sin(y) * 0.42), n = out.length();
    this.ray.set(head, out.clone().normalize()); this.ray.far = n; const h = this.ray.intersectObjects(this.world, false)[0]; const reach = h ? Math.max(0.42, h.distance - 0.14) : n; this.camD += (reach - this.camD) * Math.min(1, dt * (reach < this.camD ? 18 : 4));
    this.cam.position.copy(head).addScaledVector(out.normalize(), this.camD); const L = this.aim(m); if (m.spot) L.y = Math.sin(p); this.cam.lookAt(head.clone().addScaledVector(L, 3).add(new T.Vector3(0, 0.08, 0)));
    m.g.visible = this.camD > 0.62;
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
    this.hooks.snap({ phase: this.phase, role: m.role, left: Math.max(0, Math.ceil(this.clock)), me: this.meId, seeker: this.seeker.id, people: this.actors.map(({ id, name, skin, found, out }) => ({ id, name, skin, found, out })), near: n?.name ?? null, at: m.spot?.name ?? null, beam: m.role === 'seek' ? beam : 0, seen: m.role === 'hide' ? m.lit : 0, last: this.lastCall, won: this.won, tilt: this.tiltOn });
    void now;
  }
  /* Leave the round and go back to the menu. */
  clearRound() { this.actors.forEach(a => this.scene.remove(a.g)); this.actors = []; this.phase = 'ready'; this.unwire?.(); this.unwire = null; this.wire = null; }
  private size() { const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight; this.r.setPixelRatio(Math.min(devicePixelRatio || 1, this.low ? 1 : 1.75)); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.fov = w > h ? 58 : 70; this.cam.updateProjectionMatrix(); }
  /* For tests. */
  skip(sec: number) { for (let i = 0; i < sec * 20 && this.phase !== 'end'; i++) { this.tick += 0.05; this.play(0.05); } }
  peek() { return { phase: this.phase, me: this.actors.length ? { x: this.me.x, z: this.me.z, yaw: this.yaw, spot: this.me.spot?.id } : null, all: this.actors.map(a => ({ id: a.id, x: a.x, z: a.z, spot: a.spot?.id, found: a.found, lit: a.lit })), fps: this.slow, info: this.r.info.render }; }
  set(x: number, z: number, yaw: number, pitch = -0.1) { this.me.x = x; this.me.z = z; this.yaw = yaw; this.pitch = pitch; }
  destroy() { this.dead = true; cancelAnimationFrame(this.raf); this.off.forEach(f => f()); this.unwire?.(); void this.ears?.close().catch(() => {}); this.r.dispose(); this.r.forceContextLoss(); }
}
