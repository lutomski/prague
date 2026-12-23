import * as THREE from 'three';
import { CAR, CARS, DOORS, TRACK } from './line.ts';
import type { Train } from './line.ts';
import { TRAINS, lit } from './light.ts';
import { SEATS } from './passengers.ts';
import { Shell } from './build.ts';
import { tube } from '../world/parts.ts';

/** Souprava 81-71M: biały wóz z czerwonym pasem i drzwiami, w środku fioletowe siedzenia i czerwone poręcze. */
type K = 'paint' | 'inner' | 'glass' | 'lamp';
const HALF = 9.4, W = 1.36, WHITE = '#e4e3de', RED = '#c3241c', DARK = '#15181b', BAYS = [[-9.4, -7.85], [-6.55, -3.05], [-1.75, 1.75], [3.05, 6.55], [7.85, 9.4]], MAX = 6;
function car(): Shell<K> {
  const s = new Shell<K>();
  for (const m of [1, -1]) {
    for (const [a, b] of BAYS) {
      const c = (a + b) / 2, L = b - a, w = L > 2 ? 2.7 : 0.85, side = (L - w) / 2;
      for (const [k, z, col] of [['paint', W - 0.015, WHITE], ['inner', W - 0.125, '#d9d7cf']] as [K, number, string][]) {
        s.box(k, [c, k === 'paint' ? 0.31 : 0.45, m * z], [L, k === 'paint' ? 1.18 : 0.9, 0.03], col); for (const e of [-1, 1]) s.box(k, [c + e * (L - side) / 2, 1.37, m * z], [side, 0.96, 0.03], col);
      }
      s.box('paint', [c, 0.7, m * (W + 0.003)], [L, 0.17, 0.008], RED); s.box('glass', [c, 1.37, m * (W - 0.05)], [w, 0.96, 0.012], DARK); for (const y of [0.9, 1.84]) s.box('inner', [c, y, m * (W - 0.07)], [w, 0.04, 0.11], '#8b8d8c'); for (const e of [-1, 1]) s.box('inner', [c + (e * w) / 2, 1.37, m * (W - 0.07)], [0.04, 0.98, 0.11], '#8b8d8c');
    }
    s.box('paint', [0, 2.11, m * (W - 0.015)], [HALF * 2, 0.52, 0.03], WHITE); s.box('inner', [0, 2.06, m * (W - 0.125)], [HALF * 2, 0.42, 0.03], '#d9d7cf'); s.box('paint', [0, 2.28, m * (W + 0.002)], [HALF * 2, 0.05, 0.01], RED);
    for (const d of DOORS) s.box('paint', [d, -0.13, m * (W - 0.015)], [1.3, 0.24, 0.03], '#3a3e41');
  }
  // Dach łukiem, sufit z dwoma pasami światła, podłoga i spód.
  s.run('paint', [[-W, 2.36], [-1.24, 2.52], [-0.8, 2.66], [0, 2.72], [0.8, 2.66], [1.24, 2.52], [W, 2.36]], -HALF, HALF, [0, 99], '#9a9d9d'); s.box('inner', [0, 2.29, 0], [HALF * 2, 0.03, 2.5], '#e2e0d8'); s.box('inner', [0, -0.015, 0], [HALF * 2, 0.03, 2.6], '#6f706d'); s.box('paint', [0, -0.42, 0], [HALF * 2 - 0.6, 0.36, 2.2], '#1c1f21');
  for (const m of [1, -1]) s.box('lamp', [0, 2.255, m * 0.56], [HALF * 2 - 0.8, 0.04, 0.15], '#ffffff');
  for (const e of [-1, 1]) { s.box('paint', [e * HALF, 1.05, 0], [0.04, 2.6, 2.7], '#cfcec8'); s.box('inner', [e * (HALF - 0.06), 1.14, 0], [0.04, 2.3, 2.5], '#d2d0c8'); s.box('inner', [e * (HALF - 0.09), 1.0, 0], [0.03, 1.95, 0.72], '#b9b7af'); s.box('inner', [e * (HALF - 0.115), 1.45, 0], [0.02, 0.7, 0.42], DARK); for (const b of [-0.95, 0.95]) for (const m of [1, -1]) s.box('paint', [e * 6.3 + b, -0.72, m * 0.76], [0.78, 0.7, 0.14], '#17191a'); }
  // Siedzenia parami naprzeciw siebie, przy oknach.
  for (const q of SEATS) { const f = q.yaw > 0 ? 1 : -1; s.box('inner', [q.u, 0.41, q.w], [0.46, 0.09, 0.7], '#57293a'); s.box('inner', [q.u - f * 0.02, 0.18, q.w], [0.32, 0.36, 0.56], '#8a8c8b'); s.box('inner', [q.u - f * 0.25, 0.78, q.w], [0.07, 0.7, 0.7], '#57293a'); s.box('inner', [q.u - f * 0.295, 0.8, q.w], [0.03, 0.78, 0.74], '#c9c7bf'); }
  return s;
}
function poles(): THREE.BufferGeometry[] {
  const g: THREE.BufferGeometry[] = []; for (const m of [1, -1]) { g.push(tube([[-8.6, 1.98, m * 0.62], [8.6, 1.98, m * 0.62]], 0.017, RED, 8)); for (const d of DOORS) for (const e of [-0.82, 0.82]) g.push(tube([[d + e, 0, m * 0.72], [d + e, 2.27, m * 0.72]], 0.017, RED, 8)); } return g;
}
/** Czoło wozu: biała maska, czarna szyba i światła. */
function nose(): Shell<K> {
  const s = new Shell<K>(); s.box('paint', [0.03, 1.05, 0], [0.1, 2.7, 2.7], WHITE); s.box('paint', [0.09, 1.55, 0], [0.03, 1.12, 2.44], '#0b0d0f'); s.box('paint', [0.09, 0.7, 0], [0.02, 0.17, 2.7], RED); s.box('paint', [0.09, -0.2, 0], [0.12, 0.3, 2.6], '#2a2d2f'); s.box('paint', [0.18, -0.42, 0], [0.4, 0.22, 0.34], '#17191a');
  for (const m of [1, -1]) { s.box('lamp', [0.1, 0.3, m * 0.86], [0.03, 0.16, 0.3], '#ffffff'); s.box('paint', [0.095, 0.3, m * 0.86], [0.02, 0.24, 0.4], '#101214'); s.box('paint', [0.13, 1.3, m * 0.5], [0.02, 0.5, 0.02], '#2c2f31'); } return s;
}
function leaf(k: 'paint' | 'inner'): Shell<K> { const s = new Shell<K>(), c = k === 'paint' ? RED : '#c23a30'; s.box(k, [0, 0.45, 0], [0.64, 0.88, 0.025], c); s.box(k, [0, 1.79, 0], [0.64, 0.12, 0.025], c); for (const e of [-1, 1]) s.box(k, [e * 0.27, 1.31, 0], [0.1, 0.86, 0.025], c); return s; }

