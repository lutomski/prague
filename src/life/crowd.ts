import * as THREE from 'three';
import { seen } from '../world/parts.ts';
import type { View } from '../world/parts.ts';

/** Rysuje setki animowanych postaci: pozy kości leżą w teksturze, skórowanie liczy karta graficzna. */
interface Lod { n: number; i: number; pos: number; nor: number; uv: number; si: number; sw: number; idx: number }
interface Person { name: string; bones: number; frames: number; mats: number; height: number; clips: Record<string, number[]>; /** punkt chwytu parasola w układzie postaci */ grip: number[]; lods: Lod[] }
export type Clip = 'walk' | 'stroll' | 'idle' | 'look' | 'sit' | 'brolly' | 'ride';
export interface Pose { who: number; x: number; y: number; z: number; yaw: number; lean?: number; clip: Clip; /** klatka w klipie, z ułamkiem */ frame: number; scale: number; shade: number; /** 0..1: jak wysoko ręka podniosła parasol */ raise?: number }
const CAP = 48, NEAR = 10;
/** Dalej nikt nie jest rysowany; ostatnie metry to płynne zanikanie. */
export const FAR = 130;

const VERT = /* glsl */ `
  attribute vec4 skinI, skinW, aAnim; uniform highp sampler2D uBones; varying float vShade;
  mat4 boneAt(int f) {
    mat4 m = mat4(0.0);
    for (int k = 0; k < 4; k++) { float w = skinW[k]; if (w <= 0.0) continue; int b = int(skinI[k] + 0.5) * 3;
      vec4 r0 = texelFetch(uBones, ivec2(b, f), 0), r1 = texelFetch(uBones, ivec2(b + 1, f), 0), r2 = texelFetch(uBones, ivec2(b + 2, f), 0);
      m += w * mat4(r0.x, r1.x, r2.x, 0.0, r0.y, r1.y, r2.y, 0.0, r0.z, r1.z, r2.z, 0.0, r0.w, r1.w, r2.w, 1.0); }
    return m;
  }`;
function skinned(m: THREE.Material, bones: THREE.Texture) {
  m.onBeforeCompile = (s) => {
    s.uniforms.uBones = { value: bones };
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>${VERT}`)
      .replace('#include <beginnormal_vertex>', 'mat4 bm = boneAt(int(aAnim.x)) * (1.0 - aAnim.z) + boneAt(int(aAnim.y)) * aAnim.z; vec3 objectNormal = mat3(bm) * normal; vShade = aAnim.w;')
      .replace('#include <begin_vertex>', `${m instanceof THREE.MeshDepthMaterial ? 'mat4 bm = boneAt(int(aAnim.x));' : ''} vec3 transformed = (bm * vec4(position * 4.095875, 1.0)).xyz;`);
    if (!(m instanceof THREE.MeshDepthMaterial)) s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vShade;').replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
// Na granicy zasięgu postać rozpływa się w drobnym rastrze, zamiast nagle zniknąć.
if (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) < smoothstep(${(FAR - 16).toFixed(1)}, ${(FAR - 1).toFixed(1)}, length(vViewPosition))) discard;`).replace('#include <map_fragment>', '#include <map_fragment>\n// Ubrania lekko różnią się odcieniem, głowy zostają bez zmian.\nif (vMapUv.x < 0.667) diffuseColor.rgb *= mix(vec3(0.72, 0.78, 0.9), vec3(1.12, 1.05, 0.95), vShade);');
  };
  m.customProgramCacheKey = () => `tłum${m.type}`;
  return m;
}

export class Crowd {
  readonly object = new THREE.Group();
  readonly people: Person[];
  private readonly meshes: { mesh: THREE.InstancedMesh; anim: THREE.InstancedBufferAttribute; n: number }[][] = [];
  private readonly m = new THREE.Matrix4(); private readonly q = new THREE.Quaternion(); private readonly e = new THREE.Euler(0, 0, 0, 'YXZ'); private readonly p = new THREE.Vector3(); private readonly s = new THREE.Vector3();
  private constructor(people: Person[]) { this.people = people; }

