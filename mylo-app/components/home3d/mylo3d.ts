import * as T from 'three';
import { BODY_PATH } from '@/lib/mylo/shape';
import { lookFace, skinOf } from '@/lib/mylo/parts';
import { COLOURS, type Look } from '@/lib/mylo/data';

/* The 3D Mylo, wearing exactly what the person picked: body colour or animal
   skin, their own eyes and mouth, and their outfit as real 3D pieces. */
export type Mood = 'own' | 'blink' | 'happy' | 'laugh' | 'sleep' | 'wow' | 'love' | 'focused';
const clean = (look: Look) => { const sk = skinOf(look.skin); const c = sk ?? COLOURS.find(x => x.id === look.colour) ?? COLOURS[0]; return { body: c.body, shade: c.shade, arm: sk?.arm ?? c.body, pattern: sk?.pattern ?? '' }; };
export const bodyOf = clean;
const faceFor = (look: Look, m: Mood) => m === 'own' ? lookFace(look) : m === 'blink' || m === 'sleep' ? lookFace({ face: m === 'sleep' ? 'sleepy' : 'calm' }) : lookFace({ face: m === 'focused' ? 'focused' : m });
const W = 600, H = 720;
async function paint(svg: string) {
  const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 360" width="${W}" height="${H}">${svg}</svg>`);
  await im.decode(); const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d')!.drawImage(im, 0, 0, W, H);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
}
const std = (color: T.ColorRepresentation, o: T.MeshStandardMaterialParameters = {}) => new T.MeshStandardMaterial({ color, roughness: .78, toneMapped: false, envMapIntensity: .16, ...o });

