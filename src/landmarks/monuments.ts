import * as THREE from 'three';
import type { Materials } from '../world/materials.ts';
import { merge, tube } from '../world/parts.ts';
import type { Shapes } from './bridgeSaints.ts';
import { dress, grain, weather } from './bridgeSaints.ts';
import { COLUMN } from './marianColumn.ts';

/** Pomniki na placach z `scripts/build-saints.py`: Jan Hus, Karol IV i figury Kolumny Mariackiej. */
export const MONUMENTS = ['hus', 'karel', 'maria', 'andel'] as const;
export type Monument = (typeof MONUMENTS)[number];
export const HUS = { x: 752, z: -88, yaw: -0.35 }, CHARLES = { x: 207.3, z: 55.3, yaw: 0.15, fence: 3.4 };

/** Słupki kolizji: owalny cokół Husa, płotek Karola i stopnie kolumny. */
export function monumentPosts(): { x: number; z: number; r: number }[] {
  const c = Math.cos(HUS.yaw), s = Math.sin(HUS.yaw); return [...[-4.2, -2.1, 0, 2.1, 4.2].map((u) => ({ x: HUS.x + c * u, z: HUS.z - s * u, r: Math.abs(u) > 4 ? 3.3 : 4.7 })), { x: CHARLES.x, z: CHARLES.z, r: CHARLES.fence }, { x: COLUMN.x, z: COLUMN.z, r: 3 }];
}

function fence(r: number): THREE.BufferGeometry {
  const n = 56, l: THREE.BufferGeometry[] = [], at = (i: number, y: number): [number, number, number] => [Math.sin((i / n) * Math.PI * 2) * r, y, Math.cos((i / n) * Math.PI * 2) * r];
  for (let i = 0; i < n; i++) l.push(tube([at(i, 0), at(i, i % 7 ? 1 : 1.18)], i % 7 ? 0.014 : 0.035, '#23282a', 5)); for (const y of [0.14, 0.86]) for (let i = 0; i < n; i++) l.push(tube([at(i, y), at(i + 1, y)], 0.014, '#23282a', 4)); return merge(l);
}

export function createMonuments(models: Shapes<Monument>, mat: Materials, ground: (x: number, z: number) => number): { object: THREE.Group; update(x: number, z: number): void } {
  const object = new THREE.Group(); object.name = 'pomniki';
  const bronze = grain(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.35, roughness: 0.62 })), sand = grain(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 })), gold = new THREE.MeshStandardMaterial({ color: '#d2a141', metalness: 0.8, roughness: 0.36, side: THREE.DoubleSide }), iron = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.5, roughness: 0.6 });
  const cast = new THREE.MeshStandardMaterial({ color: '#46544d', metalness: 0.4, roughness: 0.6 }), parts: { near: THREE.Object3D; far: THREE.Object3D; x: number; z: number }[] = [];
  weather(models.hus.stone!, '#71897b', 2, '#1d2722'); weather(models.hus.far!, '#71897b', 2, '#1d2722'); weather(models.karel.stone!, '#5b7468', 5, '#161d1a'); weather(models.karel.far!, '#5b7468', 5, '#161d1a'); for (const k of ['maria', 'andel'] as const) for (const q of ['stone', 'far'] as const) weather(models[k][q]!, '#cdb88f', 3, '#6b5c45');
  dress(models.hus.base!, '#6d655c', 0.2); dress(models.maria.base!, '#c0b295', 0.2); dress(models.andel.base!, '#c0b295', 0.2);
  const add = (k: Monument, x: number, y: number, z: number, yaw: number, s: number, m: THREE.Material, base: THREE.Material) => {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = yaw; g.scale.setScalar(s); g.name = k; object.add(g);
    const put = (q: THREE.BufferGeometry, t: THREE.Material) => { const o = new THREE.Mesh(q, t); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
    put(models[k].base!, base); if (models[k].gold) put(models[k].gold!, gold); parts.push({ near: put(models[k].stone!, m), far: put(models[k].far!, m), x, z }); return g;
  };
  add('hus', HUS.x, ground(HUS.x, HUS.z) - 0.05, HUS.z, HUS.yaw, 1, bronze, mat.stone);
  const c = add('karel', CHARLES.x, ground(CHARLES.x, CHARLES.z) - 0.05, CHARLES.z, CHARLES.yaw, 1, bronze, cast), f = new THREE.Mesh(fence(CHARLES.fence - 0.15), iron); f.castShadow = true; c.add(f);
  const y = ground(COLUMN.x, COLUMN.z), C = Math.cos(COLUMN.yaw), S = Math.sin(COLUMN.yaw); add('maria', COLUMN.x, y + COLUMN.top, COLUMN.z, COLUMN.yaw - Math.PI / 2 + 0.36, 1.3, sand, mat.stone);
  for (const a of [-1.55, 1.55]) for (const b of [-1.55, 1.55]) add('andel', COLUMN.x + a * C + b * S, y + 2.39, COLUMN.z - a * S + b * C, Math.atan2(a, b) + COLUMN.yaw, 0.95, sand, mat.stone);
  return { object, update(px, pz) { for (const q of parts) { const near = Math.hypot(q.x - px, q.z - pz) < 60; q.near.visible = near; q.far.visible = !near; } } };
}
