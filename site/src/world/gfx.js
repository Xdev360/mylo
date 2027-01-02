/* Everything that makes the world look real: surfaces, sky, water, particles and the film pass.
   All textures are baked on the GPU at start, so none of them are downloaded. */
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/* ---------- shared values every surface reads ---------- */
export const U = {
  gT: { value: 0 }, gSun: { value: new T.Vector3(0, 1, 0) }, gSunC: { value: new T.Color('#fff') },
  gCar: { value: new T.Vector3(0, 0, 999) }, gSnow: { value: 0 }, gCloud: { value: null }
};
export const TEX = {};
const KINDS = { clay: 0, grass: 1, asphalt: 2, snow: 3, sand: 4, wood: 5, shingle: 6, siding: 7, knit: 8, rock: 9, brick: 10, cloud: 11 };

/* ---------- procedural noise ---------- */
const NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
vec2 h22(vec2 p){float n=h21(p);return vec2(n,h21(p+n+17.));}
float vn(vec2 p,vec2 per){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
 float a=h21(mod(i,per)),b=h21(mod(i+vec2(1,0),per)),c=h21(mod(i+vec2(0,1),per)),d=h21(mod(i+1.,per));return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}
float fbm(vec2 u,vec2 per){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(u*per,per);per*=2.;a*=.5;}return s;}
vec3 wor(vec2 p,vec2 per){vec2 i=floor(p),f=fract(p);float d=9.,e=9.,id=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=h22(mod(i+g,per));float q=length(g+o*.85+.07-f);if(q<d){e=d;d=q;id=h21(mod(i+g,per)+3.);}else if(q<e)e=q;}return vec3(d,e,id);}
`;
const HEIGHT = `
uniform int kind;varying vec2 vUv;
vec2 H(vec2 u){float h=.5,v=.5;
 if(kind==0){h=fbm(u,vec2(7.))*.7+vn(u*90.,vec2(90.))*.16+vn(u*40.,vec2(40.))*.14;v=fbm(u+.3,vec2(3.));}
 else if(kind==1){vec2 w=u+vec2(fbm(u,vec2(5.)),fbm(u+.5,vec2(5.)))*.05;h=fbm(w,vec2(48.,11.))*.5+fbm(w.yx+.37,vec2(44.,13.))*.5;h=smoothstep(.2,.8,h);v=fbm(u+.2,vec2(4.));}
 else if(kind==2){vec3 w=wor(u*46.,vec2(46.)),q=wor(u*90.,vec2(90.));h=(1.-smoothstep(.1,.62,w.x))*.55*(.5+w.z*.5)+(1.-smoothstep(.1,.6,q.x))*.3+fbm(u,vec2(6.))*.2;v=mix(w.z,fbm(u,vec2(3.)),.45);}
 else if(kind==3){h=fbm(u,vec2(5.))*.8+vn(u*110.,vec2(110.))*.13+vn(u*30.,vec2(30.))*.1;v=h21(floor(u*256.));}
 else if(kind==4){float k=fbm(u,vec2(4.))*1.5;h=.5+.5*sin((u.y*13.+k)*6.2832);h=pow(h,1.4)*.55+fbm(u,vec2(8.))*.25+vn(u*128.,vec2(128.))*.2;v=fbm(u,vec2(5.));}
 else if(kind==5){float x=u.x*4.,c=floor(x),f=fract(x);float o=h21(vec2(c,7.));float g=fbm(vec2(u.x,u.y+o),vec2(56.,3.)),r=.5+.5*sin((fbm(vec2(u.x,u.y+o),vec2(8.,2.))*9.+u.x*9.)*6.2832);h=g*.5+r*.12+.3;h*=smoothstep(0.,.035,min(f,1.-f));v=mix(o,g,.45);}
 else if(kind==6){float y=u.y*8.,r=floor(y),f=fract(y);float x=u.x*6.+mod(r,2.)*.5,c=floor(x),q=fract(x),id=h21(vec2(mod(c,6.),r));float round_=smoothstep(.0,.16,f-.22*pow(abs(q-.5)*2.,3.));h=(1.-f)*.62*round_+.16*id+fbm(u,vec2(40.,24.))*.14;h*=smoothstep(0.,.05,min(q,1.-q))*.75+.25;v=id;}
 else if(kind==7){float y=u.y*7.,r=floor(y),f=fract(y);h=(1.-f)*.55+.25+fbm(vec2(u.x,u.y),vec2(4.,60.))*.16;h*=smoothstep(0.,.07,f)*.8+.2;v=mix(h21(vec2(r,2.)),fbm(u,vec2(4.,30.)),.5);}
 else if(kind==8){float x=u.x*22.,y=u.y*22.;float f=fract(x),s=abs(f-.5);float q=fract(y+s*1.5);h=(1.-abs(q-.5)*1.7)*smoothstep(.5,.3,s)*smoothstep(0.,.1,s);h=h*.85+vn(u*120.,vec2(120.))*.15;v=.5;}
 else if(kind==9){vec3 w=wor(u*5.,vec2(5.));h=smoothstep(0.,.3,w.y-w.x)*.4*(.6+w.z*.4)+fbm(u,vec2(9.))*.6;v=w.z;}
 else if(kind==10){float y=u.y*8.,r=floor(y),f=fract(y),x=u.x*4.+mod(r,2.)*.5,c=floor(x),q=fract(x);float e=min(min(q,1.-q)*2.,min(f,1.-f));h=smoothstep(.03,.12,e)*.75+fbm(u,vec2(30.))*.25;v=h21(vec2(mod(c,4.),r));}
 else{h=fbm(u+fbm(u,vec2(4.))*.18,vec2(4.));v=fbm(u+.41,vec2(8.));}
 return vec2(clamp(h,0.,1.),clamp(v,0.,1.));}
