import * as THREE from 'three';
import { merge, part, tube } from '../world/parts.ts';

/** Miejski rower z koszykiem; przód patrzy w -Z, koła stoją na y = 0. */
const R = 0.34, FZ = -0.54, BZ = 0.52;
function wheel(): THREE.BufferGeometry {
  const l = [part(new THREE.TorusGeometry(R - 0.018, 0.018, 8, 36), '#17171a', { r: [0, Math.PI / 2, 0] }), part(new THREE.TorusGeometry(R - 0.042, 0.009, 6, 36), '#c9ccd0', { r: [0, Math.PI / 2, 0] }), part(new THREE.CylinderGeometry(0.022, 0.022, 0.09, 10), '#9a9da3', { r: [0, 0, Math.PI / 2] })];
  for (let i = 0; i < 14; i++) l.push(part(new THREE.CylinderGeometry(0.0016, 0.0016, R - 0.05, 3), '#c9ccd0', { p: [i % 2 ? 0.014 : -0.014, Math.sin((i / 14) * 6.283) * (R / 2 - 0.02), Math.cos((i / 14) * 6.283) * (R / 2 - 0.02)], r: [Math.PI / 2 - (i / 14) * 6.283, 0, 0] }));
  return merge(l);
}
function frame(c: string): THREE.BufferGeometry {
  const seat: [number, number, number] = [0, 0.82, 0.2], bb: [number, number, number] = [0, 0.29, 0.03], head: [number, number, number] = [0, 0.8, -0.36], low: [number, number, number] = [0, 0.66, -0.39];
  const l = [tube([seat, bb], 0.017, c, 8), tube([low, [0, 0.45, -0.2], bb], 0.02, c, 8, true), tube([[0, 0.76, -0.365], [0, 0.55, -0.14], [0, 0.5, 0.1]], 0.015, c, 8, true), tube([low, head], 0.021, c, 8)];
  for (const x of [-0.055, 0.055]) l.push(tube([[x * 0.4, 0.29, 0.05], [x, R, BZ]], 0.01, c), tube([[x * 0.4, 0.74, 0.18], [x, R, BZ]], 0.009, c), tube([[x, 0.72, 0.3], [x, 0.74, 0.72]], 0.006, '#2a2b2e'), tube([[x, 0.74, 0.66], [x, R, BZ]], 0.005, '#2a2b2e'));
  const guard = (z: number, a0: number, a1: number) => part(new THREE.CylinderGeometry(R + 0.03, R + 0.03, 0.055, 22, 1, true, a0, a1), '#24262b', { p: [0, R, z], r: [0, 0, Math.PI / 2] });
  l.push(guard(BZ, 0.2, 2.6), part(new THREE.CylinderGeometry(0.09, 0.09, 0.008, 22), '#8d9096', { p: [0.045, 0.29, 0.03], r: [0, 0, Math.PI / 2] }), part(new THREE.BoxGeometry(0.012, 0.09, 0.5), '#2a2b2e', { p: [0.062, 0.31, 0.27], r: [-0.08, 0, 0] }));
  l.push(part(new THREE.CapsuleGeometry(0.075, 0.13, 4, 10), '#5b3a24', { p: [0, 0.94, 0.24], r: [Math.PI / 2, 0, 0], s: [1.15, 1, 0.45] }), tube([seat, [0, 0.93, 0.235]], 0.013, '#b9bcc2'), part(new THREE.BoxGeometry(0.13, 0.012, 0.42), '#2a2b2e', { p: [0, 0.745, 0.52] }), part(new THREE.BoxGeometry(0.05, 0.05, 0.02), '#b3201c', { p: [0, 0.7, 0.75] }));
  return merge(l);
}
function steer(c: string): THREE.BufferGeometry {
  const l = [tube([[0, 0.78, -0.365], [0, 1.03, -0.33]], 0.013, '#b9bcc2', 8), tube([[-0.29, 1.06, -0.1], [-0.27, 1.08, -0.25], [0, 1.03, -0.34], [0.27, 1.08, -0.25], [0.29, 1.06, -0.1]], 0.011, '#b9bcc2', 8, true)];
  for (const x of [-0.29, 0.29]) l.push(part(new THREE.CylinderGeometry(0.017, 0.017, 0.12, 10), '#5b3a24', { p: [x, 1.06, -0.1], r: [Math.PI / 2, 0, 0] }));
  for (const x of [-0.05, 0.05]) l.push(tube([[x * 0.6, 0.7, -0.39], [x, R, FZ]], 0.011, c));
  l.push(part(new THREE.CylinderGeometry(R + 0.03, R + 0.03, 0.055, 22, 1, true, 0.7, 2.1), '#24262b', { p: [0, R, FZ], r: [0, 0, Math.PI / 2] }), part(new THREE.SphereGeometry(0.045, 12, 8), '#d9dce0', { p: [0, 0.88, -0.44] }));
  // Wiklinowy kosz.
  for (let i = 0; i < 6; i++) { const y = 0.86 + i * 0.038, w = 0.15 + i * 0.006, d = 0.1 + i * 0.004; l.push(tube([[-w, y, -0.55 - d], [w, y, -0.55 - d], [w, y, -0.55 + d], [-w, y, -0.55 + d], [-w, y, -0.55 - d]], 0.007, '#a9814f', 4)); }
  for (let i = 0; i < 22; i++) { const a = (i / 22) * 4, s = Math.floor(a), t = (a - s) * 2 - 1, q = s === 0 ? [t, -1] : s === 1 ? [1, t] : s === 2 ? [-t, 1] : [-1, -t]; l.push(tube([[q[0] * 0.15, 0.85, -0.55 + q[1] * 0.1], [q[0] * 0.18, 1.06, -0.55 + q[1] * 0.12]], 0.005, '#94703f', 3)); }
  l.push(part(new THREE.BoxGeometry(0.3, 0.012, 0.2), '#94703f', { p: [0, 0.85, -0.55] }));
  return merge(l);
}
const COLORS = ['#7d2f2b', '#2f5a52', '#d8c9a3', '#30435f'];
export const bikeMaterial = () => new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.35, roughness: 0.38, side: THREE.DoubleSide });
export function parkedBikeGeometry(k: number): THREE.BufferGeometry { const w = wheel(), c = COLORS[k % COLORS.length], f = w.clone().translate(0, R, FZ), b = w.clone().translate(0, R, BZ); return merge([frame(c), steer(c), f, b]); }

