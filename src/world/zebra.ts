import * as THREE from 'three';
import type { CityData } from '../data/types.ts';
import { unpack } from '../data/geo.ts';
import type { P2 } from '../data/geo.ts';
import { MeshBuilder } from './builder.ts';
import type { Terrain } from './terrain.ts';

/** Jeden biały pas: środek i kierunek marszu. */
export interface Bar { x: number; z: number; ux: number; uz: number }
const EVERY = 1, WIDE = 0.5, LONG = 3.2;

/** Pasy przejść malowanych według mapy, tylko nad jezdnią. */
export function zebraBars(city: Pick<CityData, 'roads'>): Bar[] {
  const roads = city.roads.filter((r) => r.k === 'road' && !r.br && !r.tn).map((r) => { const l = unpack(r.p), xs = l.map((p) => p[0]), zs = l.map((p) => p[1]); return { l, h: r.w / 2, x0: Math.min(...xs) - r.w, x1: Math.max(...xs) + r.w, z0: Math.min(...zs) - r.w, z1: Math.max(...zs) + r.w }; });
  const onRoad = (x: number, z: number) => roads.some((r) => { if (x < r.x0 || x > r.x1 || z < r.z0 || z > r.z1) return false; for (let i = 0; i + 1 < r.l.length; i++) { const [a, b] = [r.l[i], r.l[i + 1]], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z) <= r.h - 0.2) return true; } return false; });
  const out: Bar[] = [];
  for (const r of city.roads) if (r.cr === 2) {
    const l = unpack(r.p); let left = EVERY / 2;
    for (let i = 0; i + 1 < l.length; i++) { const [a, b]: P2[] = [l[i], l[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!L) continue; const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L; let s = left; for (; s < L; s += EVERY) { const x = a[0] + ux * s, z = a[1] + uz * s; if (onRoad(x, z)) out.push({ x, z, ux, uz }); } left = s - L; }
  }
  return out;
}

export function zebra(city: CityData, terrain: Terrain): THREE.Mesh {
  const m = new MeshBuilder(), c = new THREE.Color('#d9d6cc');
  for (const b of zebraBars(city)) for (let k = 0; k < 3; k++) {
    // Trzy kawałki na pas, żeby układał się na pochyłej ulicy.
    const P = (u: number, v: number) => { const x = b.x + b.ux * u - b.uz * v, z = b.z + b.uz * u + b.ux * v; return [x, terrain.heightAt(x, z) + 0.018, z]; }, v0 = (k / 3 - 0.5) * LONG, v1 = ((k + 1) / 3 - 0.5) * LONG, h = WIDE / 2;
    m.quad(P(-h, v1), P(h, v1), P(h, v0), P(-h, v0), c, undefined, undefined, [0, 1, 0]);
  }
  // Starta farba: bruk i jego fugi prześwitują.
  const mesh = m.mesh(new THREE.MeshStandardMaterial({ blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, opacity: 0.66, depthWrite: false, vertexColors: true, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -1.5, polygonOffsetUnits: -1.5 }), false); mesh.receiveShadow = true; mesh.renderOrder = 1; return mesh;
}