`;
const FS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const tri = (() => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2)); return g })();
const fcam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quad = (r, m, t) => { quad.s ??= new T.Scene(); quad.m ??= (() => { const o = new T.Mesh(tri, m); o.frustumCulled = false; quad.s.add(o); return o })(); quad.m.material = m; r.setRenderTarget(t); r.render(quad.s, fcam) };
const raw = (fragmentShader, uniforms, x = {}) => new T.ShaderMaterial({ vertexShader: FS, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...x });

/* one texture per surface: normal in RG, height in B, colour variation in A */
export function bake(r, size) {
  const m = raw(NOISE + HEIGHT + `uniform float px;void main(){vec2 a=H(vUv);float e=px;
   float dx=H(vUv+vec2(e,0)).x-H(vUv-vec2(e,0)).x,dy=H(vUv+vec2(0,e)).x-H(vUv-vec2(0,e)).x;
   vec2 n=clamp(-vec2(dx,dy)*(kind==11?1.:3.),-1.,1.);gl_FragColor=vec4(n*.5+.5,a);}`, { kind: { value: 0 }, px: { value: 1 / size } });
  for (const [k, v] of Object.entries(KINDS)) {
    const t = new T.WebGLRenderTarget(size, size, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, anisotropy: 8, depthBuffer: false });
    m.uniforms.kind.value = v; quad(r, m, t); TEX[k] = t.texture;
  }
  r.setRenderTarget(null); U.gCloud.value = TEX.cloud; m.dispose();
}

/* ---------- the surface shader: added on top of three's own PBR material ----------
   tx surface, sc tiles per metre, k bump, cv colour variation, ao cavity darkening,
   w:1 world space (ground and instances), sss light passing through, fol leaves, wind,
   tint second ground colour, edge ragged road edge, nosnow */
const KEYS = ['tx', 'sc', 'k', 'cv', 'ao', 'w', 'sss', 'fol', 'wind', 'tint', 'edge', 'wear', 'nosnow', 'rv', 'spark', 'water', 'phys'];
const VP = `
varying vec3 vGP,vGN,vGW,vGM;uniform float gT;uniform vec3 gCar;
#ifdef EDGE
attribute vec2 rs;varying vec2 vRS;
#endif
`;
const FP = `
varying vec3 vGP,vGN,vGW,vGM;uniform sampler2D gMap;uniform vec4 gP;uniform vec4 gQ;uniform vec3 gSun,gSunC,gTint,gSss;uniform float gT,gSnow;
#ifdef GLOC
uniform mat3 normalMatrix;
#endif
#ifdef EDGE
varying vec2 vRS;
#endif
vec3 gD;vec4 gS;float gSn;
void gSample(){vec3 w=pow(abs(normalize(vGN)),vec3(5.));w/=w.x+w.y+w.z;vec3 p=vGP*gP.x;
 vec4 a=vec4(.5),b=vec4(.5),c=vec4(.5);if(w.x>.02)a=texture2D(gMap,p.zy);if(w.y>.02)b=texture2D(gMap,p.xz);if(w.z>.02)c=texture2D(gMap,p.xy);
 a.xy=a.xy*2.-1.;b.xy=b.xy*2.-1.;c.xy=c.xy*2.-1.;gD=w.x*vec3(0.,a.y,a.x)+w.y*vec3(b.x,0.,b.y)+w.z*vec3(c.xy,0.);gS=a*w.x+b*w.y+c*w.z;}
