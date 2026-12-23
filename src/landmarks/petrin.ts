import * as THREE from 'three';
import type { Terrain } from '../world/terrain.ts';
import type { Materials } from '../world/materials.ts';
import { merge, part, tube } from '../world/parts.ts';

const X = -1136, Z = 366, C = '#6d665e', SIDES = 8;
/** Promień kratownicy na danej wysokości: szeroka stopa, smukły trzon. */
const radius = (y: number) => 3 + 6.6 * Math.exp(-y / 14);

/** Petřínská rozhledna: stalowa kratownica, dwa tarasy i latarnia na szczycie, razem 63,5 m. */
export function createPetrin(terrain: Terrain, mat: Materials): THREE.Mesh {
  const g: THREE.BufferGeometry[] = [], P = (i: number, y: number): [number, number, number] => { const a = ((i + 0.5) / SIDES) * Math.PI * 2, r = radius(y); return [Math.cos(a) * r, y, Math.sin(a) * r]; };
  const levels = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50];
  for (let k = 1; k < levels.length; k++) for (let i = 0; i < SIDES; i++) {
    const a = levels[k - 1], b = levels[k];
    g.push(tube([P(i, a), P(i, b)], 0.3, C, 5), tube([P(i, a), P(i + 1, b)], 0.12, C, 4), tube([P(i + 1, a), P(i, b)], 0.12, C, 4), tube([P(i, b), P(i + 1, b)], 0.14, C, 4));
  }
  const drum = (r0: number, r1: number, h: number, y: number, c = C) => g.push(part(new THREE.CylinderGeometry(r1, r0, h, SIDES * 2), c, { p: [0, y, 0] }));
  drum(1.1, 1.1, 50, 25, '#7d766c'); drum(5.4, 5.8, 1, 20); drum(4.6, 4.6, 2.6, 21.6, '#8b8478'); drum(5.9, 5, 0.6, 23.1);
  drum(3.4, 4.6, 1.2, 50.4); drum(4, 4, 3, 52.4, '#8b8478'); drum(4.8, 3.2, 0.9, 54.3); drum(2.1, 2.1, 2.6, 56, '#8b8478'); drum(2.6, 0.5, 2.2, 58.4); drum(0.18, 0.08, 4, 61.5);
  const m = new THREE.Mesh(merge(g), mat.trim); m.position.set(X, terrain.heightAt(X, Z) - 0.5, Z); return m;
}
