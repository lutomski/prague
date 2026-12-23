import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { rng } from '../data/geo.ts';
import type { P2 } from '../data/geo.ts';
import type { CollisionWorld } from '../physics/collision.ts';
import { merge, part, tube } from '../world/parts.ts';

const matte = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
const B = (w: number, h: number, d: number, r = 0) => (r ? new RoundedBoxGeometry(w, h, d, 4, r) : new THREE.BoxGeometry(w, h, d));

/** Rower wodny albo łódka z ławkami. */
function rowBoat(c: string): THREE.Group {
  const s = new THREE.Shape(); s.moveTo(-0.5, -1.9); s.lineTo(0.5, -1.9); s.quadraticCurveTo(0.95, 0, 0, 2.4); s.quadraticCurveTo(-0.95, 0, -0.5, -1.9);
  const hole = s.clone(); void hole; const g = new THREE.Group(), inner = new THREE.ShapeGeometry(s).rotateX(Math.PI / 2).scale(0.9, 1, 0.92), outer = new THREE.ExtrudeGeometry(s, { depth: 0.55, bevelEnabled: false }).rotateX(Math.PI / 2).translate(0, 0.42, 0);
  const l = [part(outer, c), part(inner, '#a57b4e', { p: [0, 0.435, 0] }), part(B(1.15, 0.05, 0.32), '#8a6238', { p: [0, 0.55, -0.6] }), part(B(1.05, 0.05, 0.32), '#8a6238', { p: [0, 0.55, 0.7] })]; for (const x of [-1, 1]) l.push(tube([[x * 0.6, 0.6, 0], [x * 1.9, 0.12, -0.5]], 0.025, '#c49a63'));
  const m = new THREE.Mesh(merge(l), matte); m.castShadow = true; g.add(m); return g;
}
function swan(): THREE.BufferGeometry {
  const W = '#f7f5ef', l = [part(new THREE.SphereGeometry(0.3, 18, 12), W, { p: [0, 0.14, 0], s: [0.85, 0.68, 1.55] }), tube([[0, 0.2, 0.36], [0, 0.42, 0.52], [0, 0.66, 0.46], [0, 0.8, 0.44], [0, 0.86, 0.54]], 0.05, W, 9, true), part(new THREE.SphereGeometry(0.068, 12, 8), W, { p: [0, 0.86, 0.55], s: [0.9, 0.95, 1.3] }), part(new THREE.ConeGeometry(0.03, 0.14, 8), '#e08a3c', { p: [0, 0.835, 0.67], r: [1.75, 0, 0] }), part(new THREE.SphereGeometry(0.02, 6, 5), '#1a1a1a', { p: [0, 0.872, 0.61] }), part(new THREE.ConeGeometry(0.13, 0.3, 10), W, { p: [0, 0.2, -0.5], r: [-1.2, 0, 0] })];
  for (const x of [-1, 1]) l.push(part(new THREE.SphereGeometry(0.24, 14, 9), '#efece4', { p: [x * 0.13, 0.25, -0.08], r: [0.18, x * -0.08, 0], s: [0.45, 0.6, 1.6] }));
  return merge(l);
}
interface Floater { o: THREE.Object3D; path: P2[]; k: number; v: number; bob: number }
export class River {
  readonly object = new THREE.Group(); private readonly list: Floater[] = []; private t = 0;
  constructor(world: CollisionWorld) {
    const r = rng(8);
    // Środek nurtu: najszerszy przedział wody w kolejnych wierszach.
    const rows: { z: number; a: number; b: number }[] = [];
    for (let z = -560; z <= 400; z += 12) { let best = { z, a: 0, b: 0 }, s: number | null = null; for (let x = -420; x <= 460; x += 3) { const w = world.inRiver(x, z); if (w && s === null) s = x; if ((!w || x >= 458) && s !== null) { if (x - s > best.b - best.a) best = { z, a: s, b: x }; s = null; } } if (best.b - best.a > 45) rows.push(best); }
    const line = (z0: number, z1: number, u: number): P2[] => rows.filter((q) => q.z >= z0 && q.z <= z1).map((q) => [q.a + (q.b - q.a) * u, q.z]);
    const loop = (z0: number, z1: number, a: number, b: number) => { const p = [...line(z0, z1, a), ...line(z0, z1, b).reverse()]; return p.length > 5 ? new THREE.CatmullRomCurve3(p.map((q) => new THREE.Vector3(q[0], 0, q[1])), true, 'centripetal').getSpacedPoints(240).map((q): P2 => [q.x, q.z]) : []; };
    const add = (o: THREE.Object3D, path: P2[], k: number, v: number, bob: number) => { if (path.length) { this.object.add(o); this.list.push({ o, path, k, v, bob }); } };
    ['#c8463a', '#e8e2d2', '#3b6a8c', '#d9a93c', '#4b7f5b'].forEach((c, i) => add(rowBoat(c), loop(110, 380, 0.2 + i * 0.06, 0.5 + i * 0.07), r(), 0.5 + r() * 0.3, 0.05));
    const sg = swan(), m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
    for (let i = 0; i < 22; i++) { const q = new THREE.Mesh(sg, m); q.castShadow = true; q.scale.setScalar(1 + r() * 0.2); const n = i < 15, z0 = n ? -190 + r() * 90 : 100 + r() * 60, u = 0.03 + r() * 0.09; add(q, loop(z0, z0 + 40, u, u + 0.03 + r() * 0.03), r(), 0.12 + r() * 0.15, 0.015); }
  }
  /** Rowery wodne i łódki wracają na noc do przystani, ale nie na oczach gracza. */
  update(dt: number, boats: boolean, hidden: (x: number, z: number) => boolean) {
    this.t += dt;
    for (const [i, f] of this.list.entries()) { if (i < 5 && f.o.visible !== boats && hidden(f.o.position.x, f.o.position.z)) f.o.visible = boats; const n = f.path.length, a = f.path[Math.floor(f.k * n) % n], b = f.path[(Math.floor(f.k * n) + 1) % n], c = f.path[(Math.floor(f.k * n) + 3) % n], u = (f.k * n) % 1, L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 0.1; f.k = (f.k + (f.v * Math.min(dt, 0.1)) / L / n) % 1; f.o.position.set(a[0] + (b[0] - a[0]) * u, Math.sin(this.t * 0.9 + f.k * 90) * f.bob, a[1] + (b[1] - a[1]) * u); const w = Math.atan2(c[0] - a[0], c[1] - a[1]), y = f.o.rotation.y, d = ((w - y + Math.PI * 3) % (Math.PI * 2)) - Math.PI; f.o.rotation.y = y + d * Math.min(1, dt * 1.2); f.o.rotation.z = Math.sin(this.t * 0.7 + f.k * 50) * f.bob * 0.4; }
  }
}

