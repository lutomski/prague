import * as THREE from 'three';
import { Water } from 'three/addons/objects/Water.js';
import type { CityData } from '../data/types.ts';
import { unpack } from '../data/geo.ts';
import type { Terrain } from './terrain.ts';
import { SUN } from './sky.ts';
import type { Scene } from './daytime.ts';
import { tileNoise } from './textures.ts';

/** Własna powierzchnia rzeki; z dodatku Three.js zostaje tylko kamera odbicia. Wymiary fal w metrach. */
const RIVER = /* glsl */ `
  vec2 wave(vec2 p, float size, vec2 drift) { return texture2D(normalSampler, p / size + time * drift / size).xy * 2.0 - 1.0; }
  void main() {
    #include <logdepthbuf_fragment>
    vec2 p = worldPosition.xz; vec3 toEye = eye - worldPosition.xyz; float dist = length(toEye); vec3 E = toEye / dist;
    // Smugi wiatru: raz gładko, raz drobna zmarszczka. Dalekie fale zlewają się, więc tam gasną.
    float gust = smoothstep(-0.35, 0.4, wave(p, 210.0, vec2(1.5, 1.0)).x + wave(p.yx, 95.0, vec2(-1.0, 1.3)).y);
    float near = 1.0 / (1.0 + dist * 0.022), fine = 1.0 / (1.0 + dist * 0.09), rough = mix(0.55, 1.25, gust) + uRain * 0.6;
    vec2 slope = (wave(p, 34.0, vec2(0.9, 1.6)) + wave(p.yx, 27.0, vec2(-1.2, 0.8))) * 0.09 * near
      + (wave(p, 9.0, vec2(1.1, -1.4)) + wave(p.yx, 7.3, vec2(1.6, 0.9))) * 0.17 * rough * near
      + (wave(p, 2.3, vec2(-0.9, 1.1)) + wave(p.yx, 1.7, vec2(1.0, 0.7))) * 0.2 * rough * fine;
    vec3 N = normalize(vec3(slope.x, 1.0, slope.y));
    vec2 right = vec2(viewMatrix[0][0], viewMatrix[2][0]);
    vec2 tilt = vec2(dot(slope, right), slope.y * right.x - slope.x * right.y);
    vec2 uv = mirrorCoord.xy / mirrorCoord.w, bend = -tilt * vec2(0.35, 0.75) * (0.12 + 0.88 / (1.0 + dist * 0.02));
    // Odbicie rozmazane w pionie, jak na prawdziwej, nigdy nie gładkiej wodzie.
    float smear = 0.004 + 0.012 * rough * near; vec3 mirror = vec3(0.0);
    for (int i = -2; i <= 2; i++) { vec2 q = uv + bend + vec2(0.0, float(i) * smear * 0.5); mirror += texture2D(mirrorSampler, clamp(q, 0.002, 0.998)).rgb * (i == 0 ? 0.28 : 0.18); }
    mirror = mix(uSky, mirror, uMirror);
    float cosT = max(dot(E, N), 0.0), F = 0.02 + 0.98 * pow(1.0 - cosT, 5.0) / (1.0 + rough * 0.35 * (1.0 - cosT));
    float shade = getShadowMask();
    // Toń: zielonkawa zawiesina oświetlona niebem i słońcem, jaśniejsza na grzbietach fal zwróconych do patrzącego.
    float crest = clamp(0.5 + dot(slope, E.xz) * 2.2, 0.0, 1.0);
    vec3 body = mix(vec3(0.030, 0.043, 0.034), vec3(0.074, 0.095, 0.068), crest) * (uSky * 1.5 + sunColor * 1.5 * mix(0.35, 1.0, shade));
    vec3 H = normalize(E + sunDirection); float glint = pow(max(dot(N, H), 0.0), 900.0) * 55.0 + pow(max(dot(N, H), 0.0), 120.0) * 0.9;
    gl_FragColor = vec4(mix(body, mirror, F) + sunColor * glint * shade * (0.15 + F), alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }`;

