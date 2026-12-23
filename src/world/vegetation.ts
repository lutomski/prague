import * as THREE from 'three';
import type { CityData } from '../data/types.ts';
import { area, pointInRing, rng, unpack } from '../data/geo.ts';
import type { P2 } from '../data/geo.ts';
import type { Terrain } from './terrain.ts';
import { leafTexture } from './textures.ts';
import { twigTexture } from './twigs.ts';
import type { TextureSet } from './textures.ts';
import { Tiles } from './builder.ts';
import { SURFACE } from './wetness.ts';

export interface TreeSpot { x: number; z: number; s: number; k: number }
/** Drzewa z mapy oraz dosadzone w lasach i parkach, zawsze te same. */
export function treeSpots(city: CityData): { near: TreeSpot[]; far: TreeSpot[] } {
  const r = rng(2024), near: TreeSpot[] = [], far: TreeSpot[] = [], used = new Set<string>();
  const put = (x: number, z: number, s: number, m = 3.4) => { const k = `${Math.round(x / m)},${Math.round(z / m)}`; if (used.has(k)) return; used.add(k); (x > -1072 && x < 976 && z > -760 && z < 424 ? near : far).push({ x, z, s, k: Math.floor(r() * 3) }); };
  for (const p of city.points) if (p.k === 'tree') put(p.x, p.z, 0.75 + r() * 0.45);
  const blocked = new Tiles<P2[][]>(40, () => []), segs = new Tiles<[P2, P2, number][]>(40, () => []);
  for (const b of city.buildings) { const q = unpack(b.o), xs = q.map((p) => p[0]), zs = q.map((p) => p[1]); for (let x = Math.min(...xs) - 4; x < Math.max(...xs) + 44; x += 40) for (let z = Math.min(...zs) - 4; z < Math.max(...zs) + 44; z += 40) blocked.at(x, z).push(q); }
  const roads: [number[], number][] = [...city.roads.map((q): [number[], number] => [q.p, q.w]), ...city.trams.map((q): [number[], number] => [q, 4])];
  for (const [p, w] of roads) { const l = unpack(p); for (let i = 0; i + 1 < l.length; i++) { const L = Math.hypot(l[i + 1][0] - l[i][0], l[i + 1][1] - l[i][1]); for (let d = 0; d <= L + 20; d += 20) { const t = Math.min(1, d / (L || 1)); segs.at(l[i][0] + (l[i + 1][0] - l[i][0]) * t, l[i][1] + (l[i + 1][1] - l[i][1]) * t).push([l[i], l[i + 1], w]); } } }
  const free = (x: number, z: number) => {
    for (const [dx, dz] of [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]]) for (const q of blocked.map.get(`${Math.floor((x + dx) / 40)},${Math.floor((z + dz) / 40)}`) ?? []) if (pointInRing(x + dx, z + dz, q)) return false;
    for (const [a, b, w] of segs.map.get(`${Math.floor(x / 40)},${Math.floor(z / 40)}`) ?? []) { const L = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / L)); if (Math.hypot(x - a[0] - (b[0] - a[0]) * t, z - a[1] - (b[1] - a[1]) * t) < w / 2 + 1.2) return false; }
    return true;
  };
  for (const g of city.greens) {
    if (g.k === 'grass') continue;
    const q = unpack(g.o), hs = (g.h ?? []).map(unpack), a = area(q), n = Math.min(1400, Math.floor(a / (g.k === 'wood' ? 75 : 420)));
    const x0 = Math.min(...q.map((p) => p[0])), x1 = Math.max(...q.map((p) => p[0])), z0 = Math.min(...q.map((p) => p[1])), z1 = Math.max(...q.map((p) => p[1]));
    const box = (x1 - x0) * (z1 - z0), tries = Math.floor((n * box) / Math.max(a, 1));
    for (let i = 0; i < Math.min(tries, 6000); i++) { const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0); if (pointInRing(x, z, q) && !hs.some((h) => pointInRing(x, z, h)) && free(x, z)) put(x, z, 0.8 + r() * 0.6, 5); }
  }
  return { near, far };
}

