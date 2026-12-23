import * as THREE from 'three';
import { SunLight } from 'three/addons/lights/SunLight.js';
import { TIMES, dayAt } from './daytime.ts';
import type { Day, Scene } from './daytime.ts';

/** Słońce na zdjęciu nieba leży w tej części szerokości; obracamy zdjęcie razem z prawdziwym słońcem. */
const PHOTO_U = 0.595;
/** Zdjęcie obejmuje górne 2300 z 4096 wierszy panoramy. */
const CROP = 2300 / 4096;
/** Kierunek światła rzucającego cienie: słońca albo księżyca. Ten sam obiekt czytają materiały i woda. */
export const SUN = new THREE.Vector3(...dayAt(TIMES.popołudnie).light);

const FRAG = /* glsl */ `
  varying vec3 vD; uniform sampler2D uSky; uniform vec3 uHaze, uGround, uSun; uniform float uGain, uDisk, uCover, uHazeTop, uT; uniform vec3 uCloud, uMoon, uTint; uniform float uTurn, uDay, uDusk, uStars, uCity;
  float hs(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hs(i), hs(i + vec2(1.0, 0.0)), f.x), mix(hs(i + vec2(0.0, 1.0)), hs(i + 1.0), f.x), f.y); }
  void main() {
    vec3 d = normalize(vD);
    float a = atan(d.z, d.x) - uTurn, v = acos(clamp(d.y, -1.0, 1.0)) / 3.14159265;
    // Pochodne liczone przed zawinięciem kąta, inaczej na szwie widać pionową kreskę.
    vec2 uv = vec2(a / 6.2831853 + 0.5, 1.0 - min(v, 0.499) / ${CROP.toFixed(5)});
    vec3 c = textureLod(uSky, uv, 0.0).rgb;
    c = mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, 0.82) * uGain;
    float up = d.y, toSun = dot(normalize(d.xz + 1e-5), normalize(uSun.xz + 1e-5));
    if (uDay < 0.999) {
      // Ze zdjęcia zostają same obłoki; barwę nieba o świcie, zmierzchu i nocą liczymy.
      float puff = smoothstep(0.55, 0.95, c.r / max(c.b, 0.01)) * smoothstep(0.02, 0.2, up), h = max(up, 0.0), side = 0.5 + 0.5 * toSun;
      vec3 sky = mix(vec3(0.30, 0.42, 0.62), vec3(0.055, 0.13, 0.36), pow(h, 0.45)) * uDay * 1.5;
      sky = mix(sky, mix(vec3(0.34, 0.27, 0.42), uTint * vec3(1.15, 0.95, 0.8), side * side) * (0.22 + 0.9 * uDay), uDusk * exp(-h * mix(9.0, 4.2, side)) * 0.92);
      sky += vec3(0.0022, 0.0042, 0.0115) * (1.0 + 1.5 * exp(-h * 5.0)) + uCity * vec3(0.030, 0.019, 0.010) * exp(-h * 6.5);
      vec3 lit = mix(vec3(0.62, 0.66, 0.74) * uDay, uTint * (0.35 + 0.65 * side) * (0.12 + 1.1 * uDay), uDusk * 0.85) + uCity * vec3(0.012, 0.009, 0.007);
      sky = mix(sky, lit, puff * 0.8);
      if (uStars > 0.001) {
        vec3 q = d * 190.0, id = floor(q); float n = fract(sin(dot(id, vec3(12.9898, 78.233, 37.719))) * 43758.5453), size = fract(n * 91.7);
        sky += step(0.9965, n) * smoothstep(0.5, 0.05, length(fract(q) - 0.5)) * (0.12 + 0.8 * size * size * size) * mix(vec3(1.0, 0.85, 0.7), vec3(0.75, 0.86, 1.0), size) * uStars * smoothstep(0.03, 0.35, up) * (1.0 - puff) * uDisk;
        float m = dot(d, uMoon), disc = smoothstep(0.99990, 0.99993, m);
        sky += (disc * (0.75 + 0.35 * ns(d.xz * 260.0)) * 1.5 + pow(max(m, 0.0), 900.0) * 0.035 + pow(max(m, 0.0), 40.0) * 0.006) * vec3(0.92, 0.95, 1.0) * uStars * uDisk * (1.0 - 0.7 * puff);
      }
      c = mix(sky, c, smoothstep(0.62, 0.98, uDay));
    }
    if (uCover > 0.001) {
      // Niskie chmury na płaskim pułapie, wolno płynące z wiatrem.
      vec2 p = d.xz / (max(d.y, 0.0) + 0.22) * 1.5 + uT * vec2(0.012, 0.007); float n = 0.0, k = 0.5;
      for (int i = 0; i < 5; i++) { n += ns(p) * k; p = p * 2.07 + 11.3; k *= 0.5; }
      c = mix(c, uCloud * (0.62 + 0.78 * smoothstep(0.2, 0.85, n)), uCover);
    }
    c = mix(uHaze, c, smoothstep(-0.005, mix(uHazeTop, uHazeTop * 0.55, uDusk), up));
    c += mix(vec3(1.0, 0.86, 0.62), uTint * vec3(1.0, 1.15, 1.1), uDusk) * (pow(max(dot(d, uSun), 0.0), 220.0) * 1.2 + smoothstep(0.99985, 0.99994, dot(d, uSun)) * 14.0) * uDisk * smoothstep(-0.03, 0.03, uSun.y) * smoothstep(-0.012, 0.004, up);
    if (up < 0.0) c = mix(uHaze, uGround * max(uDay, 0.03), smoothstep(0.0, -0.18, up));
    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export class Sky {
  readonly dome: THREE.Mesh;
  readonly light = new SunLight('#ffdcae', 7.5);
  readonly fill = new THREE.HemisphereLight('#c3d6f2', '#a58c6c', 0.35);
  private readonly mat: THREE.ShaderMaterial;
  private readonly envMat: THREE.ShaderMaterial; private env: THREE.WebGLRenderTarget | null = null; private pmrem: THREE.PMREMGenerator | null = null;

  constructor(photo: THREE.Texture, shadowSize: number, reach: number) {
    photo.wrapS = THREE.RepeatWrapping; photo.wrapT = THREE.ClampToEdgeWrapping;
    this.mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { uSky: { value: photo }, uHaze: { value: new THREE.Color() }, uCloud: { value: new THREE.Color() }, uCover: { value: 0 }, uHazeTop: { value: 0.11 }, uT: { value: 0 }, uGround: { value: new THREE.Color('#6d6152') }, uSun: { value: new THREE.Vector3() }, uMoon: { value: new THREE.Vector3() }, uTint: { value: new THREE.Color() }, uTurn: { value: 0 }, uDay: { value: 1 }, uDusk: { value: 0 }, uStars: { value: 0 }, uCity: { value: 0 }, uGain: { value: 1.7 }, uDisk: { value: 1 } },
      vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
      fragmentShader: FRAG,
    });
    // Ta sama kopuła bez tarczy słońca oświetla miasto; zdjęcie i pogoda są wspólne.
    this.envMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false, uniforms: { ...this.mat.uniforms, uDisk: { value: 0 }, uGain: { value: 1.9 } }, vertexShader: this.mat.vertexShader, fragmentShader: FRAG });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), this.mat);
    this.dome.frustumCulled = false; this.dome.renderOrder = 10; // na końcu: tylko tam, gdzie nic nie zasłania
    const l = this.light, s = l.shadow;
    l.position.copy(SUN).multiplyScalar(100);
    l.castShadow = shadowSize > 0;
    s.mapSize.set(shadowSize || 1, shadowSize || 1);
    s.camera.near = 1; s.camera.far = reach;
    s.bias = -0.00004; s.normalBias = 0.05; s.radius = 1.6;
    // Pierwsza kaskada obejmuje najbliższe 80 m, żeby cienie ludzi i gzymsów były ostre.
    Object.defineProperty((s as unknown as { _cascadeSplits: number[] })._cascadeSplits, 1, { get: () => Math.min(80, reach / 2), set: () => {} });
  }

  apply(l: Scene, d: Day, t: number) {
    const u = this.mat.uniforms;
    u.uHaze.value.setRGB(...l.haze); u.uCloud.value.setRGB(...l.cloud); u.uCover.value = l.cover; u.uHazeTop.value = l.hazeTop; u.uDisk.value = 1 - l.cover; u.uT.value = t;
    u.uSun.value.set(...d.sun); u.uMoon.value.set(...d.moon); u.uTint.value.setRGB(...(d.dusk > 0 ? d.color : ([1, 0.72, 0.43] as const))); u.uDay.value = d.ambient; u.uDusk.value = l.dusk; u.uStars.value = l.stars; u.uCity.value = l.lamps * (1 - l.ambient);
    u.uTurn.value = Math.atan2(d.sun[2], d.sun[0]) - (PHOTO_U * Math.PI * 2 - Math.PI);
    SUN.set(...d.light); this.light.position.copy(SUN).multiplyScalar(100); this.light.color.setRGB(...l.color);
    this.light.intensity = l.sun; this.fill.intensity = l.fill;
  }
  drift(t: number) { this.mat.uniforms.uT.value = t; }

  /** Światło otoczenia liczone z bieżącego nieba. Poprzednia mapa jest zwalniana. */
  environment(renderer: THREE.WebGLRenderer): THREE.Texture {
    const s = new THREE.Scene(), g = new THREE.SphereGeometry(50, 48, 24), old = this.env;
    s.add(new THREE.Mesh(g, this.envMat));
    this.pmrem ??= new THREE.PMREMGenerator(renderer);
    this.env = this.pmrem.fromScene(s, 0, 0.1, 100); g.dispose(); old?.dispose();
    return this.env.texture;
  }
}
