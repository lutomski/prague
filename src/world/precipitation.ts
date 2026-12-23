import * as THREE from 'three';
import { rng } from '../data/geo.ts';

const BOX = new THREE.Vector3(26, 16, 26);
/** Krople albo płatki w pudełku wokół kamery; kto wyleci z jednej strony, wraca z drugiej. */
class Fall {
  readonly mesh: THREE.Mesh; private readonly mat: THREE.ShaderMaterial; private readonly move = new THREE.Vector3(); private readonly vel: THREE.Vector3; private readonly count: number;
  constructor(count: number, vel: THREE.Vector3, size: THREE.Vector2, color: THREE.Vector4, flake: boolean, seed: number) {
    const g = new THREE.InstancedBufferGeometry(), r = rng(seed); this.count = count; this.vel = vel;
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: count * 4 }, r), 4));
    this.mat = new THREE.ShaderMaterial({
      // Bez `transparent`: n8ao przy przezroczystych obiektach rysuje scenę dodatkowe razy.
      transparent: false, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { uMove: { value: this.move }, uDir: { value: vel.clone().normalize() }, uSize: { value: size }, uColor: { value: color }, uT: { value: 0 }, uK: { value: 1 } },
      vertexShader: /* glsl */ `attribute vec4 aSeed; uniform vec3 uMove, uDir; uniform vec2 uSize; uniform float uT; varying vec2 vQ; varying float vA;
        void main() {
          const vec3 B = vec3(${BOX.x.toFixed(1)}, ${BOX.y.toFixed(1)}, ${BOX.z.toFixed(1)});
          vec3 p = aSeed.xyz * B + uMove; ${flake ? 'p.xz += sin(uT * (0.7 + aSeed.w) + aSeed.xy * 40.0) * 0.35;' : ''}
          p = mod(p - cameraPosition, B) - B * 0.5;
          float d = length(p); vec3 e = -p / max(d, 0.001);
          ${flake ? 'vec3 a = normalize(cross(e, vec3(0.0, 1.0, 0.01))), b = cross(a, e);' : 'vec3 b = uDir, a = normalize(cross(b, e));'}
          vQ = position.xy; vA = smoothstep(0.9, 2.6, d) * (1.0 - smoothstep(8.0, 13.0, d));
          p += (a * position.x * uSize.x + b * position.y * uSize.y) * (0.6 + 0.8 * aSeed.w);
          gl_Position = projectionMatrix * viewMatrix * vec4(p + cameraPosition, 1.0);
        }`,
      fragmentShader: /* glsl */ `uniform vec4 uColor; uniform float uK; varying vec2 vQ; varying float vA;
        void main() { float k = ${flake ? '1.0 - smoothstep(0.35, 1.0, length(vQ))' : '(1.0 - abs(vQ.x)) * (1.0 - vQ.y * vQ.y)'}; gl_FragColor = vec4(uColor.rgb * uK, uColor.a * k * vA); }`,
    });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 20; this.mesh.visible = false;
  }
  tint(k: number) { this.mat.uniforms.uK.value = k; }
  update(dt: number, t: number, amount: number) {
    this.mesh.visible = amount > 0.01; if (!this.mesh.visible) return;
    (this.mesh.geometry as THREE.InstancedBufferGeometry).instanceCount = Math.ceil(this.count * amount);
    this.move.addScaledVector(this.vel, dt); for (const a of ['x', 'y', 'z'] as const) this.move[a] %= BOX[a];
    this.mat.uniforms.uT.value = t;
  }
}

export class Precipitation {
  readonly object = new THREE.Group();
  private readonly rain = new Fall(9000, new THREE.Vector3(1.1, -9.5, 0.6), new THREE.Vector2(0.0024, 0.17), new THREE.Vector4(0.8, 0.86, 0.95, 0.34), false, 5);
  private readonly snow = new Fall(6500, new THREE.Vector3(0.45, -1.15, 0.25), new THREE.Vector2(0.014, 0.014), new THREE.Vector4(1.05, 1.08, 1.12, 0.9), true, 6);
  constructor() { this.object.add(this.rain.mesh, this.snow.mesh); }
  /** Nocą krople widać tylko w blasku latarni. */
  tint(k: number) { this.rain.tint(k); this.snow.tint(k); }
  update(dt: number, t: number, rain: number, flakes: number) { this.rain.update(dt, t, rain); this.snow.update(dt, t, flakes); }
}