interface Bird { x: number; y: number; z: number; hx: number; hz: number; yaw: number; fly: number; vx: number; vz: number; t: number; out: boolean }
/** Gołębie: dziobią bruk, a spłoszone odlatują i siadają kawałek dalej. */
export class Pigeons {
  readonly object = new THREE.Group(); scared = false; private readonly birds: Bird[] = []; private readonly body: THREE.InstancedMesh; private readonly wing: THREE.InstancedMesh; private readonly r = rng(3); private readonly world: CollisionWorld;
  constructor(world: CollisionWorld, flocks: { at: P2; n: number }[]) {
    this.world = world; const g = '#7d838e', d = '#5a606c';
    const b = merge([part(new THREE.SphereGeometry(0.075, 12, 9), g, { p: [0, 0.13, 0], r: [-0.2, 0, 0], s: [0.85, 0.85, 1.6] }), part(new THREE.SphereGeometry(0.045, 10, 8), '#4a5a5c', { p: [0, 0.2, 0.1], s: [0.9, 1.3, 0.9] }), part(new THREE.SphereGeometry(0.036, 10, 8), d, { p: [0, 0.255, 0.13] }), part(new THREE.ConeGeometry(0.01, 0.04, 6), '#2c2c2c', { p: [0, 0.248, 0.175], r: [1.7, 0, 0] }), part(new THREE.BoxGeometry(0.07, 0.01, 0.14), d, { p: [0, 0.12, -0.17], r: [0.15, 0, 0] }), part(new THREE.CylinderGeometry(0.004, 0.004, 0.08, 4), '#b5524a', { p: [0.025, 0.04, 0.01] }), part(new THREE.CylinderGeometry(0.004, 0.004, 0.08, 4), '#b5524a', { p: [-0.025, 0.04, 0.01] })]);
    const w = merge([part(new THREE.SphereGeometry(0.1, 10, 6), '#969ca6', { p: [0.1, 0, -0.02], s: [1.1, 0.12, 0.75] })]);
    const n = flocks.reduce((s, f) => s + f.n, 0); this.body = new THREE.InstancedMesh(b, matte, n); this.wing = new THREE.InstancedMesh(w, matte, n * 2);
    for (const m of [this.body, this.wing]) { m.frustumCulled = false; m.castShadow = true; this.object.add(m); }
    for (const f of flocks) for (let i = 0; i < f.n; i++) { const a = this.r() * 6.28, q = Math.sqrt(this.r()) * 6, x = f.at[0] + Math.cos(a) * q, z = f.at[1] + Math.sin(a) * q; this.birds.push({ x, z, y: world.groundAt(x, z, 1e9), hx: f.at[0], hz: f.at[1], yaw: a * 3, fly: 0, vx: 0, vz: 0, t: this.r() * 9, out: true }); }
  }
  update(dt: number, p: { x: number; z: number; speed: number }, awake: boolean, hidden: (x: number, z: number) => boolean) {
    dt = Math.min(dt, 0.1); this.scared = false; const o = new THREE.Object3D(), w = new THREE.Object3D(), r = this.r; o.rotation.order = 'YXZ';
    this.birds.forEach((b, i) => {
      if (b.out !== awake && hidden(b.x, b.z)) b.out = awake; o.scale.setScalar(b.out ? 1 : 0);
      b.t += dt; const g = this.world.groundAt(b.x, b.z, b.y + 0.5), d = Math.hypot(b.x - p.x, b.z - p.z);
      if (b.out && b.fly <= 0 && d < 1.6 + p.speed * 0.9) { b.fly = 2.6 + r() * 2.4; const a = Math.atan2(b.x - p.x, b.z - p.z) + (r() - 0.5); b.vx = Math.sin(a) * (4 + r() * 2); b.vz = Math.cos(a) * (4 + r() * 2); this.scared = true; }
      let pitch = 0, flap = 0;
      if (b.fly > 0) { b.fly -= dt; const back = 0.7 * dt; b.vx += (b.hx - b.x) * back * 0.35; b.vz += (b.hz - b.z) * back * 0.35; const nx = b.x + b.vx * dt, nz = b.z + b.vz * dt; if (this.world.blocked(nx, nz, g)) { b.vx *= -1; b.vz *= -1; } else { b.x = nx; b.z = nz; } const goal = b.fly > 1.1 ? 3.6 + (i % 5) * 0.4 : 0; b.y += (g + goal - b.y) * Math.min(1, dt * 1.9); b.yaw = Math.atan2(b.vx, b.vz); flap = Math.sin(b.t * 34) * 0.95; pitch = -0.25; if (b.fly <= 0 && b.y - g > 0.15) b.fly = 0.05; }
      else { b.y = g; const k = (b.t * 0.45 + i * 0.37) % 1; if (k < 0.3) { const s = 0.22 * dt; b.x += Math.sin(b.yaw) * s; b.z += Math.cos(b.yaw) * s; } else if (k > 0.55) pitch = Math.max(0, Math.sin(b.t * 9)) * 0.75; else if (r() < dt * 1.5) b.yaw = Math.atan2(b.hx - b.x, b.hz - b.z) + (r() - 0.5) * 4; }
      o.position.set(b.x, b.y, b.z); o.rotation.set(pitch, b.yaw, 0); o.updateMatrix(); this.body.setMatrixAt(i, o.matrix);
      for (const s of [0, 1]) { w.position.set(s ? -0.035 : 0.035, 0.16, 0); w.rotation.set(0, b.fly > 0 ? 0 : s ? -1.2 : 1.2, (s ? -1 : 1) * flap); w.scale.set((s ? -1 : 1) * (b.fly > 0 ? 1.35 : 0.8), 1, 1); w.updateMatrix(); this.wing.setMatrixAt(i * 2 + s, w.matrix.premultiply(o.matrix)); }
    });
    this.body.instanceMatrix.needsUpdate = this.wing.instanceMatrix.needsUpdate = true;
  }
}
