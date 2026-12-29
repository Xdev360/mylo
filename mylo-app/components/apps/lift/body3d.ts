import * as T from 'three';
import { PARTS, type Part } from '@/lib/apps/body';

/* The 3D body in Lift. One small file (public/lift/body.bin: points, the way
   they face, which part each belongs to and how shaded it sits), one shader
   that lights it like the design, and the parts you picked glowing blue. */
let geo: Promise<T.BufferGeometry> | null = null;
export function bodyShape() {
  return (geo ??= fetch('/lift/body.bin').then(r => { if (!r.ok) throw new Error('body'); return r.arrayBuffer(); }).then(b => {
    const [n, m] = new Uint32Array(b, 0, 2), up = (x: number) => (x + 3) & ~3; let o = 8;
    const pos = new Int16Array(b, o, n * 3); o += up(n * 6); const nor = new Int8Array(b, o, n * 3); o += up(n * 3);
    const part = new Uint8Array(b, o, n); o += up(n); const w = new Uint8Array(b, o, n); o += up(n); const ao = new Uint8Array(b, o, n); o += up(n);
    const g = new T.BufferGeometry(), p = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) p[i] = pos[i] / 16000;
    g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3, true));
    g.setAttribute('part', new T.BufferAttribute(Float32Array.from(part), 1)); g.setAttribute('w', new T.BufferAttribute(w, 1, true)); g.setAttribute('ao', new T.BufferAttribute(ao, 1, true));
    g.setIndex(new T.BufferAttribute(new Uint16Array(b, o, m), 1)); return g;
  }).catch(e => { geo = null; throw e; }));
}
const skin = () => new T.ShaderMaterial({
  uniforms: { lit: { value: new Array(PARTS.length).fill(0) }, eye: { value: new T.Vector3() } },
  vertexShader: `attribute float part; attribute float w; attribute float ao; uniform float lit[${PARTS.length}]; varying vec3 vN; varying vec3 vP; varying float vA; varying float vW;
    void main(){ vN = mat3(modelMatrix) * normal; vec4 p = modelMatrix * vec4(position, 1.); vP = p.xyz; vA = ao; float l = 0.; for (int i = 0; i < ${PARTS.length}; i++) if (abs(part - float(i)) < .5) l = lit[i]; vW = l * w; gl_Position = projectionMatrix * viewMatrix * p; }`,
  fragmentShader: `uniform vec3 eye; varying vec3 vN; varying vec3 vP; varying float vA; varying float vW;
    void main(){ vec3 n = normalize(vN), k = normalize(vec3(-.55, .7, .55)), d = normalize(vP - eye); float df = max(0., (dot(n, k) + .35) / 1.35), hm = .5 + .5 * n.y, fr = pow(1. - max(0., -dot(n, d)), 3.), sp = pow(max(0., dot(n, normalize(k - d))), 18.) * .16;
      vec3 c = mix(vec3(.902, .906, .933), vec3(.243, .482, .98), clamp(vW, 0., 1.)); float li = (.40 + .24 * hm + .46 * df) * vA;
      gl_FragColor = vec4(c * li * vec3(1.02, 1., 1.02 + .1 * (1. - df)) + sp + fr * vec3(.16, .17, .20), 1.); }`
});
const camera = (w: number, h: number) => { const c = new T.PerspectiveCamera(h ? 23.5 : 23.5, w / h, 0.1, 20); c.position.set(0, 1.15, 4.72); c.lookAt(0, 0.89, 0); return c; };
/* Turned a little, so it reads as a body and not a cut-out. */
export const FRONT = 0.24, BACK = Math.PI + 0.24;

/* ── Still pictures, for cards and rows ────────────────────────────────── */
let shop: { r: T.WebGLRenderer; s: T.Scene; m: T.Mesh; c: T.PerspectiveCamera } | null = null;
const shots = new Map<string, Promise<string>>();
export function bodyShot(parts: Part[], back = false): Promise<string> {
  const key = `${back}${[...parts].sort().join()}`, had = shots.get(key); if (had) return had;
  const p = bodyShape().then(g => {
    if (!shop) { const r = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); r.setSize(220, 440, false); r.outputColorSpace = T.LinearSRGBColorSpace; const s = new T.Scene(), m = new T.Mesh(g, skin()); s.add(m); shop = { r, s, m, c: camera(220, 440) }; }
    const { r, s, m, c } = shop, u = (m.material as T.ShaderMaterial).uniforms;
    m.rotation.y = back ? BACK : FRONT; u.lit.value = PARTS.map(x => (parts.includes(x) ? 1 : 0)); u.eye.value.copy(c.position); r.render(s, c); return r.domElement.toDataURL('image/webp', 0.9);
  });
  p.catch(() => shots.delete(key)); shots.set(key, p); return p;
}

