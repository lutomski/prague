import * as THREE from 'three';
import { Water } from 'three/addons/objects/Water.js';
import type { CityData } from '../data/types.ts';
import { unpack } from '../data/geo.ts';
import type { Terrain } from './terrain.ts';
import { SUN } from './sky.ts';
import { tileNoise } from './textures.ts';

/** Wełtawa z odbiciem lustrzanym oraz małe stawy i baseny ogrodowe. */
export function createWater(city: CityData, terrain: Terrain, reflection: number): { object: THREE.Group; update(t: number): void; reflect(on: boolean, hide: THREE.Object3D[]): void } {
  const S = 512, a = tileNoise(S, 8, 3, 5), d = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const h = (i: number, j: number) => a[((j + S) % S) * S + ((i + S) % S)], nx = (h(x - 1, y) - h(x + 1, y)) * 14, ny = (h(x, y - 1) - h(x, y + 1)) * 14, L = Math.hypot(nx, ny, 1), i = (y * S + x) * 4;
    d[i] = (nx / L) * 127 + 128; d[i + 1] = (ny / L) * 127 + 128; d[i + 2] = 127 / L + 128; d[i + 3] = 255;
  }
  const normals = new THREE.DataTexture(d, S, S);
  normals.wrapS = normals.wrapT = THREE.RepeatWrapping; normals.magFilter = THREE.LinearFilter; normals.minFilter = THREE.LinearMipmapLinearFilter; normals.generateMipmaps = true; normals.needsUpdate = true;
  const shape = (o: number[], h: number[][] = []) => {
    // Kształt leży w XY; po obrocie o -90° oś Y staje się -Z.
    const v = (f: number[]) => unpack(f).map(([x, z]) => new THREE.Vector2(x, -z)), s = new THREE.Shape(v(o));
    s.holes.push(...h.map((q) => new THREE.Path(v(q))));
    return new THREE.ShapeGeometry(s);
  };
  const object = new THREE.Group();
  const river = new THREE.ShapeGeometry(city.water.map((w) => { const v = (f: number[]) => unpack(f).map(([x, z]) => new THREE.Vector2(x, -z)), s = new THREE.Shape(v(w.o)); s.holes.push(...(w.h ?? []).map((q) => new THREE.Path(v(q)))); return s; }));
  const w = new Water(river, { textureWidth: reflection, textureHeight: reflection, waterNormals: normals, sunDirection: SUN, sunColor: 0xffe0b0, waterColor: 0x24332c, distortionScale: 2.4, fog: true, clipBias: 0.02 });
  const mat = w.material as THREE.ShaderMaterial;
  mat.uniforms.size.value = 7;
  mat.fragmentShader = mat.fragmentShader.replace('float rf0 = 0.3;', 'float rf0 = 0.12;');
  w.rotation.x = -Math.PI / 2;
  object.add(w);
  const pondMat = new THREE.MeshStandardMaterial({ color: '#3c5148', roughness: 0.08, metalness: 0, normalMap: normals, normalScale: new THREE.Vector2(0.15, 0.15) });
  for (const p of city.ponds) {
    const r = unpack(p.o), m = new THREE.Mesh(shape(p.o, p.h), pondMat);
    m.rotation.x = -Math.PI / 2; m.position.y = Math.max(...r.map((q) => terrain.heightAt(q[0], q[1]))) + 0.12; m.receiveShadow = true;
    object.add(m);
  }
  // Odbicie to drugi obraz miasta: liczymy je tylko nad rzeką i bez drobiazgów, których w falach nie widać.
  const mirror = w.onBeforeRender; let on = true, hidden: THREE.Object3D[] = [], tick = 0;
  w.onBeforeRender = (...a) => { if (!on || tick++ % 2) return; const v = hidden.map((o) => o.visible); for (const o of hidden) o.visible = false; mirror.apply(w, a); hidden.forEach((o, i) => { o.visible = v[i]; }); };
  return { object, reflect(o, h) { on = o; hidden = h; }, update(t) { mat.uniforms.time.value = t * 0.35; normals.offset.set(t * 0.01, t * 0.006); } };
}
