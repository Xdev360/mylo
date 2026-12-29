import * as T from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

/* Mylo in 3D, the same model hide and seek uses, dressed in one colour. */
let file: Promise<T.Object3D> | null = null;
export async function myloModel(color: number): Promise<{ g: T.Group; parts: Record<string, T.Object3D> }> {
  file ??= (() => { const l = new GLTFLoader(); l.setMeshoptDecoder(MeshoptDecoder); return l.loadAsync('/hide/mylo.glb').then(x => x.scene as T.Object3D); })();
  const base = await file.catch(e => { file = null; throw e; });
  const inner = base.clone(true), g = new T.Group(), parts: Record<string, T.Object3D> = {};
  const skin = new T.MeshStandardMaterial({ color, roughness: 0.75 }), ink = new T.MeshStandardMaterial({ color: 0x17171d, roughness: 0.35 }), shine = new T.MeshBasicMaterial({ color: 0xffffff }), cheek = new T.MeshStandardMaterial({ color: 0xffa9a0, roughness: 0.9 });
  inner.traverse(o => {
    parts[o.name] = o; const m = o as T.Mesh; if (!m.isMesh) return;
    const n = o.name.replace(/\D/g, '').replace(/^0+/, '');
    m.material = /^MainBody/.test(o.name) ? skin : /^Main(fr|sm)/.test(o.name) ? ink : /^Maine/.test(o.name) ? (n === '' || n === '3' ? ink : ['1', '2', '4', '5'].includes(n) ? shine : n === '6' || n === '7' ? cheek : skin) : skin;
    m.castShadow = true; if (/^Mainfr/.test(o.name)) o.visible = false;
  });
  const bar = new T.Mesh(new T.CylinderGeometry(0.009, 0.009, 0.37, 8), ink); bar.rotation.z = Math.PI / 2; bar.position.set(0, 0.665, 0.487); parts.MainP?.add(bar);
  g.add(inner); return { g, parts };
}