`;
export function surface(m, o) {
  const d = m.defines = { ...m.defines };
  if (!o.w) d.GLOC = ''; if (o.sss && !o.water) d.SSS = ''; if (o.fol) d.FOL = ''; if (o.wind) d.WIND = o.wind.toFixed(3); if (o.tint) d.TINT = ''; if (o.edge) d.EDGE = o.edge.toFixed(3); if (o.wear) d.WEAR = ''; if (o.nosnow) d.NOSNOW = ''; if (o.spark) d.SPARK = ''; if (o.water) d.WATER = '';
  const un = { gMap: { value: TEX[o.tx || 'clay'] }, gP: { value: new T.Vector4(o.sc ?? .35, o.k ?? .25, o.cv ?? .08, o.ao ?? .18) }, gQ: { value: new T.Vector4(o.rv ?? .25, o.sss || 0, 0, 0) }, gTint: { value: new T.Color(o.tint || '#fff') }, gSss: { value: new T.Color(o.sssc || '#ff8a6a') } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, un);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VP)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
#if defined(WIND)&&defined(USE_INSTANCING)
{vec3 o=(modelMatrix*instanceMatrix[3]).xyz;float ph=o.x*.31+o.z*.23,q=max(0.,position.y);float g=sin(gT*1.3+ph)*.6+sin(gT*2.9+ph*2.3)*.25+.3;
#ifdef FOL
transformed.xyz+=normalize(position+.001)*sin(gT*2.4+position.x*5.+position.z*4.+ph)*.025;transformed.x+=g*WIND*.4;
#else
transformed.x+=g*WIND*q;vec2 c=o.xz-gCar.xz;float e=max(0.,1.-length(c)/3.2);transformed.xz+=normalize(c+.001)*e*q*1.2;transformed.y-=e*q*.55;
#endif
}
#endif`)
      .replace('#include <project_vertex>', `#include <project_vertex>
{vec4 w=vec4(transformed,1.);vec3 n=objectNormal;
#ifdef USE_INSTANCING
w=instanceMatrix*w;n=mat3(instanceMatrix)*n;
#endif
w=modelMatrix*w;vGW=w.xyz;vGM=normalize(mat3(modelMatrix)*n);
#ifdef GLOC
vGP=transformed;vGN=objectNormal;
#else
vGP=w.xyz;vGN=vGM;
#endif
#ifdef EDGE
vRS=rs;
#endif
}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + FP)
      .replace('#include <color_fragment>', `#include <color_fragment>
gSn=0.;gSample();float gy=vGW.y<-100.?vGW.y+200.:vGW.y;
#ifdef EDGE
{float e=1.-min(1.,abs(vRS.x));if(e<gS.z*EDGE)discard;
#ifdef WEAR
float l=abs(abs(vRS.x)-.36)/.13;diffuseColor.rgb*=1.-.13*exp(-l*l)*(.6+gS.w*.8);diffuseColor.rgb*=.9+.1*smoothstep(0.,.22,e);
#endif
}
#endif
#ifdef WATER
if(gQ.y>1.){float dz=-vGW.z-gQ.y+1.;float n=texture2D(gMap,vGW.xz*.03+gT*.006).z,n2=texture2D(gMap,vGW.xz*.17-gT*.02).w;diffuseColor.rgb=mix(gSss,diffuseColor.rgb,smoothstep(0.,26.,dz+n*8.));
float ph=dz*.34+gT*.55+(n-.5)*5.;float wv=pow(.5+.5*sin(ph),9.)*smoothstep(34.,6.,dz);float sh=smoothstep(2.6+sin(gT*.55+vGW.x*.05)*1.1+(n-.5)*3.,.2,dz);float fm=clamp(wv*smoothstep(.34,.6,n2)+sh*(.55+.6*smoothstep(.3,.6,n2)),0.,1.);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.96,.99,1.),fm);gSn=fm;}
#endif
#ifdef TINT
{float a=texture2D(gMap,vGP.xz*.021).w,b=texture2D(gMap,vGP.zx*.006+.3).w;diffuseColor.rgb=mix(diffuseColor.rgb,gTint,smoothstep(.34,.62,a*.6+b*.4));diffuseColor.rgb*=.9+.2*b;}
#endif
diffuseColor.rgb*=1.+(gS.w-.5)*2.*gP.z;diffuseColor.rgb*=mix(1.-gP.w,1.,smoothstep(.05,.62,gS.z));
#ifndef TINT
#ifndef EDGE
#ifndef WATER
diffuseColor.rgb*=mix(.66,1.,smoothstep(-.1,1.15,gy+max(0.,vGM.y)*.9));
#endif
#endif
#endif
#ifndef WATER
gSn=0.;
#endif
#ifndef NOSNOW
if(vGW.y>-100.){
#ifdef FOL
gSn=gSnow*smoothstep(.12,.3,fract(sin(floor(vGP.y*2.+vGP.x*3.)*7.1)*3.)*.18+(vMapUv.y-.45)*.55+vGM.y*.2);
#else
gSn=gSnow*smoothstep(.5,.72,vGM.y+(gS.z-.5)*.55+(gS.w-.5)*.2);
#endif
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.93,.955,1.),gSn);}
#endif`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor=clamp(roughnessFactor+(.5-gS.z)*gQ.x
#ifdef WATER
*0.+gSn*.8
#endif
,.04,1.);
#if defined(WIND)&&!defined(FOL)&&defined(GLOC)
diffuseColor.rgb*=mix(.6,1.16,clamp(vGP.y/.42,0.,1.));
#endif`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
#if defined(FOL)||(defined(WIND)&&defined(GLOC))
normal=normalize(vNormal);
#endif
#ifdef WATER
{vec2 p=vGW.xz;vec2 a=texture2D(gMap,p*.045+gT*vec2(.012,.02)).xy,b=texture2D(gMap,p*.11-gT*vec2(.021,.013)).xy,c=texture2D(gMap,p*.36+gT*vec2(.03,-.04)).xy;vec2 q=(a+b+c*.6)/2.6*2.-1.;q-=.0;float f=1./(1.+length(vViewPosition)*.02);gD=vec3(q.x,0.,q.y)*(.5+f);}
#endif
{float kf=gP.y*(1.-gSn*.6);
#ifdef GLOC
normal=normalize(normal+normalMatrix*gD*kf);
#else
normal=normalize(normal+(viewMatrix*vec4(gD*kf,0.)).xyz);
#endif
}`)
      .replace('#include <opaque_fragment>', `
{vec3 V=normalize(vViewPosition);float nl=dot(normal,gSun);
#ifdef SSS
float w1=saturate((nl+.55)/1.55),band=max(0.,w1*w1-saturate(nl)*.75);float back=pow(max(.0001,saturate(dot(V,-normalize(gSun+normal*.35)))),3.);float rim=pow(max(.0001,1.-saturate(dot(normal,V))),2.5);
outgoingLight+=gSunC*diffuseColor.rgb*mix(vec3(1.),gSss,.7)*(band*.55+back*.9+rim*.14)*gQ.y*.32;
#endif
#ifdef SPARK
{vec2 g=vGW.xz*9.;vec2 i=floor(g);float h=fract(sin(dot(i,vec2(127.1,311.7)))*43758.5453);float s=step(.965,h)*smoothstep(.34,.0,length(fract(g)-.5));s*=pow(.5+.5*sin(h*900.+dot(V,vec3(31.,17.,23.))*9.),14.);outgoingLight+=gSunC*s*1.1/(1.+length(vViewPosition)*.045);}
#endif
}
#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'mylo';
  return m;
}
export const split = o => { const a = {}, b = {}; for (const k in o) (KEYS.includes(k) || k == 'sssc' ? a : b)[k] = o[k]; return [a, b] };

/* ---------- sky: gradient, sun, moving clouds, stars; also lights the world ---------- */
export function makeSky() {
  const m = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false, toneMapped: false,
    uniforms: { ...U, a: { value: new T.Color() }, b: { value: new T.Color() }, g: { value: new T.Color() }, sd: { value: new T.Vector3(0, 1, 0) }, sc: { value: new T.Color() }, cl: { value: 1 }, nt: { value: 0 }, env: { value: 0 } },
    vertexShader: 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=p.xyww;}',
    fragmentShader: NOISE + `varying vec3 d;uniform vec3 a,b,g,sd,sc;uniform float gT,cl,nt,env;uniform sampler2D gCloud;
float den(vec2 p){vec4 q=texture2D(gCloud,p);float w=texture2D(gCloud,p*2.7+.2).z;return smoothstep(.455,.53,q.z*.62+w*.42);}
void main(){vec3 v=normalize(d);float y=v.y;vec3 c=mix(b,a,pow(smoothstep(-.02,.62,y),.7));
 float s=max(0.,dot(v,sd));c+=sc*(pow(s,5.)*.16+pow(s,60.)*.35);
 if(y>.012){vec2 p=v.xz/(y+.3)*.3+gT*vec2(.0011,.0004);float n=den(p);float l=den(p+normalize(sd.xz+.001)*.016);float f=smoothstep(.015,.2,y)*cl;
  vec3 k=mix(mix(vec3(1.02),b*1.02,.15),mix(a,b,.55)*.9,saturate(l*.85+n*.15-.08));if(nt>.5)k=mix(a*1.9,a*1.15,l);c=mix(c,k,n*f*.92);
  if(nt>.5){vec2 q=v.xz/(1.+y)*90.;vec2 i=floor(q);float h=h21(i);float t=smoothstep(.12,.0,length(fract(q)-.5-(h22(i)-.5)*.6))*step(.93,h);c+=t*(.5+.5*sin(gT*2.+h*400.))*vec3(1.,.95,.8)*1.3*(1.-n*f)*smoothstep(.02,.25,y);}}
 if(env>.5){c=mix(c,vec3(dot(c,vec3(.3333))),.55);c=mix(c,g,smoothstep(.02,-.06,y));c+=sc*pow(s,420.)*26.;}
 gl_FragColor=vec4(c,1.);}`.replace(/saturate/g, 'sat').replace('varying vec3 d;', 'varying vec3 d;\n#define sat(x) clamp(x,0.,1.)\n')
  });
  const o = new T.Mesh(new T.SphereGeometry(1, 48, 32), m); o.scale.setScalar(300); o.frustumCulled = false; o.renderOrder = -10; return o;
}