  static async load(url = './people/', progress: (f: number) => void = () => {}): Promise<Crowd> {
    const get = async (f: string) => { const r = await fetch(url + f); if (!r.ok) throw new Error(`Nie udało się wczytać postaci (${r.status})`); return r; };
    const [info, bin] = await Promise.all([get('people.json').then((r) => r.json()), get('people.bin').then((r) => r.arrayBuffer())]);
    const c = new Crowd(info.people), loader = new THREE.TextureLoader();
    let done = 0;
    const maps = await Promise.all(c.people.map(async (p) => { const t = await loader.loadAsync(`${url}${p.name}.webp`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; progress(++done / c.people.length); return t; }));
    c.people.forEach((p, w) => {
      const data = new Uint16Array(p.frames * p.bones * 3 * 4); data.set(new Uint16Array(bin, p.mats, data.length));
      const bones = new THREE.DataTexture(data, p.bones * 3, p.frames, THREE.RGBAFormat, THREE.HalfFloatType); bones.needsUpdate = true;
      const mat = skinned(new THREE.MeshStandardMaterial({ map: maps[w], alphaTest: 0.45, roughness: 0.78, side: THREE.DoubleSide }), bones);
      const depth = skinned(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), bones);
      c.meshes.push(p.lods.map((l) => {
        const g = new THREE.BufferGeometry(), anim = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4);
        anim.setUsage(THREE.DynamicDrawUsage);
        const strip = (src: Int16Array | Int8Array, C: typeof Int16Array | typeof Int8Array) => { const o = new C(l.n * 4); o.set(src as never); return o; };
        g.setAttribute('position', new THREE.BufferAttribute(strip(new Int16Array(bin, l.pos, l.n * 4), Int16Array), 4, true));
        g.setAttribute('normal', new THREE.BufferAttribute(strip(new Int8Array(bin, l.nor, l.n * 4), Int8Array), 4, true));
        g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(bin, l.uv, l.n * 2).slice(), 2, true));
        g.setAttribute('skinI', new THREE.BufferAttribute(new Uint8Array(bin, l.si, l.n * 4).slice(), 4)); g.setAttribute('skinW', new THREE.BufferAttribute(new Uint8Array(bin, l.sw, l.n * 4).slice(), 4, true));
        g.setAttribute('aAnim', anim); g.setIndex(new THREE.BufferAttribute(new Uint16Array(bin, l.idx, l.i).slice(), 1));
        const mesh = new THREE.InstancedMesh(g, mat, CAP);
        mesh.customDepthMaterial = depth; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.count = 0; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        c.object.add(mesh);
        return { mesh, anim, n: 0 };
      }));
    });
    return c;
  }

  begin() { for (const l of this.meshes) for (const m of l) m.n = 0; }
  draw(o: Pose, eye: View) {
    const d = Math.hypot(o.x - eye.x, o.z - eye.z);
    if (d > FAR || !seen(eye, o.x, o.z, 8)) return;
    const t = this.meshes[o.who][d < NEAR ? 0 : 1];
    if (t.n >= CAP) return;
    const [start, len] = this.people[o.who].clips[o.clip], f = ((o.frame % len) + len) % len, a = Math.floor(f);
    this.m.compose(this.p.set(o.x, o.y, o.z), this.q.setFromEuler(this.e.set(0, o.yaw, o.lean ?? 0)), this.s.setScalar(o.scale));
    t.mesh.setMatrixAt(t.n, this.m); if (o.raise) {
      // Ręka z parasolem: przejście między zwykłym chodem a tą samą chwilą kroku z uniesioną dłonią.
      const [s2, l2] = this.people[o.who].clips.brolly, b = s2 + (Math.floor((f / len) * l2) % l2), next = s2 + (Math.floor((f / len) * l2 + 1) % l2);
      if (o.raise >= 1) t.anim.setXYZW(t.n, b, next, ((f / len) * l2) % 1, o.shade); else t.anim.setXYZW(t.n, start + a, b, o.raise, o.shade);
    } else t.anim.setXYZW(t.n, start + a, start + ((a + 1) % len), f - a, o.shade);
    t.n++;
  }
  end() { for (const l of this.meshes) for (const m of l) { m.mesh.count = m.n; m.mesh.visible = m.n > 0; if (m.n) { m.mesh.instanceMatrix.needsUpdate = true; m.anim.needsUpdate = true; } } }
  /** Prędkość, przy której stopy w klipie nie ślizgają się po ziemi. */
  pace(who: number, clip: 'walk' | 'stroll'): number { return this.people[who].clips[clip][2]; }
}
