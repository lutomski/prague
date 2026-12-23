import * as THREE from 'three';
import { merge, part, tube } from '../world/parts.ts';

/** Liczba klatek jednego ruchu miecha; te same wzory ma `play_accordion` w `scripts/build-people.py`. */
export const BEAT = 24;
const TREBLE = -0.12, HEIGHT = 1.15, DEPTH = 0.27;
/** Zewnętrzna ściana strony basowej, od osi ciała w lewo grającego. */
export const bassSide = (frame: number) => 0.09 + 0.15 * (0.5 - 0.5 * Math.cos((2 * Math.PI * frame) / BEAT));
const B = new THREE.BoxGeometry(1, 1, 1), box = (c: string, p: [number, number, number], s: [number, number, number]) => part(B, c, { p, s });

/** Akordeon w układzie grającego: +z przed nim, +x po jego lewej. */
export class Accordion {
  readonly object = new THREE.Group(); readonly keys: THREE.Mesh; readonly bass: THREE.Mesh; private readonly bellows: THREE.Mesh;
  constructor() {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.05 }), RED = '#7d1a17', CHROME = '#b9b6ae', BLACK = '#171516';
    const keys = [box(RED, [-0.055, 0, 0], [0.11, 0.42, 0.18]), box(CHROME, [-0.055, 0, 0.092], [0.075, 0.36, 0.006]), box(CHROME, [-0.002, 0, 0], [0.008, 0.425, 0.185]), box(RED, [-0.145, 0, 0.055], [0.075, 0.4, 0.05])];
    for (let i = 0; i < 19; i++) keys.push(box('#ece7da', [-0.152, -0.185 + i * 0.0206, 0.085], [0.09, 0.019, 0.014])); for (let i = 0; i < 18; i++) if (i % 7 !== 2 && i % 7 !== 6) keys.push(box(BLACK, [-0.135, -0.175 + i * 0.0206, 0.096], [0.055, 0.011, 0.012]));
    for (let i = 0; i < 7; i++) keys.push(box(BLACK, [-0.055, -0.15 + i * 0.05, 0.096], [0.05, 0.012, 0.004]));
    // Pasy na ramionach.
    for (const x of [-0.13, 0.13]) for (const d of [-0.012, 0, 0.012]) keys.push(tube(([[1.33, 0.19], [1.41, 0.158], [1.475, 0.105], [1.515, 0.04], [1.52, -0.03], [1.475, -0.1], [1.36, -0.145], [1.2, -0.15]] as const).map(([y, z]): [number, number, number] => [x * (y > 1.45 ? 1.08 : 1) + d - TREBLE, y - HEIGHT, z - DEPTH]), 0.009, BLACK));
    this.keys = new THREE.Mesh(merge(keys), m); this.keys.position.set(TREBLE, HEIGHT, DEPTH);
    const bass = [box(RED, [-0.045, 0, 0], [0.09, 0.4, 0.18]), box(CHROME, [-0.088, 0, 0], [0.008, 0.405, 0.185]), box(BLACK, [0.022, 0, 0.0], [0.006, 0.36, 0.05])];
    for (let i = 0; i < 12; i++) for (let j = 0; j < 4; j++) bass.push(part(new THREE.CylinderGeometry(0.005, 0.005, 0.01, 6), '#ece7da', { p: [0.004, -0.15 + i * 0.027, 0.03 + j * 0.016], r: [0, 0, Math.PI / 2] }));
    this.bass = new THREE.Mesh(merge(bass), m); this.bass.position.set(0, HEIGHT, DEPTH);
    // Miech o jednostkowej szerokości, rozciągany skalą.
    this.bellows = new THREE.Mesh(merge(Array.from({ length: 13 }, (_, i) => box(i % 2 ? BLACK : '#4a1210', [(i + 0.5) / 13, 0, 0], [1 / 13, i % 2 ? 0.355 : 0.385, i % 2 ? 0.14 : 0.165]))), m); this.bellows.position.set(TREBLE, HEIGHT, DEPTH);
    for (const o of [this.keys, this.bass, this.bellows]) { o.castShadow = o.receiveShadow = true; this.object.add(o); } this.set(0);
  }
  set(frame: number) { const x = bassSide(frame); this.bass.position.x = x; this.bellows.scale.x = x - 0.09 - TREBLE; }
}