/* ---------- leaves, blades, flowers ---------- */
const canv = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t };
export const leafTex = kind => canv(256, 256, x => {
  const R = (() => { let s = 9; return () => (s = (s * 16807) % 2147483647) / 2147483647 })();
  const n = kind == 'pine' ? 90 : 34; x.translate(128, 128);
  for (let i = 0; i < n; i++) {
    const a = R() * 6.283, d = Math.sqrt(R()) * (kind == 'pine' ? 62 : 82), L = 200 + R() * 55 | 0; x.save(); x.rotate(a); x.translate(d, 0); x.rotate((R() - .5) * 1.7);
    x.fillStyle = `rgb(${L},${L},${L})`; x.beginPath();
    if (kind == 'pine') { x.moveTo(-8, -3.4); x.lineTo(36, 0); x.lineTo(-8, 3.4) }
    else if (kind == 'petal') { x.moveTo(-16, 0); x.bezierCurveTo(-8, -26, 26, -22, 24, -5); x.lineTo(18, 0); x.lineTo(24, 5); x.bezierCurveTo(26, 22, -8, 26, -16, 0) }
    else { x.moveTo(-20, 0); x.quadraticCurveTo(6, -24, 34, 0); x.quadraticCurveTo(6, 24, -20, 0) }
    x.fill(); if (kind != 'pine') { x.strokeStyle = `rgba(0,0,0,.13)`; x.lineWidth = 2; x.beginPath(); x.moveTo(-16, 0); x.lineTo(22, 0); x.stroke() } x.restore()
  }
});
const build = (P, N, UVs, I) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(UVs, 2)); g.setIndex(I); return g };
/* a puff of leaf cards on a ball (or a cone for pines), shaded as one soft shape */
export const puff = (n, cone) => {
  const P = [], N = [], V = [], I = [], a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), up = new T.Vector3(); let s = 31; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) {
    const t = (i + .5) / n, th = i * 2.39996; let pos, sz;
    if (cone) { const h = 1 - Math.sqrt(1 - t * .97), r = (1 - h) * .95; pos = [Math.cos(th) * r, h * 1.1 - .55 - .05, Math.sin(th) * r]; c.set(Math.cos(th), .55, Math.sin(th)).normalize(); sz = .3 + .34 * (1 - h) }
    else { const y = 1 - 2 * t, r = Math.sqrt(1 - y * y); c.set(Math.cos(th) * r, y, Math.sin(th) * r); pos = [c.x * .9, c.y * .9, c.z * .9]; sz = .46 + R() * .2 }
    up.set(R() - .5, R() - .5, R() - .5); if (cone) up.set(Math.cos(th) * .6, -1, Math.sin(th) * .6); a.crossVectors(c, up).normalize(); b.crossVectors(c, a).normalize(); const tl = cone ? .35 : (R() - .5) * .9; b.addScaledVector(c, tl).normalize();
    const k = P.length / 3;[[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([u, v]) => { const q = [pos[0] + (a.x * u + b.x * v) * sz, pos[1] + (a.y * u + b.y * v) * sz, pos[2] + (a.z * u + b.z * v) * sz]; P.push(...q); const l = Math.hypot(...q) || 1; cone ? N.push(c.x, c.y, c.z) : N.push(q[0] / l, q[1] / l, q[2] / l); V.push((u + 1) / 2, (v + 1) / 2) }); I.push(k, k + 1, k + 2, k, k + 2, k + 3)
  } return build(P, N, V, I)
};
export const tuft = (n, h = .42, lean = .22) => {
  const P = [], N = [], V = [], I = []; let s = 77; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) { const a = R() * 6.283, r = R() * .2, x = Math.cos(a) * r, z = Math.sin(a) * r, H = h * (.6 + R() * .55), b = R() * 6.283, w = .022 + R() * .014, dx = Math.cos(b), dz = Math.sin(b), l = lean * (.4 + R()); const k = P.length / 3;
    P.push(x - dz * w, 0, z + dx * w, x + dz * w, 0, z - dx * w, x + dx * l * .35 - dz * w * .7, H * .6, z + dz * l * .35 + dx * w * .7, x + dx * l * .35 + dz * w * .7, H * .6, z + dz * l * .35 - dx * w * .7, x + dx * l, H, z + dz * l);
    for (let j = 0; j < 5; j++) { N.push(dx * .25, .95, dz * .25); V.push(0, [0, 0, .6, .6, 1][j]) } I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4) } return build(P, N, V, I)
};
export const flower = (n = 6, r = .2) => { const P = [], N = [], V = [], I = []; for (let i = 0; i < n; i++) { const a = i / n * 6.283, c = Math.cos(a), s = Math.sin(a), w = r * .42, k = P.length / 3; for (const [d, q, y] of [[.15, .3, 0], [.15, -.3, 0], [.65, 1, .05], [.65, -1, .05], [1, .45, -.02], [1, -.45, -.02]]) { P.push(c * d * r - s * q * w, s * d * r + c * q * w, y * r * 2); N.push(c * .25, s * .25, .9); V.push(0, 0) } I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2, k + 2, k + 3, k + 4, k + 3, k + 5, k + 4) } return build(P, N, V, I) };
export const palm = () => { const P = [], N = [], V = [], I = []; const at = t => [t * 1.5, .46 * t - 1.1 * t * t]; for (let i = 0; i < 17; i++) { const t = .08 + i / 17 * .92, [x, y] = at(t), L = .44 * Math.sin(Math.PI * (.12 + .84 * t)) + .05; for (const q of [-1, 1]) { const k = P.length / 3; P.push(x - .035, y, 0, x + .045, y - .01, 0, x + .13, y - .07 * L, q * L * .55, x + .26, y - .42 * L, q * L); for (let j = 0; j < 4; j++) { N.push(.1, .92, q * .35); V.push(0, 0) } I.push(k, k + 1, k + 2, k, k + 2, k + 3) } } const k0 = P.length / 3; for (let i = 0; i <= 8; i++) { const [x, y] = at(i / 8), w = .03 * (1 - i / 9); P.push(x, y + .012, -w, x, y + .012, w); N.push(0, 1, 0, 0, 1, 0); V.push(0, 0, 0, 0); if (i < 8) { const k = k0 + i * 2; I.push(k, k + 1, k + 2, k + 1, k + 3, k + 2) } } return build(P, N, V, I) };

