import * as T from 'three';
import { myloModel } from '@/lib/three/mylo';

/* The sky in Breathe. Mylo fills up like a balloon while you breathe in and
   shoots up on every breath out: past the clouds, out to the stars. Friends
   float around him. React tells it how full you are; it draws the rest. */
export type Floater = { id: string; color: number; on: boolean };
type Body = { g: T.Group; parts: Record<string, T.Object3D>; fill: number; id: string; halo: T.Sprite };
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const smooth = (a: number, b: number, v: number) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
const TOP = [0x2a2a78, 0x2459c9, 0x2b1f7d, 0x070817].map(c => new T.Color(c)), LOW = [0xd9576f, 0x4a90de, 0xb04fb8, 0x1c1650].map(c => new T.Color(c));
function dot(inner: string, outer: string, hard = 0) { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!, r = g.createRadialGradient(64, 64, hard * 60, 64, 64, 64); r.addColorStop(0, inner); r.addColorStop(1, outer); g.fillStyle = r; g.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c); }

export class Sky3D {
  fill = 0; out = false; up = 0; // what React sets: how full, letting go, how far up (0 to 1)
  private r: T.WebGLRenderer; private s = new T.Scene(); private c = new T.PerspectiveCamera(36, 1, 0.1, 120);
  private raf = 0; private dead = false; private last = performance.now(); private t = 0; private at = 0; private push = 0; private me: Body | null = null; private crew: Body[] = [];
  private back: T.Mesh<T.SphereGeometry, T.ShaderMaterial>; private stars: T.Points; private clouds: T.Sprite[] = []; private bits: T.Points; private bitAt: { a: number; r: number; y: number; s: number }[] = []; private rings: T.Mesh<T.TorusGeometry, T.MeshBasicMaterial>[] = []; private planet: T.Group; private glow = dot('rgba(255,255,255,1)', 'rgba(255,255,255,0)'); private ro: ResizeObserver;
  private calm = window.matchMedia('(prefers-reduced-motion:reduce)').matches; private lamp = new T.PointLight(0xffd9a0, 0, 6, 1.4);
  constructor(private el: HTMLCanvasElement, private color: number, ready: () => void) {
    this.r = new T.WebGLRenderer({ canvas: el, antialias: true }); this.r.toneMapping = T.NoToneMapping;
    this.back = new T.Mesh(new T.SphereGeometry(60, 32, 24), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { a: { value: TOP[0].clone() }, b: { value: LOW[0].clone() } }, vertexShader: 'varying vec3 p; void main(){ p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'uniform vec3 a; uniform vec3 b; varying vec3 p; float h(vec2 q){ return fract(sin(dot(q,vec2(12.98,78.23)))*43758.5); } void main(){ float k=smoothstep(-.42,.4,p.y); vec3 c=mix(b,a,k); gl_FragColor=vec4(c+(h(gl_FragCoord.xy)-.5)/200.,1.); \n#include <colorspace_fragment>\n }' }));
    this.s.add(this.back, new T.HemisphereLight(0xffffff, 0xb4a4f0, 1.7)); const key = new T.DirectionalLight(0xfff1dc, 1.6); key.position.set(-2.5, 4, 5); const rim = new T.DirectionalLight(0xff9ad5, 1.7); rim.position.set(3, 1.5, -3); this.s.add(key, rim, this.lamp); this.lamp.position.set(0, 0.6, 1.4);
    const n = 900, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = Math.random() * 7, y = Math.random() * 2 - 1, q = Math.sqrt(1 - y * y); p.set([Math.cos(a) * q * 50, y * 50, Math.sin(a) * q * 50], i * 3); }
    this.stars = new T.Points(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(p, 3)), new T.PointsMaterial({ color: 0xffffff, size: 3.4, sizeAttenuation: false, map: this.glow, transparent: true, depthWrite: false, opacity: 0 })); this.s.add(this.stars);
    const puff = dot('rgba(255,255,255,.95)', 'rgba(255,255,255,0)', 0.15);
    for (let i = 0; i < 46; i++) { const o = new T.Sprite(new T.SpriteMaterial({ map: puff, transparent: true, depthWrite: false, opacity: 0.4 })); const k = Math.floor(i / 6); o.userData = { x: ((k * 5.3) % 13) - 6.5 + (i % 6) * 0.75 - 1.8, y: k * 2.6 + Math.sin(i * 7) * 0.35, z: -5 - (k % 3) * 2.4 }; const w = 1.9 + ((i * 37) % 10) / 6; o.scale.set(w, w * 0.8, 1); this.clouds.push(o); this.s.add(o); }
    this.planet = new T.Group(); const ball = new T.Mesh(new T.SphereGeometry(2.4, 48, 32), new T.MeshStandardMaterial({ color: 0xff8f6b, roughness: 0.9 })), ring = new T.Mesh(new T.TorusGeometry(3.7, 0.22, 2, 90), new T.MeshStandardMaterial({ color: 0xffd58a, roughness: 0.8, side: T.DoubleSide })); ring.rotation.x = 1.25; ring.scale.z = 0.1; this.planet.add(ball, ring); this.planet.rotation.z = 0.4; this.s.add(this.planet);
    const m = this.calm ? 60 : 240, bp = new Float32Array(m * 3); for (let i = 0; i < m; i++) this.bitAt.push({ a: Math.random() * 7, r: Math.random(), y: Math.random() * 2 - 1, s: 0.5 + Math.random() }); this.bits = new T.Points(new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(bp, 3)), new T.PointsMaterial({ color: 0xfff0c9, size: 0.075, map: this.glow, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0.9 })); this.bits.frustumCulled = false; this.s.add(this.bits);
    for (let i = 0; i < 4; i++) { const o = new T.Mesh(new T.TorusGeometry(1, 0.006, 8, 90), new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false })); this.rings.push(o); this.s.add(o); }
    this.ro = new ResizeObserver(() => this.size()); this.ro.observe(el); this.size();
    this.body('me', color).then(b => { if (this.dead) return; this.me = b; ready(); }).catch(() => ready()); this.raf = requestAnimationFrame(x => this.frame(x));
  }
  private async body(id: string, color: number): Promise<Body> {
    const { g: m, parts } = await myloModel(color), g = new T.Group(), ink = new T.MeshStandardMaterial({ color: 0x17171d, roughness: 0.4 }); g.add(m); m.position.y = -0.5; parts.MainP?.children.filter(o => (o as T.Mesh).geometry?.type === 'CylinderGeometry').forEach(o => { o.visible = false; });
    // Eyes shut: hide the open ones and draw two lids where they were.
    m.updateWorldMatrix(true, true);
    m.traverse(o => { const q = o as T.Mesh; if (!q.isMesh || !/^Maine/.test(o.name)) return; const k = o.name.replace(/\D/g, '').replace(/^0+/, ''); if (!['', '1', '2', '3', '4', '5'].includes(k)) return; if (k === '' || k === '3') { const b = new T.Box3().setFromObject(q), c = b.getCenter(new T.Vector3()), w = (b.max.x - b.min.x) * 0.62, lid = new T.Mesh(new T.TorusGeometry(w, 0.0125, 8, 24, Math.PI), ink); lid.position.set(c.x, c.y - m.position.y * 0 + 0.012, b.max.z + 0.004); lid.rotation.z = Math.PI; g.add(lid); } o.visible = false; });
    const halo = new T.Sprite(new T.SpriteMaterial({ map: this.glow, color: 0xffe2a8, transparent: true, depthWrite: false, opacity: 0, blending: T.AdditiveBlending })); halo.position.z = -0.6; g.add(halo); this.s.add(g); return { g, parts, fill: 0, id, halo };
  }
  /* The friends breathing with you. */
  async friends(l: Floater[]) {
    for (const b of this.crew.filter(b => !l.some(x => x.id === b.id))) this.s.remove(b.g); this.crew = this.crew.filter(b => l.some(x => x.id === b.id));
    for (const f of l.slice(0, 6)) if (!this.crew.some(b => b.id === f.id)) { const b = await this.body(f.id, f.color); if (this.dead || this.crew.some(x => x.id === f.id)) { this.s.remove(b.g); continue; } this.crew.push(b); }
    this.held = new Map(l.map(f => [f.id, f.on]));
  }
  private held = new Map<string, boolean>();
  private size() { const w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h) return; this.r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); this.r.setSize(w, h, false); this.c.aspect = w / h; this.c.fov = w > h ? 32 : 40; this.c.updateProjectionMatrix(); }
  private shape(b: Body, x: number, y: number, z: number, size: number, k: number) {
    const f = b.fill, wide = 1 + f * 0.42, tall = 1 + f * 0.2, wob = this.calm ? 0 : Math.sin(k * 1.3) * 0.05;
    b.g.position.set(x, y + wob, z); b.g.scale.set(size * wide, size * tall * (1 + this.push * 0.1 * (1 - f)), size * mix(1, 1.34, f)); b.g.rotation.set(-f * 0.1, Math.sin(k * 0.5) * 0.12, Math.sin(k * 0.8) * 0.05);
    const L = b.parts.MainH, R = b.parts.MainH001 ?? b.parts['MainH.001']; if (L) L.rotation.z = -0.35 - f * 1.25; if (R) R.rotation.z = 0.35 + f * 1.25;
    const h = 1.6 + f * 1.8; b.halo.scale.set(h, h, 1); b.halo.material.opacity = 0.08 + f * 0.4;
  }
  private frame(now: number) {
    if (this.dead) return; this.raf = requestAnimationFrame(x => this.frame(x)); if (document.hidden) { this.last = now; return; }
    const dt = Math.min(0.05, (now - this.last) / 1000), wide = this.c.aspect > 1; this.last = now; this.t += dt; const k = this.t;
    this.push += ((this.out ? Math.min(1, this.fill * 1.6) : 0) - this.push) * Math.min(1, dt * 5); this.at += (this.up - this.at) * Math.min(1, dt * 0.9);
    const u = this.at * 2.999, i = Math.min(2, Math.floor(u)), f = u - i; this.back.material.uniforms.a.value.copy(TOP[i]).lerp(TOP[i + 1], f); this.back.material.uniforms.b.value.copy(LOW[i]).lerp(LOW[i + 1], f);
    (this.stars.material as T.PointsMaterial).opacity = smooth(0.45, 0.85, this.at) + 0.15 * (1 - smooth(0, 0.2, this.at)); this.stars.rotation.y += dt * 0.006; this.stars.rotation.x = -this.at * 0.9;
    const seen = smooth(-0.1, 0.15, this.at) * (1 - smooth(0.55, 0.8, this.at)), fall = this.at * 26 + k * 0.05; for (const o of this.clouds) { const d = o.userData as { x: number; y: number; z: number }, y = ((((d.y - fall) % 21) + 21) % 21) - 9; o.position.set(d.x + Math.sin(k * 0.1 + d.y) * 0.3, y, d.z); o.material.opacity = 0.55 * seen; }
    this.planet.position.set(wide ? 9 : 3.6, mix(16, wide ? 3.4 : 5.2, smooth(0.62, 1, this.at)), -16); this.planet.rotation.y += dt * 0.08;
    this.c.position.set(0, 0.25, 6.4); this.c.lookAt(0, -0.35 + (wide ? 0.05 : 0), 0);
    const lift = (wide ? 0.36 : 0.5) + this.fill * 0.12 + this.push * 0.2;
    if (this.me) { this.me.fill += (this.fill - this.me.fill) * Math.min(1, dt * 9); this.shape(this.me, 0, lift, 0, wide ? 0.78 : 0.84, k); }
    this.crew.forEach((b, j) => { const on = this.held.get(b.id); b.fill += ((on ? 1 : 0) - b.fill) * Math.min(1, dt * (on ? 0.6 : 1.1)); const side = j % 2 ? 1 : -1, row = Math.floor(j / 2); this.shape(b, side * (wide ? 2.1 + row * 1.1 : 0.98), (wide ? 0.7 - row * 0.5 : 1.55 - row * 1.5) + this.push * 0.2, -1.4, wide ? 0.5 : 0.36, k + j * 1.7); });
    this.lamp.intensity = 0.4 + this.fill * 2.2; this.lamp.position.y = lift;
    // Air: drawn in while you fill up, blown out below when you let go.
    const pos = this.bits.geometry.getAttribute('position') as T.BufferAttribute; this.bitAt.forEach((b, j) => {
      if (this.push > 0.05) { b.r += dt * (0.5 + b.s) * 0.9; if (b.r > 1) b.r = Math.random() * 0.2; pos.setXYZ(j, Math.cos(b.a) * b.r * 1.1, lift - 0.7 - b.r * 3.4 * b.s, Math.sin(b.a) * b.r * 0.9); }
      else { b.r -= dt * (0.12 + this.fill * 0.75) * b.s; if (b.r < 0.08) { b.r = 1; b.a = Math.random() * 7; b.y = Math.random() * 2 - 1; } b.a += dt * 0.5; const q = b.r * 3.1; pos.setXYZ(j, Math.cos(b.a) * q, lift + b.y * q * 0.8, Math.sin(b.a) * q * 0.5); }
    }); pos.needsUpdate = true; (this.bits.material as T.PointsMaterial).opacity = 0.35 + this.fill * 0.6;
    this.rings.forEach((o, j) => { const q = (k * 0.22 + j / 4) % 1, size = this.out ? mix(1, 3.4, q) : mix(3.2, 1, q); o.position.set(0, lift, -0.7); o.scale.setScalar(size); o.material.opacity = Math.sin(q * Math.PI) * (0.08 + this.fill * 0.3); });
    this.r.render(this.s, this.c);
  }
  destroy() { this.dead = true; cancelAnimationFrame(this.raf); this.ro.disconnect(); this.r.dispose(); }
}