function crown(r: () => number, cards: number, R: number, H: number, y0: number, size: number): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [];
  const blobs = Array.from({ length: 7 }, (_, i) => { const a = (i / 6) * 6.28 + r(), q = i === 6 ? 0 : 0.5 + r() * 0.12; return [Math.cos(a) * R * q, y0 + H * (i === 6 ? 0.72 : 0.34 + r() * 0.3), Math.sin(a) * R * q, 0.5 + r() * 0.14]; });
  const cy = y0 + H * 0.45;
  for (let i = 0; i < cards; i++) {
    const b = blobs[i % blobs.length], u = r() * 2 - 1, a = r() * 6.283, s = Math.sqrt(1 - u * u), q = R * b[3] * (0.72 + r() * 0.3);
    const c = [b[0] + Math.cos(a) * s * q, b[1] + u * q * (H / R / 2.3), b[2] + Math.sin(a) * s * q];
    const n = new THREE.Vector3(c[0], (c[1] - cy) * 1.1, c[2]).normalize();
    const f = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).normalize().lerp(n, 0.35).normalize(), t = new THREE.Vector3().crossVectors(f, new THREE.Vector3(r() - 0.5, 1, r() - 0.5)).normalize(), v = new THREE.Vector3().crossVectors(f, t), z = size * (0.75 + r() * 0.5), k = pos.length / 3;
    const depth = Math.min(1, Math.hypot(c[0], (c[1] - cy) * 1.5, c[2]) / R), sh = 0.42 + 0.58 * depth * depth + (c[1] - cy) / H * 0.3;
    for (const [p, q2] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      pos.push(c[0] + (t.x * p + v.x * q2) * z, c[1] + (t.y * p + v.y * q2) * z, c[2] + (t.z * p + v.z * q2) * z);
      nor.push(n.x, n.y, n.z); uv.push((p + 1) / 2, (q2 + 1) / 2); col.push(sh, sh, sh);
    }
    idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  return g;
}
function trunk(r: () => number): THREE.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
  const limb = (a: THREE.Vector3, b: THREE.Vector3, ra: number, rb: number, seg = 7) => {
    const d = b.clone().sub(a).normalize(), t = new THREE.Vector3(d.y, -d.x, 0.01).normalize(), v = new THREE.Vector3().crossVectors(d, t), k = pos.length / 3;
    for (let i = 0; i <= seg; i++) { const w = (i / seg) * 6.283, n = t.clone().multiplyScalar(Math.cos(w)).addScaledVector(v, Math.sin(w)); for (const [p, q] of [[a, ra], [b, rb]] as [THREE.Vector3, number][]) { pos.push(p.x + n.x * q, p.y + n.y * q, p.z + n.z * q); nor.push(n.x, n.y, n.z); uv.push((i / seg) * 2, p.y * 0.8); } }
    for (let i = 0; i < seg; i++) { const m = k + i * 2; idx.push(m, m + 2, m + 1, m + 1, m + 2, m + 3); }
  };
  const top = new THREE.Vector3((r() - 0.5) * 0.3, 3, (r() - 0.5) * 0.3);
  limb(new THREE.Vector3(0, -0.6, 0), new THREE.Vector3(0, 0.3, 0), 0.36, 0.24); limb(new THREE.Vector3(0, 0.3, 0), top, 0.24, 0.17);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.28 + r(); limb(top.clone().setY(2.2 + r()), new THREE.Vector3(Math.cos(a) * 1.9, 5 + r() * 1.8, Math.sin(a) * 1.9), 0.11, 0.03, 5); }
  limb(top, new THREE.Vector3(0, 7, 0), 0.17, 0.04, 6);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return g;
}