/* lumpy stones and hills */
export const lump = (g, k, f = 1.7) => { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + k * (Math.sin(x * 3.1 * f + y * 2.3) * .5 + Math.sin(z * 4.3 * f - x * 1.7) * .35 + Math.sin(y * 5.1 * f + z * 2.9) * .25); p.setXYZ(i, x * n, y * n, z * n) } g.computeVertexNormals(); return g };

/* ---------- fewer draw calls: everything that never moves becomes one mesh per material ---------- */
export function merge(root, skip = () => false) {
  root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert(), B = new Map(), gone = [], M = new T.Matrix4();
  (function walk(o) { for (const c of [...o.children]) { if (skip(c) || !c.visible) continue; if (c.isMesh && !c.isInstancedMesh && !c.userData.live && !Array.isArray(c.material)) { const k = c.material.uuid + (c.castShadow ? 1 : 0) + (c.receiveShadow ? 1 : 0) + (c.userData.snow ? 's' : '') + (c.renderOrder || 0) + Object.keys(c.geometry.attributes).sort(); (B.get(k) || B.set(k, []).get(k)).push(c) } walk(c) } })(root);
  for (const l of B.values()) { if (l.length < 2) continue; const gs = l.map(o => { const g = o.geometry.clone(); for (const n in g.attributes) { const q = g.attributes[n]; if (q.normalized || q.isInterleavedBufferAttribute || !(q.array instanceof Float32Array)) { const f = new Float32Array(q.count * q.itemSize); for (let i = 0; i < q.count; i++)for (let j = 0; j < q.itemSize; j++)f[i * q.itemSize + j] = q.getComponent(i, j); g.setAttribute(n, new T.Float32BufferAttribute(f, q.itemSize)) } } g.applyMatrix4(M.multiplyMatrices(inv, o.matrixWorld)); if (M.determinant() < 0 && g.index) { const a = g.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i]; a[i] = a[i + 1]; a[i + 1] = t } } if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); g.morphAttributes = {}; g.clearGroups(); return g }); const g = mergeGeometries(gs); if (!g) continue; const a = l[0], m = new T.Mesh(g, a.material); m.castShadow = a.castShadow; m.receiveShadow = a.receiveShadow; m.renderOrder = a.renderOrder; m.userData = { ...a.userData }; root.add(m); gs.forEach(q => q.dispose()); l.forEach(o => { o.children.length ? (o.geometry = EMPTY, o.castShadow = false) : gone.push(o) }); if (a.userData.snow) (merge.snow ??= []).push(m) }
  gone.forEach(o => o.removeFromParent());
}
const EMPTY = new T.BufferGeometry(); EMPTY.setAttribute('position', new T.Float32BufferAttribute([], 3)); EMPTY.boundingSphere = new T.Sphere();

/* ---------- falling snow, petals, leaves, fireflies: all moved by the graphics chip ---------- */
export function weather(n, kind, col, pr) {
  const P = new Float32Array(n * 3), S = new Float32Array(n * 3); for (let i = 0; i < n; i++) { P.set([Math.random(), Math.random(), Math.random()], i * 3); S.set([Math.random(), Math.random(), Math.random()], i * 3) }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('sd', new T.BufferAttribute(S, 3));
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, blending: kind == 2 ? T.AdditiveBlending : T.NormalBlending, uniforms: { ...U, c: { value: new T.Color(col) }, pr: { value: pr }, sp: { value: 0 }, kd: { value: kind } },
    vertexShader: `attribute vec3 sd;uniform float gT,pr,sp,kd;uniform vec3 gCar;varying vec2 q;varying float al;void main(){vec3 B=vec3(64.,24.,64.);vec3 v=vec3(1.1+sd.x*.5,-(kd<.5?1.7+sd.x*1.6:kd<1.5?.8+sd.x*.8:0.),.3);vec3 o=position*B+v*gT;if(kd>1.5)o+=vec3(sin(gT*.5+sd.x*40.),sin(gT*.7+sd.y*40.)*.5,cos(gT*.4+sd.z*40.))*1.6;else o.xz+=vec2(sin(gT*1.1+sd.y*30.),cos(gT*.9+sd.z*30.))*.7;
     vec3 c=vec3(gCar.x,0.,gCar.z);o.xz=mod(o.xz-c.xz+32.,64.)-32.+c.xz;o.y=kd>1.5?mod(position.y*40.,3.2)+.4+sin(gT*.8+sd.y*20.)*.3:mod(o.y,24.);
     vec4 p=viewMatrix*vec4(o,1.);gl_Position=projectionMatrix*p;float s=kd<.5?.05+sd.y*.09:kd<1.5?.2+sd.y*.1:.3;gl_PointSize=min(90.,s*pr*projectionMatrix[1][1]/-p.z);float a=gT*(1.+sd.x*2.)+sd.y*9.;q=vec2(cos(a),sin(a));al=(kd>1.5?.5+.5*sin(gT*2.+sd.x*50.):1.)*smoothstep(.6,3.,-p.z)*(1.-smoothstep(40.,60.,-p.z))*(kd<.5?.55+.45*sd.z:1.);}`,
    fragmentShader: `uniform vec3 c;uniform float kd;varying vec2 q;varying float al;void main(){vec2 p=gl_PointCoord*2.-1.;float a;vec3 k=c;if(kd<.5)a=smoothstep(1.,.25,length(p));else if(kd<1.5){p=mat2(q.x,-q.y,q.y,q.x)*p;p.y*=1.5+abs(q.x)*1.6;p.x+=p.y*p.y*.35;a=smoothstep(.95,.82,length(p));k*=.82+.3*p.x;}else{a=exp(-dot(p,p)*5.)*1.2;k*=2.2;}if(a*al<.01)discard;gl_FragColor=vec4(k,a*al);}` });
  const o = new T.Points(g, m); o.frustumCulled = false; o.renderOrder = 5; return o;
}