/** Wełtawa z odbiciem lustrzanym oraz małe stawy i baseny ogrodowe. */
export function createWater(city: CityData, terrain: Terrain, reflection: number): { object: THREE.Group; update(t: number): void; reflect(on: boolean, hide: THREE.Object3D[]): void; weather(l: Scene): void } {
  const S = 512, a = tileNoise(S, 8, 3, 5), d = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const h = (i: number, j: number) => a[((j + S) % S) * S + ((i + S) % S)], nx = (h(x - 1, y) - h(x + 1, y)) * 14, ny = (h(x, y - 1) - h(x, y + 1)) * 14, L = Math.hypot(nx, ny, 1), i = (y * S + x) * 4;
    d[i] = (nx / L) * 127 + 128; d[i + 1] = (ny / L) * 127 + 128; d[i + 2] = 127 / L + 128; d[i + 3] = 255;
  }
  const normals = new THREE.DataTexture(d, S, S);
  normals.wrapS = normals.wrapT = THREE.RepeatWrapping; normals.magFilter = THREE.LinearFilter; normals.minFilter = THREE.LinearMipmapLinearFilter; normals.generateMipmaps = true; normals.needsUpdate = true;
  const shape = (o: number[], h: number[][] = []) => {
    // Kształt leży w XY; po obrocie o -90° oś Y staje się -Z.
    const v = (f: number[]) => unpack(f).map(([x, z]) => new THREE.Vector2(x, -z)), s = new THREE.Shape(v(o));
    s.holes.push(...h.map((q) => new THREE.Path(v(q))));
    return new THREE.ShapeGeometry(s);
  };
  const object = new THREE.Group();
  const river = new THREE.ShapeGeometry(city.water.map((w) => { const v = (f: number[]) => unpack(f).map(([x, z]) => new THREE.Vector2(x, -z)), s = new THREE.Shape(v(w.o)); s.holes.push(...(w.h ?? []).map((q) => new THREE.Path(v(q)))); return s; }));
  const w = new Water(river, { textureWidth: reflection, textureHeight: reflection, waterNormals: normals, sunDirection: SUN, sunColor: 0xffe0b0, waterColor: 0x24332c, distortionScale: 2.4, fog: true, clipBias: 0.02 });
  const mat = w.material as THREE.ShaderMaterial;
  Object.assign(mat.uniforms, { uSky: { value: new THREE.Color() }, uMirror: { value: 1 }, uRain: { value: 0 } });
  const split = mat.fragmentShader.indexOf('void main()');
  if (split < 0) throw new Error('Nieznany shader wody w tej wersji Three.js');
  mat.fragmentShader = `uniform vec3 uSky; uniform float uMirror, uRain;\n${mat.fragmentShader.slice(0, split)}${RIVER}`;
  w.rotation.x = -Math.PI / 2;
  object.add(w);
  const pondMat = new THREE.MeshStandardMaterial({ color: '#3c5148', roughness: 0.08, metalness: 0, normalMap: normals, normalScale: new THREE.Vector2(0.15, 0.15) });
  for (const p of city.ponds) {
    const r = unpack(p.o), m = new THREE.Mesh(shape(p.o, p.h), pondMat);
    m.rotation.x = -Math.PI / 2; m.position.y = Math.max(...r.map((q) => terrain.heightAt(q[0], q[1]))) + 0.12; m.receiveShadow = true;
    object.add(m);
  }
  // Odbicie to drugi obraz miasta: liczymy je tylko nad rzeką i bez drobiazgów, których w falach nie widać.
  const mirror = w.onBeforeRender; let on = true, hidden: THREE.Object3D[] = [], tick = 0;
  w.onBeforeRender = (...a) => { if (!on || tick++ % 2) return; const v = hidden.map((o) => o.visible); for (const o of hidden) o.visible = false; mirror.apply(w, a); hidden.forEach((o, i) => { o.visible = v[i]; }); };
  return {
    object,
    weather(l) { const u = mat.uniforms, c = l.cover; u.sunColor.value.setRGB(...l.color).multiplyScalar(l.sun / 7.5); const a = l.ambient, g = l.dusk * 0.35; u.uSky.value.setRGB((0.42 + g) * a * (1 - c) + l.cloud[0] * c, 0.56 * a * (1 - c) + l.cloud[1] * c, 0.8 * a * (1 - c) + l.cloud[2] * c); u.uRain.value = l.rain; },
    reflect(o, h) { on = o; hidden = h; mat.uniforms.uMirror.value = o ? 1 : 0; },
    update(t) { mat.uniforms.time.value = t * 0.45; normals.offset.set(t * 0.01, t * 0.006); } };
}