export function createVegetation(city: CityData, terrain: Terrain, scans: TextureSet): { object: THREE.Group; trunks: TreeSpot[]; update(t: number, eye: THREE.Vector3): void } {
  const object = new THREE.Group(), r = rng(99), tex = leafTexture(scans.leaves), bare = twigTexture(), time = { value: 0 };
  const leaf = new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.4, side: THREE.DoubleSide, vertexColors: true, roughness: 0.95, color: new THREE.Color(0.55, 0.62, 0.42) });
  leaf.onBeforeCompile = (s) => {
    s.uniforms.uT = time; s.uniforms.uGlow = SURFACE.uGlow; s.uniforms.uTwig = { value: bare }; s.uniforms.uBare = SURFACE.uSnow;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vec4 wo = instanceMatrix[3]; float sw = sin(uT * 1.3 + wo.x * 0.21 + wo.z * 0.17 + position.y * 0.35) * 0.05 + sin(uT * 3.1 + position.x * 2.3 + wo.x) * 0.02;
      transformed.xz += sw * vec2(1.0, 0.6) * max(0.0, position.y - 2.0) * 0.4;`);
    // Karty liści świecą jednakowo z obu stron i przepuszczają trochę światła.
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uGlow, uBare; uniform sampler2D uTwig;')
      // Liście opadają kępkami w miarę, jak przybywa śniegu; pod nimi są gołe gałęzie.
      .replace('#include <map_fragment>', `float bareHere = 0.0; vec4 twig = vec4(0.0);
        if (uBare > 0.001) { vec2 cl = floor(vMapUv * 9.0); bareHere = step(fract(sin(dot(cl, vec2(12.9898, 78.233)) + vColor.g * 41.0) * 43758.5453) * 0.98 + 0.01, uBare); twig = texture2D(uTwig, vMapUv);
          // Z daleka cienkie gałązki uśredniają się do zera; wzmocnienie utrzymuje gęstość korony.
          vec2 dx = dFdx(vMapUv) * 1024.0, dy = dFdy(vMapUv) * 1024.0; twig.a = min(1.0, twig.a * (1.0 + 0.36 * max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy)))))); }
        #include <map_fragment>`)
      .replace('#include <color_fragment>', '#include <color_fragment>\nif (bareHere > 0.5) diffuseColor = vec4(twig.rgb * (0.95 + 0.4 * vColor.g), twig.a);').replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); { vec3 eyeDir = normalize(vViewPosition); float back = dot(normal, eyeDir); if (back < 0.15) normal = normalize(normal + eyeDir * (0.15 - back)); } vec3 nonPerturbedNormal = normal;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(0.3, 0.32, 0.14) * uGlow;');
  };
  const bark = new THREE.MeshStandardMaterial({ color: '#b5a898', roughness: 1, map: scans.bark.map });
  const kinds = [0, 1, 2].map((k) => ({ hi: crown(r, 420, 2.9 + k * 0.35, 6.4 + k * 0.8, 2.3, 0.8), lo: crown(r, 34, 2.9 + k * 0.35, 6.4 + k * 0.8, 2.3, 1.85), t: trunk(r) }));
  const { near, far } = treeSpots(city), dyn: { hi: THREE.Object3D[]; lo: THREE.Object3D; x: number; z: number }[] = [];
  const place = (list: TreeSpot[], geo: THREE.BufferGeometry, mat: THREE.Material, cast: boolean) => {
    const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(), c = new THREE.Color();
    list.forEach((t, i) => {
      o.position.set(t.x, terrain.heightAt(t.x, t.z), t.z); o.rotation.y = t.x * 7.3 + t.z; o.scale.set(t.s, t.s * (0.9 + ((t.x * 13.7) % 1 + 1) % 1 * 0.3), t.s); o.updateMatrix(); m.setMatrixAt(i, o.matrix);
      if (mat === leaf) { const q = (((t.x * 3.1 + t.z * 1.7) % 1) + 1) % 1; m.setColorAt(i, c.setRGB(0.92 + q * 0.4, 1, 0.75 + (1 - q) * 0.3)); }
    });
    m.castShadow = cast; m.receiveShadow = true; m.computeBoundingSphere(); object.add(m);
    return m;
  };
  const group = (l: TreeSpot[], size: number) => { const t = new Tiles<TreeSpot[]>(size, () => []); for (const s of l) t.at(s.x, s.z).push(s); return t; };
  for (const [key, l] of group(near, 90).map) {
    const [x, z] = key.split(',').map((v) => (Number(v) + 0.5) * 90), hi: THREE.Object3D[] = [], lo = new THREE.Group();
    object.add(lo);
    kinds.forEach((k, i) => { const s = l.filter((t) => t.k === i); if (!s.length) return; hi.push(place(s, k.hi, leaf, true), place(s, k.t, bark, true)); lo.add(place(s, k.lo, leaf, true)); });
    dyn.push({ hi, lo, x, z });
  }
  for (const l of group(far, 700).map.values()) kinds.forEach((k, i) => { const s = l.filter((t) => t.k === i); if (s.length) place(s, k.lo, leaf, false); });
  return { object, trunks: near, update(t, eye) { time.value = t; for (const d of dyn) { const n = Math.hypot(d.x - eye.x, d.z - eye.z) < 85; d.lo.visible = !n; for (const h of d.hi) h.visible = n; } } };
}