/* ── The one you turn and tap ──────────────────────────────────────────── */
export type Pin = { id: Part; at: [number, number, number] };
export class Body3D {
  private r: T.WebGLRenderer; private s = new T.Scene(); private c: T.PerspectiveCamera; private m: T.Mesh | null = null; private raf = 0; private dead = false; private last = 0;
  private yaw = FRONT; private aim = FRONT; private held: { x: number; y: number; yaw: number; moved: number } | null = null; private want = PARTS.map(() => 0); private now = PARTS.map(() => 0); private offs: (() => void)[] = [];
  private calm = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion:reduce)').matches;
  constructor(private el: HTMLCanvasElement, private pins: Pin[], private on: { tap: (p: Part) => void; side: (back: boolean) => void; frame: (at: { id: Part; x: number; y: number }[], show: number, back: boolean) => void; ready: () => void; fail: () => void }) {
    this.r = new T.WebGLRenderer({ canvas: el, alpha: true, antialias: true }); this.r.outputColorSpace = T.LinearSRGBColorSpace; this.c = camera(1, 1);
    const ro = new ResizeObserver(() => this.size()); ro.observe(el); this.offs.push(() => ro.disconnect());
    const add = (t: string, f: (e: PointerEvent) => void) => { el.addEventListener(t, f as EventListener); this.offs.push(() => el.removeEventListener(t, f as EventListener)); };
    add('pointerdown', e => { this.held = { x: e.clientX, y: e.clientY, yaw: this.yaw, moved: 0 }; el.setPointerCapture(e.pointerId); this.wake(); });
    add('pointermove', e => { const h = this.held; if (!h) return; h.moved = Math.max(h.moved, Math.hypot(e.clientX - h.x, e.clientY - h.y)); this.yaw = this.aim = h.yaw + (e.clientX - h.x) * 0.011; this.wake(); });
    add('pointerup', e => { const h = this.held; this.held = null; if (!h) return; if (h.moved < 8) this.tapAt(e); this.settle(); });
    add('pointercancel', () => { this.held = null; this.settle(); });
    bodyShape().then(g => { if (this.dead) return; this.m = new T.Mesh(g, skin()); this.s.add(this.m); this.size(); on.ready(); }).catch(() => { if (!this.dead) on.fail(); });
  }
  private size() { const w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !h) return; this.r.setPixelRatio(Math.min(2, window.devicePixelRatio || 1)); this.r.setSize(w, h, false); this.c.aspect = w / h; this.c.updateProjectionMatrix(); this.wake(); }
  private near(base: number, y: number) { return base + Math.round((y - base) / (2 * Math.PI)) * 2 * Math.PI; }
  private settle() { const f = this.near(FRONT, this.yaw), b = this.near(BACK, this.yaw), back = Math.abs(b - this.yaw) < Math.abs(f - this.yaw); this.aim = back ? b : f; this.on.side(back); this.wake(); }
  turn(back: boolean) { const t = back ? BACK : FRONT; let n = this.near(t, this.yaw); if (Math.abs(n - this.yaw) > Math.PI) n += n > this.yaw ? -2 * Math.PI : 2 * Math.PI; this.aim = n; this.wake(); }
  light(parts: Part[]) { this.want = PARTS.map(p => (parts.includes(p) ? 1 : 0)); this.wake(); }
  private tapAt(e: PointerEvent) {
    if (!this.m) return; const b = this.el.getBoundingClientRect(), ray = new T.Raycaster(); ray.setFromCamera(new T.Vector2(((e.clientX - b.left) / b.width) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2), this.c);
    const h = ray.intersectObject(this.m)[0]; if (!h?.face) return; const id = this.m.geometry.getAttribute('part').getX(h.face.a), p = PARTS[id]; if (p) this.on.tap(p);
  }
  private wake() { if (!this.raf && !this.dead) { this.last = performance.now(); this.raf = requestAnimationFrame(t => this.frame(t)); } }
  private frame(t: number) {
    this.raf = 0; if (this.dead || !this.m) return; const dt = Math.min(0.05, (t - this.last) / 1000), k = this.calm ? 1 : 1 - Math.exp(-dt * 9); this.last = t;
    if (!this.held) this.yaw += (this.aim - this.yaw) * k;
    let move = !this.held && Math.abs(this.aim - this.yaw) > 0.002; if (!move && !this.held) this.yaw = this.aim;
    this.now = this.now.map((v, i) => { const n = v + (this.want[i] - v) * (this.calm ? 1 : 1 - Math.exp(-dt * 12)); if (Math.abs(this.want[i] - n) > 0.01) { move = true; return n; } return this.want[i]; });
    const u = (this.m.material as T.ShaderMaterial).uniforms; u.lit.value = this.now; u.eye.value.copy(this.c.position); this.m.rotation.y = this.yaw; this.m.updateMatrixWorld(); this.r.render(this.s, this.c);
    const off = Math.min(Math.abs(this.near(FRONT, this.yaw) - this.yaw), Math.abs(this.near(BACK, this.yaw) - this.yaw)), back = Math.cos(this.yaw - FRONT) < 0, w = this.el.clientWidth, h = this.el.clientHeight, v = new T.Vector3();
    this.on.frame(this.pins.map(p => { v.set(...p.at).applyMatrix4(this.m!.matrixWorld).project(this.c); return { id: p.id, x: ((v.x + 1) / 2) * w, y: ((1 - v.y) / 2) * h }; }), Math.max(0, 1 - off / 0.5), back);
    if (move) this.wake();
  }
  destroy() { this.dead = true; cancelAnimationFrame(this.raf); this.offs.forEach(f => f()); (this.m?.material as T.Material | undefined)?.dispose(); this.r.dispose(); }
}
