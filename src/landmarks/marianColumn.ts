import * as THREE from 'three';
import type { Materials } from '../world/materials.ts';
import { merge, part } from '../world/parts.ts';

/** Mariánský sloup na Rynku: stopnie, cokół z czterema narożnikami, kolumna i kapitel. Szczyt na 13,4 m. */
export const COLUMN = { x: 737.6, z: -62.9, top: 13.4, yaw: 0.36 };
export function createMarianColumn(mat: Materials, y: number): THREE.Mesh {
  const g: THREE.BufferGeometry[] = [], S = '#b5ab98', L = '#c6bdab', D = '#a1978a';
  const box = (w: number, h: number, at: number, c = S, x = 0, z = 0) => g.push(part(new THREE.BoxGeometry(w, h, w), c, { p: [x, at + h / 2, z] }));
  const turn = (r0: number, r1: number, h: number, at: number, c = S) => g.push(part(new THREE.CylinderGeometry(r1, r0, h, 28), c, { p: [0, at + h / 2, 0] }));
  box(6.4, 0.2, -0.05, D); box(5.7, 0.2, 0.15, D); box(5, 0.2, 0.35, D);
  box(2.2, 0.35, 0.55); box(1.9, 2.2, 0.9); box(2.25, 0.16, 3.1, L); box(2.05, 0.14, 3.26, L); box(1.5, 1.6, 3.4); box(1.8, 0.16, 5, L);
  for (const x of [-1.55, 1.55]) for (const z of [-1.55, 1.55]) { box(1.15, 0.25, 0.55, S, x, z); box(0.95, 1.45, 0.8, S, x, z); box(1.2, 0.14, 2.25, L, x, z); }
  for (const x of [-1, 1]) for (const z of [-1, 1]) g.push(part(new THREE.BoxGeometry(0.5, 0.7, 0.5), S, { p: [x, 1.5, z] }));
  turn(0.72, 0.72, 0.18, 5.16, L); turn(0.66, 0.56, 0.22, 5.34); turn(0.52, 0.42, 6.6, 5.56, '#bfb29c'); turn(0.44, 0.5, 0.12, 12.16, L); turn(0.42, 0.74, 0.7, 12.28); box(1.5, 0.16, 12.98, L); turn(0.5, 0.36, 0.28, 13.14);
  // Woluty i liście kapitelu.
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; g.push(part(new THREE.SphereGeometry(i % 2 ? 0.17 : 0.13, 8, 6), L, { p: [Math.cos(a) * 0.6, i % 2 ? 12.8 : 12.55, Math.sin(a) * 0.6], s: [1, 1.4, 1] })); }
  const m = new THREE.Mesh(merge(g), mat.trim); m.position.set(COLUMN.x, y, COLUMN.z); m.rotation.y = COLUMN.yaw; m.castShadow = m.receiveShadow = true; return m;
}