/* ---------- what the wheels throw up: powder, sand, dust, petals ---------- */
export function kicker(n) {
  const g = new T.BufferGeometry(), P = new Float32Array(n * 3), D = new Float32Array(n * 4), v = [], L = new Float32Array(n).fill(9); for (let i = 0; i < n; i++) v.push([0, 0, 0, 1]); P.fill(-999);
  g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('d', new T.BufferAttribute(D, 4));
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, uniforms: { ...U, c: { value: new T.Color('#fff') }, pr: { value: 1 } },
    vertexShader: `attribute vec4 d;uniform float pr;varying vec4 k;void main(){k=d;vec4 p=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;gl_PointSize=min(260.,d.x*pr*projectionMatrix[1][1]/max(.5,-p.z));}`,
    fragmentShader: `uniform vec3 c;uniform sampler2D gCloud;varying vec4 k;void main(){vec2 p=gl_PointCoord*2.-1.;float r=length(p);float n=texture2D(gCloud,gl_PointCoord*.24+k.w).z;float a=k.z>.5?smoothstep(.9,.5,r):smoothstep(1.,.0,r+(n-.5)*.9);if(a*k.y<.008)discard;gl_FragColor=vec4(c*(.86+.24*(1.-gl_PointCoord.y)+(n-.5)*.15),a*k.y);}` });
  const o = new T.Points(g, m); o.frustumCulled = false; o.renderOrder = 4; let at = 0, acc = 0;
  return { o, m, step(dt, car, sp, rate, big) {
    acc += Math.min(1.4, sp) * rate * dt; const a = car.rotation.y, s = Math.sin(a), c = Math.cos(a);
    while (acc > 1) { acc--; const i = at; at = (at + 1) % n; const q = Math.random() < .5 ? -1 : 1, lx = q * (.95 + Math.random() * .2), lz = -1.35 - Math.random() * .4; P[i * 3] = car.position.x + lx * c + lz * s; P[i * 3 + 1] = .12 + Math.random() * .15; P[i * 3 + 2] = car.position.z - lx * s + lz * c; const chunk = Math.random() < .38, V = (2 + Math.random() * 3) * Math.min(1.2, sp); v[i] = [-s * V * .5 + c * q * (.5 + Math.random() * 1.4), (chunk ? 2 + Math.random() * 2.2 : .5 + Math.random() * .9) * Math.min(1, sp + .2), -c * V * .5 - s * q * (.5 + Math.random() * 1.4), chunk ? .7 : 1.15 + Math.random() * .5]; L[i] = 0; D[i * 4 + 2] = chunk ? 1 : 0; D[i * 4 + 3] = Math.random() }
    for (let i = 0; i < n; i++) { if (L[i] > 1) { D[i * 4 + 1] = 0; continue } const w = v[i], ch = D[i * 4 + 2] > .5; L[i] += dt / w[3]; const t = L[i]; P[i * 3] += w[0] * dt; P[i * 3 + 1] = Math.max(.05, P[i * 3 + 1] + w[1] * dt); P[i * 3 + 2] += w[2] * dt; w[1] -= (ch ? 9 : .7) * dt; const f = 1 - dt * (ch ? .4 : 1.6); w[0] *= f; w[2] *= f; D[i * 4] = ch ? .07 + .05 * D[i * 4 + 3] : (.35 + t * 1.5) * big; D[i * 4 + 1] = ch ? 1 - t * t : .6 * (1 - t) * Math.min(1, t * 9) }
    g.attributes.position.needsUpdate = g.attributes.d.needsUpdate = true },
  burst(car) { for (let i = 0; i < 30; i++) acc += 1; } }
}
/* tyre tracks that fade behind the car */
export function tracks(n = 110) {
  const P = new Float32Array(n * 4 * 3).fill(-50), A = new Float32Array(n * 4), I = []; for (let i = 0; i < n - 1; i++)for (const k of [0, 2]) { const a = i * 4 + k; I.push(a, a + 1, a + 4, a + 1, a + 5, a + 4) }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('al', new T.BufferAttribute(A, 1)); g.setIndex(I);
  const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, uniforms: { ...U, c: { value: new T.Color('#000') }, o: { value: .2 } }, vertexShader: 'attribute float al;varying float a;varying vec3 w;void main(){a=al;w=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 c;uniform float o;uniform sampler2D gCloud;varying float a;varying vec3 w;void main(){float n=texture2D(gCloud,w.xz*.5).z;gl_FragColor=vec4(c,a*o*(.5+n));}' });
  const o = new T.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 1; let last = null; const pts = [];
  return { o, m, clear() { pts.length = 0; last = null; A.fill(0); g.attributes.al.needsUpdate = true }, step(car) {
    const p = car.position, a = car.rotation.y, s = Math.sin(a), c = Math.cos(a); if (last && Math.hypot(p.x - last.x, p.z - last.z) > 6) pts.length = 0; if (last && pts.length && Math.hypot(p.x - last.x, p.z - last.z) < .4) return; last = p.clone(); const r = []; for (const x of [-1.1, -.8, .8, 1.1]) r.push(p.x + x * c - 1.05 * s, .058, p.z - x * s - 1.05 * c); pts.unshift(r); if (pts.length > n) pts.pop(); for (let i = 0; i < n; i++) { const q = pts[Math.min(i, pts.length - 1)]; for (let j = 0; j < 12; j++)P[i * 12 + j] = q[j]; const f = i < pts.length ? (1 - i / n) * Math.min(1, i / 2) : 0; for (let j = 0; j < 4; j++)A[i * 4 + j] = f } g.attributes.position.needsUpdate = g.attributes.al.needsUpdate = true } }
}
/* light you can see in the air: headlights, street lamps, sun through trees */
export const beamMat = (col, o = .5) => new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, toneMapped: false, uniforms: { ...U, c: { value: new T.Color(col) }, o: { value: o } },
  vertexShader: `varying vec2 u;varying vec3 w,n,e;void main(){u=uv;vec4 p=vec4(position,1.);mat4 mm=modelMatrix;vec3 N=normal;
#ifdef USE_INSTANCING
p=instanceMatrix*p;N=mat3(instanceMatrix)*N;
#endif
p=mm*p;w=p.xyz;n=normalize(mat3(mm)*N);e=cameraPosition-w;gl_Position=projectionMatrix*viewMatrix*p;}`,
  fragmentShader: `uniform vec3 c;uniform float o,gT;uniform sampler2D gCloud;varying vec2 u;varying vec3 w,n,e;void main(){float f=pow(clamp(abs(dot(normalize(n),normalize(e))),.0001,1.),1.6);float d=texture2D(gCloud,w.xy*.05+w.zx*.045+gT*.012).z;float a=pow(clamp(u.y,0.001,1.),1.7)*f*(.45+d*1.1)*smoothstep(0.,1.2,w.y)*smoothstep(.5,2.5,length(e));gl_FragColor=vec4(c*a*o,1.);}` });

