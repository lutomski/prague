import * as THREE from 'three';
import { SunLight } from 'three/addons/lights/SunLight.js';
import type { Look } from './weather.ts';

/** Słońce na zdjęciu nieba leży pod tym kątem (u, v); obracamy niebo tak, by świeciło z południowego zachodu. */
const PHOTO_U = 0.595, AZIMUTH = 2.45, ELEVATION = 0.72;
/** Zdjęcie obejmuje górne 2300 z 4096 wierszy panoramy. */
const CROP = 2300 / 4096;
const ROTATE = AZIMUTH - (PHOTO_U * Math.PI * 2 - Math.PI);
export const SUN = new THREE.Vector3(Math.cos(ELEVATION) * Math.cos(AZIMUTH), Math.sin(ELEVATION), Math.cos(ELEVATION) * Math.sin(AZIMUTH));

const FRAG = /* glsl */ `
  varying vec3 vD; uniform sampler2D uSky; uniform vec3 uHaze, uGround, uSun; uniform float uGain, uDisk, uCover, uHazeTop, uT; uniform vec3 uCloud;
  float hs(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float ns(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hs(i), hs(i + vec2(1.0, 0.0)), f.x), mix(hs(i + vec2(0.0, 1.0)), hs(i + 1.0), f.x), f.y); }
  void main() {
    vec3 d = normalize(vD);
    float a = atan(d.z, d.x) - ${ROTATE.toFixed(5)}, v = acos(clamp(d.y, -1.0, 1.0)) / 3.14159265;
    // Pochodne liczone przed zawinięciem kąta, inaczej na szwie widać pionową kreskę.
    vec2 uv = vec2(a / 6.2831853 + 0.5, 1.0 - min(v, 0.499) / ${CROP.toFixed(5)});
    vec3 c = textureLod(uSky, uv, 0.0).rgb;
    c = mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, 0.82) * uGain;
    float up = d.y;
    if (uCover > 0.001) {
      // Niskie chmury na płaskim pułapie, wolno płynące z wiatrem.
      vec2 p = d.xz / (max(d.y, 0.0) + 0.22) * 1.5 + uT * vec2(0.012, 0.007); float n = 0.0, k = 0.5;
      for (int i = 0; i < 5; i++) { n += ns(p) * k; p = p * 2.07 + 11.3; k *= 0.5; }
      c = mix(c, uCloud * (0.62 + 0.78 * smoothstep(0.2, 0.85, n)), uCover);
    }
    c = mix(uHaze, c, smoothstep(-0.005, uHazeTop, up));
    c += vec3(1.0, 0.86, 0.62) * (pow(max(dot(d, uSun), 0.0), 220.0) * 1.2 + smoothstep(0.99985, 0.99994, dot(d, uSun)) * 14.0) * uDisk;
    if (up < 0.0) c = mix(uHaze, uGround, smoothstep(0.0, -0.18, up));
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
      uniforms: { uSky: { value: photo }, uHaze: { value: new THREE.Color() }, uCloud: { value: new THREE.Color() }, uCover: { value: 0 }, uHazeTop: { value: 0.11 }, uT: { value: 0 }, uGround: { value: new THREE.Color('#6d6152') }, uSun: { value: SUN }, uGain: { value: 1.7 }, uDisk: { value: 1 } },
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

  apply(l: Look, t: number) {
    const u = this.mat.uniforms;
    u.uHaze.value.setRGB(...l.haze); u.uCloud.value.setRGB(...l.cloud); u.uCover.value = l.cover; u.uHazeTop.value = l.hazeTop; u.uDisk.value = 1 - l.cover; u.uT.value = t;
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