export class Mylo3D {
  g = new T.Group(); inner: T.Object3D; parts: Record<string, T.Object3D> = {}; head = new T.Group(); hands = [new T.Group(), new T.Group()];
  private faces = new Map<Mood, T.Texture>(); private uni = { front: { value: null as T.Texture | null }, back: { value: null as T.Texture | null }, bend: { value: new T.Vector2() }, lo: { value: new T.Vector3() }, sz: { value: new T.Vector3(1, 1, 1) }, glow: { value: .1 } };
  private skin: T.MeshStandardMaterial; private limb: T.MeshStandardMaterial; private foot: T.MeshStandardMaterial; mood: Mood = 'own'; private wearing = '';
  ready: Promise<void> = Promise.resolve(); tall = 1.6;
  constructor(model: T.Object3D, public look: Look) {
    this.inner = model.clone(true); const u = this.uni;
    this.skin = std(0xffffff, { roughness: .72 }); this.limb = std(0xffffff); this.foot = std(0xffffff);
    this.skin.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uF: u.front, uB: u.back, uBend: u.bend, uLo: u.lo, uSz: u.sz, uGlow: u.glow });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ;uniform vec3 uLo,uSz;uniform vec2 uBend;').replace('#include <begin_vertex>', 'vec3 transformed=vec3(position);vQ=(position-uLo)/uSz;float hh=vQ.y*vQ.y;transformed.x+=uBend.x*hh*uSz.y;transformed.z+=uBend.y*hh*uSz.y;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ;uniform sampler2D uF,uB;uniform float uGlow;').replace('#include <map_fragment>', 'vec2 q=vec2(.1+.8*vQ.x,.03+.84*vQ.y);vec4 a=vQ.z>.5?texture2D(uF,q):texture2D(uB,q);diffuseColor.rgb*=a.rgb;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance+=diffuseColor.rgb*uGlow;');
    };
    this.inner.traverse(o => {
      const m = o as T.Mesh; this.parts[o.name] = o; if (!m.isMesh) return; m.castShadow = true; m.receiveShadow = false; const n = o.name;
      if (/^MainBody/.test(n)) { m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox!; u.lo.value.copy(b.min); b.getSize(u.sz.value); m.material = this.skin; m.frustumCulled = false; }
      else if (/^Main(fr|sm)/.test(n) || /^Maine(\.?00[1-7])?$/.test(n)) o.visible = false;
      else if (/01[01]$/.test(n)) m.material = this.foot; else m.material = this.limb;
    });
    const P = this.part('MainP')!; P.add(this.head);
    [this.part('MainH'), this.part('MainH.001')].forEach((h, i) => { this.hands[i].position.set(i ? .05 : -.05, -.36, .05); h?.add(this.hands[i]); });
    this.g.add(this.inner); this.inner.scale.setScalar(.5); this.ready = this.wear(look);
  }
  part(n: string) { return this.parts[n] ?? this.parts[n.replace('.', '')]; }
  async wear(look: Look) {
    this.look = look; const c = clean(look), base = `<rect width="300" height="360" fill="${c.body}"/>`;
    this.limb.color.set(c.arm); this.foot.color.set(c.shade);
    const light = `<ellipse cx="100" cy="128" rx="44" ry="26" fill="#fff" fill-opacity=".38" transform="rotate(-24 100 128)"/>`;
    const moods: Mood[] = ['own', 'blink', 'happy', 'laugh', 'sleep', 'wow', 'love', 'focused'];
    const [back, ...f] = await Promise.all([paint(base + c.pattern), ...moods.map(m => paint(base + c.pattern + light + faceFor(look, m)))]);
    this.faces.forEach(t => t.dispose()); this.uni.back.value?.dispose(); this.uni.back.value = back; moods.forEach((m, i) => this.faces.set(m, f[i])); this.uni.front.value = this.faces.get(this.mood)!;
    const k = [look.outfit, ...look.extras].filter(Boolean).join(); if (k !== this.wearing) { this.wearing = k; this.head.clear(); this.hats.forEach(h => { h.removeFromParent(); (h.material as T.Material).dispose(); }); this.hats = []; const on = new Set([look.outfit, ...look.extras]); if (on.has('beanie')) { this.shell(0x5b8def, .6, 2, .022); this.shell(0x507cd2, .56, .69, .045); } if (on.has('cap')) this.shell(0x2b3150, .62, 2, .02); if (on.has('nightcap')) { this.shell(0x3d4a8c, .6, 2, .022); this.shell(0xf3ebdd, .56, .67, .05); } new Set([look.outfit, ...look.extras].filter(Boolean) as string[]).forEach(id => { const p = PIECE[id]?.(); if (p) { p.traverse(o => { (o as T.Mesh).castShadow = true; }); this.head.add(p); } }); }
  }
  /* A hat cut from his own head, so it hugs the tuft the way it is drawn. */
  private shell(color: number, from: number, to: number, out: number) {
    const body = this.part('MainBody') as T.Mesh, u = this.uni, m = std(color, { roughness: .9, side: T.DoubleSide }), k = new T.Mesh(body.geometry, m); k.castShadow = true; k.frustumCulled = false; k.position.copy(body.position); k.quaternion.copy(body.quaternion); k.scale.copy(body.scale);
    m.customProgramCacheKey = () => 'hat'; m.onBeforeCompile = s => { Object.assign(s.uniforms, { uBend: u.bend, uLo: u.lo, uSz: u.sz, uR: { value: new T.Vector3(from, to, out) } }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ;uniform vec3 uLo,uSz,uR;uniform vec2 uBend;').replace('#include <begin_vertex>', 'vec3 transformed=vec3(position);vQ=(position-uLo)/uSz;transformed+=normalize(objectNormal)*uR.z*uSz.y;float hh=vQ.y*vQ.y;transformed.x+=uBend.x*hh*uSz.y;transformed.z+=uBend.y*hh*uSz.y;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ;uniform vec3 uR;').replace('#include <map_fragment>', 'if(vQ.y<uR.x||vQ.y>uR.y)discard;'); };
    m.clippingPlanes = null; this.hats.push(k); body.parent!.add(k); return k;
  }
  private hats: T.Mesh[] = [];
  face(m: Mood) { if (m === this.mood) return; this.mood = m; const t = this.faces.get(m); if (t) this.uni.front.value = t; }
  set lit(v: number) { this.uni.glow.value = v; }
  /* Jelly: the body leans from its feet, and whatever is worn follows. */
  bend(x: number, z: number) { this.uni.bend.value.set(x, z); this.head.position.set(x * .35, 0, z * .35); this.head.rotation.set(z * .45, 0, -x * .45); }
}

/* Outfits in 3D. Units are the model's own: the body is about 1.5 tall, the
   head's round top sits near y 1.15 and the tuft leans to the right. */
const add = (g: T.Group, geo: T.BufferGeometry, mat: T.Material, x = 0, y = 0, z = 0, r?: [number, number, number], s?: [number, number, number]) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); if (r) m.rotation.set(...r); if (s) m.scale.set(...s); g.add(m); return m; };
const TAU = Math.PI * 2;
const star = (r: number) => { const q = new T.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, k = i % 2 ? r * .45 : r; q[i ? 'lineTo' : 'moveTo'](Math.cos(a) * k, Math.sin(a) * k); } return new T.ExtrudeGeometry(q, { depth: .03, bevelEnabled: false }); };
const PIECE: Record<string, () => T.Group> = {
  beanie: () => { const g = new T.Group(); add(g, new T.SphereGeometry(.125, 22, 16), std(0xffffff, { roughness: 1 }), .27, 1.56, 0); return g; },
  cap: () => { const g = new T.Group(), b = std(0x222740); add(g, new T.CylinderGeometry(.4, .4, .05, 36, 1, false, -Math.PI / 2, Math.PI), b, .06, .99, .27, [.14, .12, 0], [1, 1, 1.12]); add(g, new T.SphereGeometry(.055, 14, 10), b, .27, 1.53, 0); add(g, star(.1), std(0xffc53d, { roughness: .5 }), -.08, 1.2, .37, [-.5, -.12, 0]); return g; },
  nightcap: () => { const g = new T.Group(), a = std(0x3d4a8c, { roughness: 1 }); const c = new T.CatmullRomCurve3([new T.Vector3(.12, 1.42, 0), new T.Vector3(.4, 1.55, 0), new T.Vector3(.6, 1.36, .02), new T.Vector3(.66, 1.08, .04)]); add(g, new T.TubeGeometry(c, 24, .1, 14), a); add(g, new T.SphereGeometry(.11, 18, 14), std(0xf3ebdd, { roughness: 1 }), .67, .98, .05); [[-.2, 1.12, .4], [.05, 1.28, .32]].forEach(([x, y, z]) => add(g, star(.05), std(0xffe27a), x, y, z, [-.5, 0, 0])); return g; },
  headphones: () => { const g = new T.Group(), a = std(0x2b3150, { roughness: .45 }), b = std(0xf26b9c, { roughness: .5 }); add(g, new T.TorusGeometry(.58, .045, 14, 48, Math.PI), a, 0, .8, 0, undefined, [1, 1.42, 1]); [-1, 1].forEach(s => { add(g, new T.CylinderGeometry(.17, .17, .13, 30), a, s * .58, .74, .02, [0, 0, Math.PI / 2], [1.25, 1, 1]); add(g, new T.CylinderGeometry(.1, .1, .15, 30), b, s * .6, .74, .02, [0, 0, Math.PI / 2], [1.35, 1, 1]); }); return g; },
  glasses: () => { const g = new T.Group(), a = std(0x1c1c21, { roughness: .35 }); [-1, 1].forEach(s => add(g, new T.TorusGeometry(.135, .021, 12, 36), a, s * .2, .67, .525)); add(g, new T.TorusGeometry(.066, .019, 10, 20, Math.PI), a, 0, .68, .54); [-1, 1].forEach(s => add(g, new T.CylinderGeometry(.016, .016, .34, 8), a, s * .42, .7, .38, [Math.PI / 2, 0, s * .6])); return g; },
  shades: () => { const g = new T.Group(), a = std(0x1c1c21, { roughness: .15, metalness: .2 }); [-1, 1].forEach(s => { add(g, new T.BoxGeometry(.29, .2, .05, 1, 1, 1), a, s * .2, .67, .52, [0, s * .12, 0]); add(g, new T.BoxGeometry(.07, .022, .01), std(0x9a9aa6), s * .2 - .07, .73, .55, [0, s * .12, 0]); }); add(g, new T.BoxGeometry(.16, .035, .03), a, 0, .74, .53); [-1, 1].forEach(s => add(g, new T.CylinderGeometry(.018, .018, .34, 8), a, s * .42, .72, .36, [Math.PI / 2, 0, s * .6])); return g; },
  scarf: () => { const g = new T.Group(), a = std(0xf2664b, { roughness: 1 }), d = std(0xdf5e45, { roughness: 1 }), w = std(0xffffff, { roughness: 1 }); add(g, new T.TorusGeometry(.5, .1, 16, 56), a, 0, .33, 0, [Math.PI / 2, 0, 0], [1, 1, 1.1]); for (let i = 0; i < 7; i++) { const t = i / 7 * TAU + .3; add(g, new T.TorusGeometry(.104, .014, 8, 20), w, Math.sin(t) * .5, .33, Math.cos(t) * .5, [0, t + Math.PI / 2, 0], [1, 1.1, 1]); } add(g, new T.BoxGeometry(.2, .36, .06), d, .2, .14, .56, [-.08, .2, -.06]); for (let i = 0; i < 3; i++) add(g, new T.BoxGeometry(.04, .07, .05), d, .13 + i * .065, -.06, .575, [-.08, .2, -.06]); return g; },
  bow: () => { const g = new T.Group(), a = std(0xf26b9c); [-1, 1].forEach(s => add(g, new T.ConeGeometry(.12, .22, 22), a, s * .12 + .3, 1.3, .2, [0, 0, s * Math.PI / 2], [1, 1, .6])); add(g, new T.SphereGeometry(.065, 16, 12), std(0xce5b85), .3, 1.3, .22); return g; },
  crown: () => { const g = new T.Group(), a = std(0xffc53d, { roughness: .3, metalness: .45 }); add(g, new T.CylinderGeometry(.34, .32, .13, 40, 1, true), new T.MeshStandardMaterial({ envMapIntensity: .5, color: 0xf2a81d, roughness: .35, metalness: .45, side: T.DoubleSide }), 0, 0, 0); for (let i = 0; i < 9; i++) { const t = i / 9 * TAU; add(g, new T.ConeGeometry(.11, .26, 4), a, Math.sin(t) * .33, .17, Math.cos(t) * .33, [0, t, 0], [1, 1, .3]); if (i % 1 === 0) add(g, new T.SphereGeometry(.032, 12, 10), std(i % 2 ? 0xf26b9c : 0x5b8def, { roughness: .25 }), Math.sin(t) * .34, 0, Math.cos(t) * .34); } g.position.set(.06, 1.25, 0); g.rotation.z = -.2; return g; },
  party: () => { const g = new T.Group(), c = [0x5b8def, 0xffe27a, 0xffffff]; add(g, new T.ConeGeometry(.27, .62, 32), std(0xf26b9c), 0, .26, 0); add(g, new T.SphereGeometry(.075, 16, 12), std(0xffe27a, { roughness: 1 }), 0, .6, 0); for (let i = 0; i < 9; i++) { const h = .02 + (i % 3) * .16, t = i * 2.1, r = .27 * (1 - (h + .05) / .62); add(g, new T.SphereGeometry(.032, 10, 8), std(c[i % 3]), Math.sin(t) * r, h, Math.cos(t) * r); } g.position.set(.1, 1.36, 0); g.rotation.z = -.22; return g; },
  chef: () => { const g = new T.Group(), a = std(0xffffff); add(g, new T.CylinderGeometry(.42, .44, .4, 36), a, .03, 1.24, 0); [[0, 0, .3], [.27, .1, .22], [-.27, .1, .22], [.2, -.2, .22], [-.2, -.2, .22]].forEach(([x, z, r]) => add(g, new T.SphereGeometry(r, 24, 16), a, x + .03, 1.56, z)); return g; },
  builder: () => { const g = new T.Group(), a = std(0xffc53d, { roughness: .45 }); add(g, new T.SphereGeometry(.5, 36, 18, 0, TAU, 0, Math.PI / 2), a, .03, .98, 0, undefined, [1.06, .95, 1.06]); add(g, new T.CylinderGeometry(.62, .62, .045, 40), a, .03, .99, .06, undefined, [1, 1, 1.08]); add(g, new T.BoxGeometry(.13, .1, 1), std(0xf2a81d, { roughness: .45 }), .03, 1.43, 0, undefined, [1, 1, .86]); return g; },
  sporty: () => { const g = new T.Group(), a = std(0xf0483e, { roughness: 1 }), w = std(0xffffff, { roughness: 1 }); add(g, new T.TorusGeometry(.5, .075, 14, 56), a, .03, 1.02, 0, [Math.PI / 2, 0, 0], [1, 1, 1.35]); add(g, new T.TorusGeometry(.508, .03, 10, 56), w, .03, 1.02, 0, [Math.PI / 2, 0, 0], [1, 1, 1.5]); return g; },
  graduate: () => { const g = new T.Group(), a = std(0x23252f, { roughness: .8 }), t = std(0xffc53d); add(g, new T.CylinderGeometry(.44, .48, .24, 36), a, 0, 0, 0); add(g, new T.BoxGeometry(1.12, .05, 1.12), a, 0, .16, 0, [0, Math.PI / 4, 0]); add(g, new T.SphereGeometry(.04, 12, 10), t, 0, .2, 0); add(g, new T.CylinderGeometry(.014, .014, .5, 8), t, .5, -.04, .22); add(g, new T.ConeGeometry(.05, .14, 12), t, .5, -.32, .22); g.position.set(.06, 1.32, 0); g.rotation.z = -.12; return g; },
  wizard: () => { const g = new T.Group(), a = std(0x4b3fa0, { roughness: 1 }), y = std(0xffd668); add(g, new T.ConeGeometry(.46, 1.02, 36), a, 0, .5, 0); add(g, new T.CylinderGeometry(.74, .74, .04, 44), a, 0, .02, 0); add(g, new T.CylinderGeometry(.455, .465, .1, 36), y, 0, .08, 0); [[-.12, .34, .3], [.1, .56, .2], [.02, .24, .38]].forEach(([x, h, z]) => add(g, star(.055), y, x, h, z, [-.42, 0, 0])); g.position.set(.06, 1.12, 0); g.rotation.z = -.16; return g; },
  flowers: () => { const g = new T.Group(), c = [0xf26b9c, 0xffc53d, 0xf2664b, 0xffffff]; for (let i = 0; i < 7; i++) { const t = (i / 6 - .5) * 2.9, f = new T.Group(); for (let p = 0; p < 5; p++) add(f, new T.SphereGeometry(.05, 12, 8), std(c[i % 4]), Math.cos(p * TAU / 5) * .06, Math.sin(p * TAU / 5) * .06, 0, undefined, [1, 1, .6]); add(f, new T.SphereGeometry(.035, 10, 8), std(0xffe27a), 0, 0, .025); f.position.set(Math.sin(t) * .49 + .02, .92 + Math.cos(t) * .42, .17); f.rotation.set(-.25, Math.sin(t) * .8, 0); g.add(f); } return g; }
};

