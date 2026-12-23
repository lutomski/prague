import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const MAX = 260, COLORS = ['#20242c', '#20242c', '#2b3a55', '#7c1f22', '#38513f', '#8a6a2f', '#5b5f68', '#c9b8a0'];
/** Parasole nad spacerowiczami w deszczu. */
export class Umbrellas {
  readonly mesh: THREE.InstancedMesh; private n = 0; private readonly m = new THREE.Matrix4(); private readonly q = new THREE.Quaternion(); private readonly e = new THREE.Euler(0, 0, 0, 'YXZ'); private readonly p = new THREE.Vector3(); private readonly s = new THREE.Vector3(); private readonly colors = COLORS.map((c) => new THREE.Color(c));
  constructor() {
    const paint = (g: THREE.BufferGeometry, v: number) => { g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(v), 3)); return g; };
    // Czasza: osiem klinów na łuku, z rantem lekko opuszczonym między żebrami.
    const dome = new THREE.LatheGeometry([[0.001, 0.27], [0.2, 0.245], [0.38, 0.17], [0.52, 0.04]].map(([x, y]) => new THREE.Vector2(x, y)), 8).translate(0, 0.72, 0);
    const pole = new THREE.CylinderGeometry(0.008, 0.008, 1.08, 6).translate(0, 0.45, 0), tip = new THREE.CylinderGeometry(0.004, 0.008, 0.08, 5).translate(0, 1.02, 0), handle = new THREE.CylinderGeometry(0.015, 0.015, 0.16, 8).translate(0, -0.03, 0);
    this.mesh = new THREE.InstancedMesh(mergeGeometries([paint(dome, 1), paint(pole, 0.25), paint(tip, 0.25), paint(handle, 0.12)])!, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide }), MAX);
    this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.setColorAt(0, this.colors[0]); this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  }
  begin() { this.n = 0; }
  /** `grip`: dłoń w układzie postaci; `open` 0..1: rozkładanie czaszy. */
  add(x: number, y: number, z: number, yaw: number, scale: number, grip: number[], open: number, i: number) {
    if (this.n >= MAX) return;
    const c = Math.cos(yaw), s = Math.sin(yaw), side = grip[0] * scale, front = grip[2] * scale, wide = 0.12 + 0.88 * open;
    this.mesh.setMatrixAt(this.n, this.m.compose(this.p.set(x + c * side + s * front, y + grip[1] * scale, z - s * side + c * front), this.q.setFromEuler(this.e.set(-0.1, yaw, -0.1)), this.s.set(scale * wide, scale, scale * wide)));
    this.mesh.setColorAt(this.n++, this.colors[i % COLORS.length]);
  }
  end() { this.mesh.count = this.n; this.mesh.visible = this.n > 0; if (this.n) { this.mesh.instanceMatrix.needsUpdate = true; this.mesh.instanceColor!.needsUpdate = true; } }
}
