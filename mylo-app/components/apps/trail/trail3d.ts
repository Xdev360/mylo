import * as T from 'three';
import { myloModel } from '@/lib/three/mylo';

/* The trail in Milestones: a stepping stone for every stop, green behind you,
   gold where you stand, white ahead, a flag on the last one, and Mylo on the
   stone you are working on. Drag to look along it, tap a stone to open it. */
export type Stone = { id: string; state: 'done' | 'next' | 'later' };
const WAY = [0.15, 0.62, 0.3, -0.42, -0.68, -0.1, 0.5], STEP = 1.55;
const spot = (i: number) => new T.Vector3(WAY[i % WAY.length], 0, -i * STEP);
const COLOR = { done: [0x1f8f63, 0x45c08e], next: [0xe99611, 0xffd062], later: [0xd9dbe6, 0xf6f6fb] } as const;
export class Trail3D {
  private r: T.WebGLRenderer; private s = new T.Scene(); private c = new T.PerspectiveCamera(32, 1, 0.1, 60); private stones: { g: T.Group; id: string }[] = []; private mylo: { g: T.Group; parts: Record<string, T.Object3D> } | null = null;
  private raf = 0; private dead = false; private at = 0; private look = 0; private aim = 0; private held: { y: number; look: number; moved: number; x: number } | null = null; private offs: (() => void)[] = []; private seen = true; private t0 = performance.now(); private hop = 0;
  private calm = window.matchMedia('(prefers-reduced-motion:reduce)').matches;
  constructor(private el: HTMLCanvasElement, private list: Stone[], private close: boolean, private on: { tap: (id: string) => void; frame: (you: { x: number; y: number }, top: { x: number; y: number; show: boolean }) => void; ready: () => void }) {
    this.r = new T.WebGLRenderer({ canvas: el, antialias: true, alpha: true }); this.r.shadowMap.enabled = true; this.r.shadowMap.type = T.PCFSoftShadowMap; this.r.toneMapping = T.NoToneMapping;
    this.at = Math.max(0, list.findIndex(x => x.state === 'next')); if (!list.some(x => x.state === 'next')) this.at = list.length - 1; this.look = this.aim = this.at;
    this.build(); const ro = new ResizeObserver(() => this.size()); ro.observe(el); this.offs.push(() => ro.disconnect()); const io = new IntersectionObserver(([e]) => { this.seen = e.isIntersecting; if (this.seen) this.wake(); }); io.observe(el); this.offs.push(() => io.disconnect());
    if (!close) {
      const add = (t: string, f: (e: PointerEvent) => void) => { el.addEventListener(t, f as EventListener); this.offs.push(() => el.removeEventListener(t, f as EventListener)); };
      add('pointerdown', e => { this.held = { x: e.clientX, y: e.clientY, look: this.look, moved: 0 }; el.setPointerCapture(e.pointerId); });
      add('pointermove', e => { const h = this.held; if (!h) return; h.moved = Math.max(h.moved, Math.hypot(e.clientX - h.x, e.clientY - h.y)); this.aim = Math.max(-0.3, Math.min(this.list.length - 1, h.look + (e.clientY - h.y) / 95)); this.wake(); });
      const up = (e: PointerEvent) => { const h = this.held; this.held = null; if (h && h.moved < 8) this.tapAt(e); }; add('pointerup', up); add('pointercancel', () => { this.held = null; });
    }
    myloModel(0xeaebf6).then(m => { if (this.dead) return; m.g.scale.setScalar(0.62); this.mylo = m; this.s.add(m.g); const p = spot(this.at); m.g.position.set(p.x, 0.16, p.z); m.g.rotation.y = 0.1; on.ready(); this.wake(); }).catch(() => { if (!this.dead) on.ready(); });
  }
  private build() {
    const s = this.s, last = -(this.list.length - 1) * STEP; s.background = new T.Color(0xe9f4ff); s.fog = new T.Fog(0xe9f4ff, 11, 21);
    s.add(new T.HemisphereLight(0xffffff, 0xb4cfb0, 1.75)); const sun = new T.DirectionalLight(0xfff3dd, 2.0); sun.position.set(-3.5, 7, 3); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 6; Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 7, bottom: -7, near: 1, far: 18 }); s.add(sun, sun.target); this.sun = sun;
    const ground = new T.Mesh(new T.PlaneGeometry(60, 90), new T.MeshStandardMaterial({ color: 0x97d583, roughness: 1 })); ground.rotation.x = -Math.PI / 2; ground.position.z = last / 2 - 8; ground.receiveShadow = true; s.add(ground);
    const patch = new T.MeshStandardMaterial({ color: 0xa6de90, roughness: 1 }); const rnd = (i: number) => { const v = Math.sin(i * 127.1 + 3.7) * 43758.5; return v - Math.floor(v); };
    const n = this.list.length;
    for (let i = -1; i < n + 5; i++) { const m = new T.Mesh(new T.CircleGeometry(1.1 + rnd(i) * 1.1, 40), patch); m.rotation.x = -Math.PI / 2; m.position.set((rnd(i + 9) - 0.5) * 5, 0.004 + i * 0.0002, -i * STEP - 0.6); m.scale.y = 0.55; m.receiveShadow = true; s.add(m); }
    // Pebbles between the stones, trees along the sides.
    const pebble = new T.MeshStandardMaterial({ color: 0xf6f6fb, roughness: 0.9 }), pg = new T.SphereGeometry(0.075, 14, 10);
    for (let i = 0; i < n - 1; i++) for (const k of [0.36, 0.5, 0.64]) { const p = spot(i).lerp(spot(i + 1), k), m = new T.Mesh(pg, pebble); m.position.copy(p); m.scale.set(1, 0.32, 0.8); m.receiveShadow = m.castShadow = true; s.add(m); }
    const trunk = new T.MeshStandardMaterial({ color: 0x9a6a4a, roughness: 1 }), leaf = [0x3f9f6b, 0x58b479, 0xf0a13c].map(c => new T.MeshStandardMaterial({ color: c, roughness: 1 })), ball = new T.IcosahedronGeometry(1, 4), tg = new T.CylinderGeometry(0.075, 0.11, 0.8, 12);
    for (let i = -1; i < n + 5; i++) for (const side of [-1, 1]) {
      const g = new T.Group(), k = 0.72 + rnd(i * 2 + side) * 0.42, mat = leaf[Math.floor(rnd(i * 3 + side + 5) * 2.99)], t = new T.Mesh(tg, trunk); t.position.y = 0.4; t.castShadow = true; g.add(t);
      for (const [x, y, z, r] of [[0, 1.12, 0, 0.5], [-0.27, 0.95, 0.08, 0.36], [0.27, 0.98, -0.05, 0.37], [0.05, 1.42, 0, 0.33]]) { const b = new T.Mesh(ball, mat); b.position.set(x, y, z); b.scale.setScalar(r); b.castShadow = true; g.add(b); }
      g.scale.setScalar(k); g.position.set(side * (1.62 + rnd(i + side * 7) * 0.75), 0, -i * STEP - rnd(i * 5 + side) * 0.9); s.add(g);
    }
    const base = new T.CylinderGeometry(0.47, 0.5, 0.15, 56), top = new T.CylinderGeometry(0.31, 0.31, 0.012, 48);
    this.list.forEach((x, i) => { const g = new T.Group(), [a, b] = COLOR[x.state], d = new T.Mesh(base, new T.MeshStandardMaterial({ color: a, roughness: 0.55 })), e = new T.Mesh(top, new T.MeshStandardMaterial({ color: b, roughness: 0.6 })); d.position.y = 0.075; e.position.y = 0.154; d.castShadow = d.receiveShadow = e.receiveShadow = true; g.add(d, e); g.position.copy(spot(i)); s.add(g); this.stones.push({ g, id: x.id }); });
    const f = new T.Group(), pole = new T.Mesh(new T.CylinderGeometry(0.022, 0.022, 1.15, 12), new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 })), sh = new T.PlaneGeometry(0.46, 0.29, 12, 1), pos = sh.getAttribute('position'); for (let i = 0; i < pos.count; i++) pos.setZ(i, Math.sin((pos.getX(i) + 0.23) * 9) * 0.035);
    const cloth = new T.Mesh(sh, new T.MeshStandardMaterial({ color: 0xf0564a, roughness: 0.8, side: T.DoubleSide })); pole.position.y = 0.72; cloth.position.set(0.25, 1.12, 0); pole.castShadow = cloth.castShadow = true; f.add(pole, cloth); f.position.copy(spot(n - 1)).add(new T.Vector3(0.22, 0, -0.18)); s.add(f);
  }
  private sun!: T.DirectionalLight;
  private size() { const w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h) return; this.r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); this.r.setSize(w, h, false); this.c.aspect = w / h; this.c.fov = w / h > 1.1 ? 25 : 35; this.c.updateProjectionMatrix(); this.wake(); }
  private tapAt(e: PointerEvent) { const b = this.el.getBoundingClientRect(), ray = new T.Raycaster(); ray.setFromCamera(new T.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2), this.c); const all = [...this.stones.map(x => x.g), ...(this.mylo ? [this.mylo.g] : [])], h = ray.intersectObjects(all, true)[0]; if (!h) return; let o: T.Object3D | null = h.object; while (o) { const st = this.stones.find(x => x.g === o); if (st) { this.on.tap(st.id); return; } if (o === this.mylo?.g) { this.on.tap(this.list[this.at].id); return; } o = o.parent; } }
  jump() { this.hop = performance.now(); this.wake(); }
  private wake() { if (!this.raf && !this.dead) this.raf = requestAnimationFrame(t => this.frame(t)); }
  private frame(t: number) {
    this.raf = 0; if (this.dead) return; this.look += (this.aim - this.look) * (this.calm ? 1 : 0.14);
    const i = this.look, z = -i * STEP, a = Math.max(0, Math.min(this.list.length - 1, Math.floor(i))), x = spot(a).lerp(spot(Math.min(this.list.length - 1, a + 1)), Math.max(0, i - a)).x;
    if (this.close) { this.c.position.set(x + 0.1, 1.75, z + 3.5); this.c.lookAt(x + 0.05, 0.5, z - 0.1); } else { this.c.position.set(x * 0.2, 3.7, z + 6.7); this.c.lookAt(x * 0.2, 0.35, z - 1.5); }
    this.sun.position.set(-3.5, 7, z + 3); this.sun.target.position.set(0, 0, z - 1);
    const m = this.mylo; if (m) { const k = (t - this.t0) / 1000, p = spot(this.at), h = this.hop ? Math.min(1, (t - this.hop) / 700) : 1; m.g.position.set(p.x, 0.16 + (h < 1 ? Math.sin(h * Math.PI) * 0.5 : this.calm ? 0 : Math.abs(Math.sin(k * 1.7)) * 0.018), p.z); m.g.scale.set(0.62, 0.62 * (this.calm ? 1 : 1 + Math.sin(k * 3.4) * 0.012), 0.62); const hand = m.parts['MainH001'] ?? m.parts['MainH.001']; if (hand && this.close && !this.calm) hand.rotation.z = 0.5 + Math.sin(k * 7) * 0.25; }
    this.r.render(this.s, this.c);
    const w = this.el.clientWidth, hh = this.el.clientHeight, v = (q: T.Vector3) => { q.project(this.c); return { x: ((q.x + 1) / 2) * w, y: ((1 - q.y) / 2) * hh }; }, you = v(spot(this.at).add(new T.Vector3(0.42, 0.55, 0))), end = v(spot(this.list.length - 1).add(new T.Vector3(0.3, 1.45, -0.2)));
    this.on.frame(you, { ...end, show: end.y > 0 && end.y < hh });
    if (this.seen && document.visibilityState === 'visible' && (!this.calm || Math.abs(this.aim - this.look) > 0.002)) this.wake();
  }
  destroy() { this.dead = true; cancelAnimationFrame(this.raf); this.offs.forEach(f => f()); this.s.traverse(o => { const m = o as T.Mesh; if (m.isMesh && m.parent !== null) (m.material as T.Material).dispose?.(); }); this.r.dispose(); }
}