/* ---------- the film pass ---------- */
export class Film {
  constructor(r, tier) {
    this.r = r; this.tier = tier; this.on = true; const A = () => ({ value: null }), cs = r.getContext().getExtension('EXT_color_buffer_float') || r.getContext().getExtension('EXT_color_buffer_half_float'); this.type = cs ? T.HalfFloatType : T.UnsignedByteType;
    this.ao = raw(`varying vec2 vUv;uniform sampler2D dp;uniform mat4 ip,pm;uniform vec2 px;uniform float rad;
vec3 pos(vec2 u){vec4 p=ip*vec4(vec3(u,texture2D(dp,u).x)*2.-1.,1.);return p.xyz/p.w;}
void main(){float z=texture2D(dp,vUv).x;if(z>=.99999){gl_FragColor=vec4(1.);return;}vec3 p=pos(vUv);vec3 a=pos(vUv+vec2(px.x,0.))-p,a2=p-pos(vUv-vec2(px.x,0.)),b=pos(vUv+vec2(0.,px.y))-p,b2=p-pos(vUv-vec2(0.,px.y));vec3 n=normalize(cross(abs(a.z)<abs(a2.z)?a:a2,abs(b.z)<abs(b2.z)?b:b2));
float g=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))),s=0.;float R=rad*pm[1][1]*.5/-p.z;R=min(R,.16);vec2 as=vec2(px.y>0.?px.x/px.y:1.,1.);
for(int i=0;i<SMP;i++){float t=(float(i)+.5+g*.8)/float(SMP),h=float(i)*2.4+g*6.283;vec3 q=pos(vUv+vec2(cos(h),sin(h))*as*R*t)-p;float l=length(q);s+=max(0.,dot(n,q)/l-.12)*smoothstep(rad*1.9,rad*.3,l);}
float o=1.-s/float(SMP)*2.1;gl_FragColor=vec4(vec3(mix(clamp(o,0.,1.),1.,smoothstep(45.,80.,-p.z))),1.);}`, { dp: A(), ip: { value: new T.Matrix4 }, pm: { value: new T.Matrix4 }, px: { value: new T.Vector2 }, rad: { value: 1.1 } }, { defines: { SMP: tier > 2 ? 16 : 10 } });
    this.bl = raw(`varying vec2 vUv;uniform sampler2D t,dp;uniform vec2 px;float L(vec2 o){float d=texture2D(dp,vUv+o).x;return 1./(1.002-d);}void main(){float c=L(vec2(0.)),s=0.,w=0.;for(int y=-2;y<2;y++)for(int x=-2;x<2;x++){vec2 o=(vec2(x,y)+.5)*px;float k=1./(.02+abs(L(o)-c)/c*9.);s+=texture2D(t,vUv+o).x*k;w+=k;}gl_FragColor=vec4(vec3(s/w),1.);}`, { t: A(), dp: A(), px: { value: new T.Vector2 } });
    this.down = raw(`varying vec2 vUv;uniform sampler2D t;uniform vec2 px;uniform float th;void main(){vec3 c=vec3(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec3 k=texture2D(t,vUv+vec2(x,y)*px).rgb;k=(k.r>=0.&&k.g>=0.&&k.b>=0.)?min(k,vec3(12.)):vec3(0.);c+=k*float((2-abs(x))*(2-abs(y)));}c/=16.;if(th>0.){float l=max(c.r,max(c.g,c.b));c*=smoothstep(th,th+.9,l);}gl_FragColor=vec4(c,1.);}`, { t: A(), px: { value: new T.Vector2 }, th: { value: 0 } });
    this.up = raw(`varying vec2 vUv;uniform sampler2D t;uniform vec2 px;void main(){vec3 c=vec3(0.);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)c+=texture2D(t,vUv+vec2(x,y)*px).rgb*float((2-abs(x))*(2-abs(y)));gl_FragColor=vec4(c/16.,1.);}`, { t: A(), px: { value: new T.Vector2 } }, { blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.OneFactor, blendDst: T.OneFactor, transparent: true });
    this.fin = raw(`varying vec2 vUv;uniform sampler2D t,dp,ao,bm,far;uniform mat4 iv,pv;uniform vec3 cam,car,lift,gain;uniform vec2 cr,px;uniform float mb,bk,aoK,T_,sat,vig,gr,dof,foc,ex;
vec3 tone(vec3 c){float p=max(c.r,max(c.g,c.b));if(p<.84)return c;float d=1.-.84,n=1.-d*d/(p+d-.84);c*=n/p;return mix(c,vec3(n),1.-1./(.16*(p-n)+1.));}
void main(){float z=texture2D(dp,vUv).x;vec4 w=iv*vec4(vec3(vUv,z)*2.-1.,1.);w.xyz/=w.w;vec3 c;
#if MB>0
vec2 v=vec2(0.);if(mb>0.){vec4 q=pv*vec4(z>.99999?cam+(w.xyz-cam)*6.:w.xyz,1.);v=(vUv-(q.xy/q.w*.5+.5))*mb;vec3 l=w.xyz-car;vec2 k=vec2(l.x*cr.y-l.z*cr.x,l.x*cr.x+l.z*cr.y);float in_=step(abs(k.x),1.75)*step(abs(k.y),2.9)*step(.07,l.y)*step(l.y,4.4);v*=1.-in_;float m=length(v);v*=min(1.,.02/max(m,1e-5));}
float j=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));if(length(v)>.0009){c=vec3(0.);for(int i=0;i<MB;i++)c+=texture2D(t,vUv-v*((float(i)+j)/float(MB)-.5)).rgb;c/=float(MB);}else c=texture2D(t,vUv).rgb;
#else
c=texture2D(t,vUv).rgb;
#endif
#ifdef AO
float a=texture2D(ao,vUv).x;c*=mix(vec3(1.),mix(vec3(.34,.27,.36),vec3(1.),a),aoK);
#endif
float dist=distance(w.xyz,cam);if(dof>0.){float b=smoothstep(foc,foc*3.4,dist)*dof;c=mix(c,texture2D(far,vUv).rgb,b);}
c+=texture2D(bm,vUv).rgb*bk;c*=ex;
c=tone(max(c,0.));float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,sat);c*=mix(vec3(1.),gain,smoothstep(.1,.9,l));c+=lift*(1.-smoothstep(0.,.5,l))*.5;
vec2 q=vUv-.5;c*=1.-vig*smoothstep(.25,.85,length(q)*1.15);
c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));c=mix(c,c*c*(3.-2.*c),.13);
float n=fract(sin(dot(gl_FragCoord.xy+fract(T_)*91.,vec2(12.9898,78.233)))*43758.5453)-.5;c+=n*gr*(1.-l*.6)+n/255.;gl_FragColor=vec4(c,1.);}`, { t: A(), dp: A(), ao: A(), bm: A(), far: A(), iv: { value: new T.Matrix4 }, pv: { value: new T.Matrix4 }, cam: { value: new T.Vector3 }, car: { value: new T.Vector3 }, cr: { value: new T.Vector2(0, 1) }, px: { value: new T.Vector2 }, lift: { value: new T.Color(0, 0, 0) }, gain: { value: new T.Color(1, 1, 1) }, mb: { value: 0 }, bk: { value: .2 }, aoK: { value: 1 }, T_: { value: 0 }, sat: { value: 1.06 }, vig: { value: .2 }, gr: { value: .012 }, dof: { value: 0 }, foc: { value: 40 }, ex: { value: 1 } }, { defines: { MB: [0, 5, 8, 12][tier], ...(tier > 1 ? { AO: '' } : {}) } });
    this.pv = new T.Matrix4(); this.first = 1;
  }
  size(w, h) {
    w = Math.max(2, Math.floor(w)); h = Math.max(2, Math.floor(h)); if (w == this.w && h == this.h) return; this.w = w; this.h = h; this.main?.dispose(); this.main?.depthTexture?.dispose(); this.a1?.dispose(); this.a2?.dispose(); this.lv?.forEach(t => t.dispose());
    const o = { type: this.type, depthBuffer: false }; this.main = new T.WebGLRenderTarget(w, h, { type: this.type, samples: this.tier > 0 ? 4 : 0, depthTexture: new T.DepthTexture(w, h, T.UnsignedIntType) });
    if (this.tier > 1) { const q = this.tier > 2 ? 1 : 2; this.a1 = new T.WebGLRenderTarget(w / q | 0, h / q | 0, { depthBuffer: false }); this.a2 = this.a1.clone() } this.lv = []; for (let i = 0, d = this.tier > 1 ? 2 : 4; i < (this.tier ? 5 : 4); i++, d *= 2)this.lv.push(new T.WebGLRenderTarget(Math.max(2, w / d | 0), Math.max(2, h / d | 0), o))
  }
  render(s, cam, o) {
    const r = this.r, F = this.fin.uniforms, M = this.main; r.setRenderTarget(M); r.render(s, cam); const calls = r.info.render.calls, tris = r.info.render.triangles; this.stat = [calls, tris];
    if (this.a1 && o.ao !== 0) { const u = this.ao.uniforms; u.dp.value = M.depthTexture; u.ip.value.copy(cam.projectionMatrixInverse); u.pm.value.copy(cam.projectionMatrix); u.px.value.set(1 / this.a1.width, 1 / this.a1.height); u.rad.value = o.rad || 1.1; quad(r, this.ao, this.a1); const b = this.bl.uniforms; b.t.value = this.a1.texture; b.dp.value = M.depthTexture; b.px.value.copy(u.px.value); quad(r, this.bl, this.a2); F.ao.value = this.a2.texture }
    let src = M.texture, W = this.w, H = this.h; const D = this.down.uniforms; this.lv.forEach((t, i) => { D.t.value = src; D.px.value.set(1 / W, 1 / H); D.th.value = i == 1 ? o.th ?? 1.05 : 0; quad(r, this.down, t); src = t.texture; W = t.width; H = t.height });
    for (let i = this.lv.length - 1; i > 1; i--) { const t = this.lv[i - 1]; this.up.uniforms.t.value = this.lv[i].texture; this.up.uniforms.px.value.set(1 / this.lv[i].width, 1 / this.lv[i].height); r.autoClear = false; quad(r, this.up, t); r.autoClear = true }
    F.t.value = M.texture; F.dp.value = M.depthTexture; F.bm.value = this.lv[1].texture; F.far.value = this.lv[0].texture; F.iv.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse); F.cam.value.copy(cam.position); const now = new T.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); F.pv.value.copy(this.first ? now : this.pv); this.first = 0; this.pv.copy(now); F.mb.value = o.mb || 0; F.car.value.copy(o.car.position); F.cr.value.set(Math.sin(o.car.rotation.y), Math.cos(o.car.rotation.y)); F.T_.value = U.gT.value; F.px.value.set(1 / this.w, 1 / this.h); for (const k of ['bk', 'aoK', 'sat', 'vig', 'gr', 'dof', 'foc', 'ex']) if (o[k] != null) F[k].value = o[k]; if (o.lift) F.lift.value.copy(o.lift); if (o.gain) F.gain.value.copy(o.gain);
    quad(r, this.fin, null)
  }
}