export class TrainModel {
  readonly object = new THREE.Group(); private readonly cars: THREE.InstancedMesh[] = []; private readonly noses: THREE.InstancedMesh[] = []; private readonly leaves: { m: THREE.InstancedMesh; z: number }[] = []; private readonly m = new THREE.Matrix4(); private readonly q = new THREE.Matrix4();
  constructor() {
    const mat: Record<K, THREE.Material> = {
      paint: lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.1 })), inner: lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }), true), lamp: new THREE.MeshBasicMaterial({ color: new THREE.Color(4.2, 4.1, 3.8) }),
      glass: lit(new THREE.MeshStandardMaterial({ color: '#0e1214', roughness: 0.08, opacity: 0.2, transparent: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor }), true),
    };
    const add = (list: THREE.InstancedMesh[], g: THREE.BufferGeometry, m: THREE.Material, n: number) => { const i = new THREE.InstancedMesh(g, m, n); i.frustumCulled = false; i.count = 0; if (m === mat.glass) i.renderOrder = 5; list.push(i); this.object.add(i); return i; };
    for (const o of car().meshes(mat)) add(this.cars, o.geometry, o.material as THREE.Material, MAX * CARS); for (const g of poles()) add(this.cars, g, mat.inner, MAX * CARS); for (const o of nose().meshes(mat)) add(this.noses, o.geometry, o.material as THREE.Material, MAX * 2);
    const pane = new THREE.BoxGeometry(0.46, 0.86, 0.01).translate(0, 1.31, 0);
    for (const [k, z] of [['paint', W - 0.045], ['inner', W - 0.085]] as ['paint' | 'inner', number][]) for (const o of leaf(k).meshes(mat)) this.leaves.push({ m: add([], o.geometry, o.material as THREE.Material, MAX * CARS * 16), z }); this.leaves.push({ m: add([], pane, mat.glass, MAX * CARS * 16), z: W - 0.065 });
  }
  update(list: Train[], eye: number) {
    let c = 0, n = 0, d = 0; TRAINS.value.forEach((v) => v.set(1e6, 0));
    list.slice(0, MAX).forEach((t, i) => {
      TRAINS.value[i].set(t.x, t.dir); if (Math.abs(t.x - eye) > 330) return; const z = t.dir * TRACK, e = t.open * t.open * (3 - 2 * t.open);
      for (const s of [1, -1]) { this.m.makeRotationY(s > 0 ? 0 : Math.PI).setPosition(t.x + s * ((CARS / 2 - 0.5) * CAR + HALF), 0, z); for (const o of this.noses) o.setMatrixAt(n, this.m); n++; }
      for (let k = 0; k < CARS; k++) { const x = t.x + (k - (CARS - 1) / 2) * CAR; this.m.makeTranslation(x, 0, z); for (const o of this.cars) o.setMatrixAt(c, this.m); c++;
        for (const s of [1, -1]) for (const o of DOORS) for (const h of [1, -1]) { const slide = s === -t.dir ? e * 0.62 : 0; for (const l of this.leaves) l.m.setMatrixAt(d, this.q.makeTranslation(x + o + h * (0.325 + slide), 0, z + s * l.z)); d++; } }
    });
    const done = (o: THREE.InstancedMesh, k: number) => { o.count = k; o.visible = k > 0; o.instanceMatrix.needsUpdate = true; }; this.cars.forEach((o) => done(o, c)); this.noses.forEach((o) => done(o, n)); this.leaves.forEach((o) => done(o.m, d));
  }
}
