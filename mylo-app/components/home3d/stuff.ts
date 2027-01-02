import * as T from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
/* What things are made of. One small tile of height data holds four
   materials (wood grain, cloth, plaster, concrete); the shader picks one from
   where a surface is and what colour it is, then gives it relief, roughness
   and light. */
const N = 512;
function tile() {
  let seed = 7; const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, lat = (n: number) => { const a = new Float32Array(n * n); for (let i = 0; i < a.length; i++) a[i] = R(); return a; };
  const noise = (fx: number, fy: number) => { const m = 64, L = lat(m); return (x: number, y: number) => { const u = x * fx, v = y * fy, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), g = (p: number, q: number) => L[((q % fy + fy) % fy % m) * m + ((p % fx + fx) % fx) % m]; return (g(i, j) * (1 - s) + g(i + 1, j) * s) * (1 - t) + (g(i, j + 1) * (1 - s) + g(i + 1, j + 1) * s) * t; }; };
  const g1 = noise(3, 60), g2 = noise(7, 64), g3 = noise(2, 9), p1 = noise(16, 16), p2 = noise(40, 40), p3 = noise(64, 64), c1 = noise(5, 5), c2 = noise(24, 24), d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N, v = y / N, k = (y * N + x) * 4, w = g3(u, v); const grain = .42 * g1(u, v) + .33 * g2(u, v) + .25 * (.5 + .5 * Math.sin((v * 18 + w * 3.2) * Math.PI * 2)); const ww = 48, a = Math.sin(u * ww * Math.PI), b = Math.sin(v * ww * Math.PI), over = ((Math.floor(u * ww) + Math.floor(v * ww)) & 1) ? Math.abs(a) : Math.abs(b); d[k] = grain * 255; d[k + 1] = (.75 * over + .25 * p3(u, v)) * 255; d[k + 2] = (.55 * p1(u, v) + .45 * p2(u, v)) * 255; const pore = p3(u, v) > .86 ? -.35 : 0; d[k + 3] = Math.max(0, Math.min(1, .5 * c1(u, v) + .3 * c2(u, v) + .2 * p3(u, v) + pore)) * 255; }
  const t = new T.DataTexture(d, N, N, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
const BUMP = `vec3 relief(vec3 sp,vec3 N,float h0,float hx,float hy,float face){vec3 sx=dFdx(sp),sy=dFdy(sp),r1=cross(sy,N),r2=cross(N,sx);float det=dot(sx,r1)*face;vec3 g=sign(det)*((hx-h0)*r1+(hy-h0)*r2);return normalize(abs(det)*N-g);}`;
/* x, z, half width, half depth of everything soft, and everything glazed or polished */
const SOFT: [number, number, number, number][] = [[-8.2, -7.4, 1.9, .9], [-5.15, -5, .8, .85], [-11.3, 6.2, 1.9, 1.4], [6.1, 2.55, .85, .95], [-8.2, -4.6, 2.3, 1.6], [3.4, 6, 2.2, 2.2], [-8.6, 6.6, 2, 2], [0, 0, 12.8, .72]];
const SHINY: [number, number, number, number][] = [[9, -6.3, 2.2, 1.1], [4.5, -9.5, .6, .55], [-3.55, -2.6, .5, .95], [-2.4, 9.3, 1.5, .7], [-4.65, 4, .45, .8], [.6, -9.6, 1.6, .5]];
/* A lamp on a wall, and the room it is allowed to light: x z X Z */
export const LAMPS: [number, number, number, number, number, number, number][] = [[-3, -4.8, 1, -13, -10, -3, -1.5], [5, -7.4, 1, -3, -10, 5, -1.5], [13, -5.75, 1.1, 5, -10, 13, -1.5], [-3.8, -1.5, .9, -13, -1.5, 13, 1.5], [-5, 6.5, 1, -13, 1.5, -5, 10], [0, 1.5, .9, -5, 1.5, 0, 10], [7, 6.9, 1, 0, 1.5, 7, 10], [13, 5.75, 1, 7, 1.5, 13, 10]];
export const STREET: [number, number, number, number][] = [[17.5, 3.15, -11, 1.5], [17.5, 3.15, .9, 1.5], [17.5, 3.15, 12, 1.5], [13.5, 1.75, -6, 1.15], [13.5, 1.5, 1.35, .7]];
export const shared = { uTile: { value: null as T.Texture | null }, uN: { value: 0 }, uT: { value: 0 }, uSky: { value: new T.Color() } };
const f = (v: number) => `(${v.toFixed(2)})`;
const boxes = (b: [number, number, number, number][], n: string) => `bool ${n}(vec2 p){${b.map(([x, z, a, c]) => `if(abs(p.x-${f(x)})<${f(a)}&&abs(p.y-${f(z)})<${f(c)})return true;`).join('')}return false;}`;

/* Everything indoors. `cut` is the code that slices the walls. */
export function surface(cut: (s: { vertexShader: string; fragmentShader: string; uniforms: Record<string, unknown> }) => void, o: T.MeshStandardMaterialParameters) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, side: T.DoubleSide, roughness: .7, metalness: 0, envMapIntensity: .8, ...o });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, shared); cut(s as never);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D uTile;uniform float uN;${BUMP}${boxes(SOFT, 'soft')}${boxes(SHINY, 'shiny')}float kR;float kH0,kH1,kH2;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {vec3 wn=abs(normalize(cross(dFdx(vP),dFdy(vP))));vec3 c=vColor.rgb;float mx=max(c.r,max(c.g,c.b)),mn=min(c.r,min(c.g,c.b)),sat=(mx-mn)/max(mx,.001);
      bool up=wn.y>.6,flo=up&&vP.y<.012,brown=c.r>c.g*1.22&&c.g>c.b*1.25&&sat>.4&&c.r<.72;
      vec2 q=up?vP.xz:(wn.x>wn.z?vP.zy:vP.xy);vec4 W;vec2 sc;float amp,lo,hi;
      bool kit=vP.x>-3.&&vP.x<5.&&vP.z<-1.5,bath=vP.x>-5.&&vP.x<0.&&vP.z>1.5,gar=vP.x>5.&&vP.z<-1.5;
      if(flo&&gar){W=vec4(0,0,0,1);sc=vec2(.3);amp=.006;lo=.74;hi=1.2;kR=.62;}
      else if(flo&&(kit||bath)){W=vec4(0,0,.25,.75);sc=vec2(.35);amp=.0012;lo=.9;hi=1.1;kR=.16;}
      else if(shiny(vP.xz)&&!flo){W=vec4(0,0,1,0);sc=vec2(.5);amp=.0006;lo=.98;hi=1.02;kR=.14;}
      else if(brown){W=vec4(1,0,0,0);sc=up?vec2(.33,.9):vec2(.5,.9);if(!up&&wn.x<=wn.z)sc=vec2(.45,1.);amp=.0032;lo=.66;hi=1.28;kR=flo?.34:.46;}
      else if(soft(vP.xz)&&vP.y<1.6){W=vec4(0,1,0,0);sc=vec2(up?1.15:1.3);amp=.0052;lo=.74;hi=1.13;kR=.96;}
      else if(!up&&sat<.5){W=vec4(0,0,1,0);sc=vec2(.8);amp=.0036;lo=.93;hi=1.06;kR=.84;}
      else{W=vec4(0,0,.8,.2);sc=vec2(.9);amp=.0016;lo=.95;hi=1.05;kR=.5;}
      vec2 t=q*sc,dx=dFdx(t),dy=dFdy(t);float a=dot(textureGrad(uTile,t,dx,dy),W);kH0=a*amp;kH1=dot(textureGrad(uTile,t+dx,dx,dy),W)*amp;kH2=dot(textureGrad(uTile,t+dy,dx,dy),W)*amp;
      if(flo&&gar){float oil=smoothstep(.56,.72,texture2D(uTile,vP.xz*.07+.3).a);diffuseColor.rgb*=1.-oil*.45;kR=mix(kR,.07,oil);}
      if(brown&&flo)kR+=(.5-a)*.3;
      diffuseColor.rgb*=mix(lo,hi,a);}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(kR,.05,1.);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=relief(-vViewPosition,normal,kH0,kH1,kH2,faceDirection);')
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\niblIrradiance*=.3;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      if(uN>.01){vec3 wN=inverseTransformDirection(normal,viewMatrix),wV=inverseTransformDirection(normalize(vViewPosition),viewMatrix);vec3 lit=vec3(0),gl=vec3(0);
      ${LAMPS.map(([x, z, s, a, b, c, d]) => `if(vP.x>${f(a - .12)}&&vP.x<${f(c + .12)}&&vP.z>${f(b - .12)}&&vP.z<${f(d + .12)}){vec3 L=vec3(${f(x)},1.5,${f(z)})-vP;float d2=dot(L,L);L/=sqrt(d2);float k=${f(s)}/(1.+.2*d2);lit+=k*(dot(wN,L)*.55+.45);gl+=k*pow(max(0.,dot(wN,normalize(L+wV))),mix(260.,8.,kR))*(1.-kR);}`).join('\n')}
      reflectedLight.directDiffuse+=diffuseColor.rgb*lit*vec3(1.,.7,.4)*uN*.72;reflectedLight.directSpecular+=gl*vec3(1.,.78,.5)*uN*.6;}`);
  };
  m.customProgramCacheKey = () => 'skin2'; return m;
}

/* The ground outside: lawn, drive, path, pavement and a wet road. */
function ground() {
  const m = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1, envMapIntensity: .9 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, shared);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=(modelMatrix*vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vP;uniform sampler2D uTile;uniform float uN,uT;uniform vec3 uSky;${BUMP}float kR,kW,kH0,kH1,kH2;
      float hgt(vec2 p,vec4 W,float s,float a){return dot(texture2D(uTile,p*s),W)*a;}`)
      .replace('#include <color_fragment>', `vec2 p=vP.xz;vec4 W;float s,a;vec3 c;kW=0.;float big=texture2D(uTile,p*.045).a,mid=texture2D(uTile,p*.17).b;
      float road=step(18.9,p.x)*step(p.x,26.),walk=step(17.,p.x)*step(p.x,18.9)+step(26.,p.x)*step(p.x,27.9),drive=step(12.9,p.x)*step(p.x,17.)*step(-8.5,p.y)*step(p.y,-3.3),path=step(12.9,p.x)*step(p.x,17.)*step(abs(p.y),.95);
      float pud=smoothstep(.53,.6,big+mid*.12);
      if(road>.5){W=vec4(0,0,.35,.65);s=.9;a=.02;float g=dot(texture2D(uTile,p*s),W);c=vec3(.052,.054,.062)*(.45+g*1.5);float ln=step(abs(p.x-22.45),.07)*step(.42,fract(p.y*.22));float ed=step(abs(p.x-19.25),.045)+step(abs(p.x-25.65),.045);c=mix(c,vec3(.78,.75,.66),(ln+ed)*smoothstep(.2,.5,g));kW=max(.38,pud);kR=mix(.5,.04,pud);c*=mix(.75,.4,pud);}
      else if(walk>.5||drive>.5){W=vec4(0,0,.2,.8);s=.34;a=.011;float g=dot(texture2D(uTile,p*s),W);c=(drive>.5?vec3(.42,.41,.42):vec3(.5,.49,.48))*(.6+g*.75);vec2 j=abs(fract(p/vec2(drive>.5?2.05:1.9,drive>.5?1.73:1.5))-.5);float seam=smoothstep(.487,.497,max(j.x,j.y));c*=1.-seam*.5;float w=smoothstep(.55,.64,big+mid*.12);kW=w*.9;kR=mix(.82,.09,w);c*=1.-w*.4;}
      else if(path>.5){vec2 q=p*vec2(1.25,1.58);q.x+=step(1.,mod(q.y,2.))*.5;vec2 j=abs(fract(q)-.5);float seam=smoothstep(.43,.48,max(j.x,j.y)),id=fract(sin(dot(floor(q),vec2(12.9,78.2)))*43758.5);W=vec4(0,0,.3,.7);s=.5;a=.012;float g=dot(texture2D(uTile,p*s),W);c=mix(vec3(.5,.43,.37)*(.72+id*.35)*(.7+g*.6),vec3(.07,.12,.035),seam);kR=.8;}
      else{W=vec4(.3,.2,.5,0);s=1.7;a=.05;float g=dot(texture2D(uTile,p*s),W),fine=texture2D(uTile,p*vec2(3.1,2.7)).b;float stripe=.5+.5*smoothstep(-.15,.15,sin(p.y*1.55));c=mix(vec3(.055,.17,.03),vec3(.16,.36,.06),g*.75+fine*.4)*(.72+stripe*.22)*(.72+mid*.6);kR=.95;}
      diffuseColor.rgb=c;{vec2 dx=dFdx(p),dy=dFdy(p);float dry=1.-kW*.94;kH0=hgt(p,W,s,a)*dry;kH1=hgt(p+dx,W,s,a)*dry;kH2=hgt(p+dy,W,s,a)*dry;}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=clamp(kR,.05,1.);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{float fade=exp(-length(vViewPosition)*.022);normal=relief(-vViewPosition,normal,kH0*fade,kH1*fade,kH2*fade,faceDirection);}')
      .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\niblIrradiance*=.3;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      {vec3 wN=inverseTransformDirection(normal,viewMatrix),wV=inverseTransformDirection(normalize(vViewPosition),viewMatrix),Rr=reflect(-wV,normalize(mix(wN,vec3(0,1,0),.6)));float fr=.04+.96*pow(1.-max(0.,dot(wV,vec3(0,1,0))),4.);
      reflectedLight.indirectSpecular+=uSky*kW*(fr*1.3+.06);vec3 lit=vec3(0),gl=vec3(0);
      ${STREET.map(([x, y, z, k]) => `{vec3 L=vec3(${f(x)},${f(y)},${f(z)})-vP;float d2=dot(L,L);float e=${f(k)}/(1.+.12*d2);lit+=e*max(0.,dot(wN,normalize(L)))*3.;float miss=length(cross(L,Rr)*vec3(1.,.28,1.));gl+=kW*step(0.,dot(L,Rr))*(exp(-miss*miss*9.)*1.6+exp(-miss*1.7)*.22)*${f(k)};}`).join('\n')}
      reflectedLight.directDiffuse+=diffuseColor.rgb*lit*vec3(1.,.74,.42)*uN*.36;reflectedLight.directSpecular+=gl*vec3(1.,.74,.42)*uN*.8;}`);
  };
  m.customProgramCacheKey = () => 'ground2'; return m;
}