/** Rower, na którym jedzie gracz: kręcą się koła i skręca kierownica. */
export class RidingBike {
  readonly object = new THREE.Group(); private readonly fork = new THREE.Group(); private readonly wheels: THREE.Mesh[]; private readonly crank: THREE.Mesh;
  constructor(m: THREE.Material) {
    const mk = (g: THREE.BufferGeometry) => { const q = new THREE.Mesh(g, m); q.castShadow = q.receiveShadow = true; return q; }, f = mk(wheel()), b = mk(wheel());
    // Oś skrętu przechodzi przez główkę ramy.
    const s = mk(steer(COLORS[0])); this.fork.position.set(0, 0, -0.38); s.position.z = 0.38; f.position.set(0, R, FZ + 0.38); this.fork.add(s, f); b.position.set(0, R, BZ);
    this.crank = mk(merge([part(new THREE.BoxGeometry(0.02, 0.32, 0.025), '#9a9da3', {}), part(new THREE.BoxGeometry(0.1, 0.02, 0.08), '#1c1c1f', { p: [0.09, 0.16, 0] }), part(new THREE.BoxGeometry(0.1, 0.02, 0.08), '#1c1c1f', { p: [-0.09, -0.16, 0] })])); this.crank.position.set(0, 0.29, 0.03);
    this.wheels = [f, b]; this.object.add(mk(frame(COLORS[0])), this.fork, b, this.crank); this.object.rotation.order = 'YXZ'; this.object.visible = false;
  }
  /** Ułamek obrotu korby 0..1, wspólny dla pedałów i nóg. */
  static turn(travelled: number) { const t = travelled / R / 2.4 / (Math.PI * 2); return t - Math.floor(t); }
  update(x: number, y: number, z: number, yaw: number, lean: number, travelled: number, steering: number) {
    this.object.position.set(x, y, z); this.object.rotation.set(0, yaw, lean);
    for (const w of this.wheels) w.rotation.x = -travelled / R;
    this.crank.rotation.x = -travelled / R / 2.4; this.fork.rotation.y = steering;
  }
}

/** Rowery porzucone przez gracza. Zabrany wraca do zapasu i służy przy następnym zsiadaniu. */
export class LooseBikes {
  readonly object = new THREE.Group(); private readonly spare: RidingBike[] = []; private readonly m = bikeMaterial();
  constructor() { const b = new RidingBike(this.m); this.spare.push(b); this.object.add(b.object); }
  leave(at: { x: number; y: number; z: number; yaw: number }): { hide(v: boolean): void } {
    let b = this.spare.pop(); if (!b) { b = new RidingBike(this.m); this.object.add(b.object); } const bike = b;
    bike.update(at.x, at.y, at.z, at.yaw, 0.09, 0, 0.25); bike.object.visible = true;
    return { hide: (v) => { if (v === !bike.object.visible) return; bike.object.visible = !v; if (v) this.spare.push(bike); else this.spare.splice(this.spare.indexOf(bike), 1); } };
  }
}
