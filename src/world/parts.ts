import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Składanie małych modeli z kolorowanych brył w jedną geometrię. */
export interface Place { p?: [number, number, number]; r?: [number, number, number]; s?: [number, number, number] | number }
export function part(g: THREE.BufferGeometry, color: string, at: Place = {}): THREE.BufferGeometry {
  const q = g.index ? g.toNonIndexed() : g.clone(), s = at.s ?? 1, c = new THREE.Color(color);
  q.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...(at.p ?? [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(at.r ?? [0, 0, 0]), 'YXZ')), typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s)));
  const n = q.getAttribute('position').count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
  q.setAttribute('color', new THREE.BufferAttribute(col, 3));
  for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) q.deleteAttribute(k);
  return q;
}
export const merge = (l: THREE.BufferGeometry[]) => mergeGeometries(l)!;
export function tube(points: [number, number, number][], r: number, color: string, seg = 6, curve = false): THREE.BufferGeometry {
  const v = points.map((p) => new THREE.Vector3(...p));
  const path = curve ? new THREE.CatmullRomCurve3(v) : (() => { const c = new THREE.CurvePath<THREE.Vector3>(); for (let i = 1; i < v.length; i++) c.add(new THREE.LineCurve3(v[i - 1], v[i])); return c; })();
  return part(new THREE.TubeGeometry(path, curve ? points.length * 5 : points.length - 1 || 1, r, seg), color);
}

/** Stożek widzenia w rzucie z góry; bliskie rzeczy liczą się zawsze, bo rzucają cienie w kadr. */
export interface View { x: number; z: number; dx: number; dz: number; cos: number }
export function seen(v: View, x: number, z: number, near = 14): boolean { const a = x - v.x, b = z - v.z, d = Math.hypot(a, b); return d < near || a * v.dx + b * v.dz > d * v.cos - 3; }

/** Wiele kopii jednego modelu; rysowane tylko te w zasięgu wzroku. */
export class Field {
  readonly object = new THREE.Group();
  readonly items: { m: THREE.Matrix4; x: number; z: number; hidden?: boolean }[] = [];
  private readonly meshes: THREE.InstancedMesh[] = [];
  private ex = Infinity; private ez = Infinity; private ea = 9;
  private readonly models: { g: THREE.BufferGeometry; m: THREE.Material }[]; private readonly range: number; private readonly cast: boolean;
  constructor(models: { g: THREE.BufferGeometry; m: THREE.Material }[], range: number, cast = true) { this.models = models; this.range = range; this.cast = cast; }
  add(x: number, y: number, z: number, yaw = 0, s: number | [number, number, number] = 1) {
    this.items.push({ x, z, m: new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s)) });
    return this.items.length - 1;
  }
  dirty() { this.ex = Infinity; }
  update(eye: View) {
    if (!this.meshes.length) for (const { g, m } of this.models) { const i = new THREE.InstancedMesh(g, m, Math.max(1, this.items.length)); i.castShadow = this.cast; i.receiveShadow = true; i.frustumCulled = false; this.meshes.push(i); this.object.add(i); }
    const a = Math.atan2(eye.dx, eye.dz);
    if (Math.hypot(eye.x - this.ex, eye.z - this.ez) < 2 && Math.abs(Math.sin(a - this.ea)) < 0.05 && Math.cos(a - this.ea) > 0) return;
    this.ex = eye.x; this.ez = eye.z; this.ea = a;
    let n = 0;
    for (const t of this.items) if (!t.hidden && Math.hypot(t.x - eye.x, t.z - eye.z) < this.range && seen(eye, t.x, t.z)) { for (const m of this.meshes) m.setMatrixAt(n, t.m); n++; }
    for (const m of this.meshes) { m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = true; }
  }
}