export type Outside = { g: T.Group; tall: { o: T.Object3D; x: number; z: number; r: number }[]; glow: (n: number) => void };
const std = (c: number, o: T.MeshStandardMaterialParameters = {}) => new T.MeshStandardMaterial({ color: c, roughness: .7, ...o });
const add = (g: T.Object3D, geo: T.BufferGeometry, m: T.Material, x = 0, y = 0, z = 0, shadow = true) => { const q = new T.Mesh(geo, m); q.position.set(x, y, z); q.castShadow = shadow; q.receiveShadow = true; g.add(q); return q; };
export function outside(r: T.WebGLRenderer, scene: T.Scene, cut: number): Outside {
  shared.uTile.value = tile(); const pm = new T.PMREMGenerator(r), env = new RoomEnvironment(); scene.environment = pm.fromScene(env, .03).texture; pm.dispose();
  const g = new T.Group(), tall: Outside['tall'] = [], bulbs: T.MeshBasicMaterial[] = [], halos: T.SpriteMaterial[] = [], cones: T.MeshBasicMaterial[] = []; let seed = 5; const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const gr = add(g, new T.PlaneGeometry(150, 150), ground(), 0, -.12, 0, false); gr.rotation.x = -Math.PI / 2;
  // Kerbs.
  [18.9, 26].forEach(x => add(g, new T.BoxGeometry(.16, .1, 150), std(0xb4b2b0, { roughness: .9 }), x, -.08, 0, false));
  // Lamps: glass globes on brass stems, along the wall tops inside and on posts outside.
  const halo = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!, q = x.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, 'rgba(255,214,150,.9)'); q.addColorStop(.25, 'rgba(255,190,110,.35)'); q.addColorStop(1, 'rgba(255,170,80,0)'); x.fillStyle = q; x.fillRect(0, 0, 128, 128); return new T.CanvasTexture(c); })();
  const brass = std(0xc79a4b, { metalness: .9, roughness: .28 }), iron = std(0x1e2026, { metalness: .6, roughness: .42 }), glass = new T.MeshPhysicalMaterial({ color: 0xffffff, roughness: .06, transparent: true, opacity: .32, envMapIntensity: 1.6 });
  const bulb = (o: T.Object3D, y: number, s: number, big: number) => { const b = new T.MeshBasicMaterial({ color: 0xfff6e6, toneMapped: false }); bulbs.push(b); add(o, new T.SphereGeometry(s * .55, 18, 12), b, 0, y, 0, false); add(o, new T.SphereGeometry(s, 24, 16), glass, 0, y, 0, false); const h = new T.SpriteMaterial({ map: halo, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0 }); halos.push(h); const q = new T.Sprite(h); q.scale.setScalar(big); q.position.y = y; o.add(q); };
  LAMPS.forEach(([x, z]) => { const o = new T.Group(); o.position.set(x, cut, z); add(o, new T.CylinderGeometry(.09, .11, .035, 24), brass, 0, .035, 0); add(o, new T.CylinderGeometry(.018, .018, .16, 12), brass, 0, .12, 0); bulb(o, .29, .12, 1.5); g.add(o); });
  STREET.slice(0, 3).forEach(([x, y, z]) => { const o = new T.Group(); o.position.set(x, 0, z); add(o, new T.CylinderGeometry(.13, .17, .5, 20), iron, 0, .1, 0); add(o, new T.CylinderGeometry(.045, .06, y, 16), iron, 0, y / 2 - .1, 0); add(o, new T.CylinderGeometry(.16, .07, .1, 20), iron, 0, y - .2, 0); add(o, new T.ConeGeometry(.26, .16, 24), iron, 0, y + .3, 0); bulb(o, y, .21, 4.6);
    const cm = new T.MeshBasicMaterial({ color: 0xffc27a, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }); cones.push(cm); const cn = add(o, new T.ConeGeometry(1.9, y, 40, 1, true), cm, 0, y / 2 - .1, 0, false); cn.receiveShadow = false; g.add(o); tall.push({ o, x, z, r: .8 }); });
  // Garage door with its floodlight, and the front door.
  const gd = new T.Group(); gd.position.set(13.14, 0, -6); for (let i = 0; i < 5; i++) add(gd, new T.BoxGeometry(.07, .2, 4.2), std(0xe9e7e3, { roughness: .45 }), 0, .1 + i * .215, 0); add(gd, new T.BoxGeometry(.12, 1.12, .16), std(0x2b2d36), 0, .54, 2.2); add(gd, new T.BoxGeometry(.12, 1.12, .16), std(0x2b2d36), 0, .54, -2.2); g.add(gd);
  const fl = new T.Group(); fl.position.set(13.2, cut + .1, -6); add(fl, new T.BoxGeometry(.16, .16, .5), iron, .06, .08, 0); const fb = new T.MeshBasicMaterial({ color: 0xfff6e6, toneMapped: false }); bulbs.push(fb); add(fl, new T.BoxGeometry(.02, .11, .42), fb, .15, .08, 0, false); g.add(fl);
  const dr = new T.Group(); dr.position.set(13.14, 0, 0); add(dr, new T.BoxGeometry(.09, 1.08, .96), std(0x8a3b2a, { roughness: .4 }), 0, .54, 0); add(dr, new T.BoxGeometry(.1, .5, .5), new T.MeshPhysicalMaterial({ color: 0xbfe0ee, roughness: .05, metalness: .1, envMapIntensity: 1.8 }), .012, .74, 0); add(dr, new T.SphereGeometry(.045, 16, 12), brass, .08, .48, .36); add(dr, new T.BoxGeometry(.8, .06, 1.2), std(0xb9a58a, { roughness: .95 }), .5, -.08, 0); g.add(dr);
  const po = new T.Group(); po.position.set(13.24, cut, 1.35); bulb(po, .25, .13, 1.7); add(po, new T.CylinderGeometry(.02, .02, .2, 10), brass, 0, .08, 0); g.add(po);
  // Post box, picket fence, trees, bushes, flowers, tufts.
  const pb = new T.Group(); pb.position.set(16.6, -.1, 1.5); add(pb, new T.BoxGeometry(.08, .9, .08), std(0x7a5233), 0, .4, 0); const bx = add(pb, new T.CylinderGeometry(.14, .14, .42, 24, 1, false, 0, Math.PI), std(0xd9432f, { roughness: .35, metalness: .2 }), 0, .92, 0); bx.rotation.set(Math.PI / 2, 0, Math.PI / 2); add(pb, new T.BoxGeometry(.42, .16, .28), std(0xd9432f, { roughness: .35, metalness: .2 }), 0, .86, 0); g.add(pb);
  const posts: [number, number][] = []; for (let x = -18; x <= 16.4; x += .42) { posts.push([x, -14.5], [x, 14.5]); } for (let z = -14.5; z <= 14.5; z += .42) posts.push([-18, z]); for (let z = -14.5; z <= 14.5; z += .42) if (Math.abs(z) > 1.3 && (z > -2.9 || z < -8.9)) posts.push([16.4, z]);
  const pk = new T.InstancedMesh(new T.BoxGeometry(.09, .62, .09), std(0xf3efe7, { roughness: .8 }), posts.length), M = new T.Matrix4(); posts.forEach(([x, z], i) => pk.setMatrixAt(i, M.makeTranslation(x, .18, z))); pk.castShadow = true; g.add(pk); [[-.8, -14.5, 34.5, .04], [-.8, 14.5, 34.5, .04], [-18, 0, .04, 29], [16.4, 5.8, .04, 9], [16.4, -2.1, .04, 1.6], [16.4, -11.8, .04, 5.5]].forEach(([x, z, a, b]) => [.08, .34].forEach(y => add(g, new T.BoxGeometry(a, .06, b), std(0xf3efe7, { roughness: .8 }), x, y, z)));
  const leaf = [0x3f7d3a, 0x4f9146, 0x35703b, 0x6aa84f].map(c => std(c, { roughness: .95, flatShading: false })), blob = (s: number) => { const q = new T.IcosahedronGeometry(s, 3), p = q.attributes.position, v = new T.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = 1 + .13 * Math.sin(v.x * 9 / s) * Math.sin(v.y * 8 / s + 1) + .09 * Math.sin(v.z * 13 / s + 2); p.setXYZ(i, v.x * k, v.y * k * .88, v.z * k); } q.computeVertexNormals(); return q; }, B = [blob(1), blob(.8), blob(.62)], bark = std(0x6b4a33, { roughness: 1 });
  const tree = (x: number, z: number, s: number) => { const o = new T.Group(); o.position.set(x, -.1, z); o.scale.setScalar(s); add(o, new T.CylinderGeometry(.11, .2, 1.7, 12), bark, 0, .85, 0); [[0, 2.5, 0, 0], [.7, 2.05, .25, 1], [-.65, 2.15, -.2, 1], [.1, 2.1, -.75, 2], [-.15, 2, .75, 2], [.3, 3.15, .1, 2]].forEach(([a, b, c, k]) => add(o, B[k], leaf[R() * 4 | 0], a, b, c).rotation.y = R() * 6); g.add(o); tall.push({ o, x, z, r: 1.7 * s }); };
  [[-20.5, -12, 1.25], [-21, -3, 1.05], [-20.6, 6, 1.3], [-20.3, 14.5, 1.1], [-11, -17.3, 1.2], [-2, -17.8, 1], [7, -17.2, 1.25], [-8, 17.6, 1.15], [3, 17.3, 1.3], [12, 17.7, 1], [29.5, -14, 1.3], [30, -5, 1.05], [29.3, 4, 1.25], [30.2, 13, 1.15], [30, 22, 1.2], [29.6, -23, 1.1]].forEach(([x, z, s]) => tree(x, z, s));
  const bush = (x: number, z: number, s: number) => { const o = add(g, B[R() * 3 | 0], leaf[R() * 4 | 0], x, .12 * s, z); o.scale.setScalar(s * .42); }; for (let z = -9.5; z < 10; z += .85) if (Math.abs(z) > 1.5 && (z > -3 || z < -8.9)) bush(13.75, z, .8 + R() * .5); for (let x = -12.5; x < 13; x += 1.05) { bush(x, 10.7, .8 + R() * .5); bush(x, -10.7, .8 + R() * .5); }
  const fl2 = [0xffffff, 0xffc24d, 0xf26b9c, 0xa98bf0], heads = fl2.map(c => new T.InstancedMesh(new T.SphereGeometry(.05, 10, 8), std(c, { roughness: .6 }), 44)); heads.forEach(h => { for (let i = 0; i < 44; i++) { const s = i % 3, x = s === 0 ? 14.4 + R() * 1.5 : s === 1 ? -17 + R() * 3 : -12 + R() * 27, z = s === 0 ? 1.8 + R() * 11 : s === 1 ? -13 + R() * 26 : (R() < .5 ? -1 : 1) * (11.7 + R() * 2.2); h.setMatrixAt(i, M.makeTranslation(x, .05 + R() * .07, z)); } g.add(h); });
  const tg = new T.ConeGeometry(.022, .17, 3), tuft = new T.InstancedMesh(tg, std(0x4c8c34, { roughness: 1 }), 2600), e = new T.Euler(), qn = new T.Quaternion(), sv = new T.Vector3(), pv = new T.Vector3(); for (let i = 0; i < 2600; i++) { let x = 0, z = 0; do { x = -18 + R() * 34.2; z = -14.3 + R() * 28.6; } while ((Math.abs(x) < 13.3 && Math.abs(z) < 10.3) || (x > 12.8 && ((z > -8.6 && z < -3.2) || Math.abs(z) < 1.05))); e.set((R() - .5) * .7, R() * 6, (R() - .5) * .7); tuft.setMatrixAt(i, M.compose(pv.set(x, -.05, z), qn.setFromEuler(e), sv.setScalar(.7 + R() * .9))); } tuft.receiveShadow = true; g.add(tuft); scene.add(g);
  return { g, tall, glow: n => { bulbs.forEach(b => b.color.setRGB(1, .93 - n * .12, .84 - n * .3).multiplyScalar(1 + n * .5)); halos.forEach(h => { h.opacity = n * .8; }); cones.forEach(c => { c.opacity = n * .055; }); } };
}
