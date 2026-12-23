import * as THREE from 'three';
import { seen } from '../world/parts.ts';
import type { View } from '../world/parts.ts';
import { HAND, HEAD, NECK, Wear, bagAt, blend, measure } from './wear.ts';
import type { Fit, Span } from './wear.ts';

/** Rysuje setki animowanych postaci: pozy kości leżą w teksturze, skórowanie liczy karta graficzna. */
interface Lod { n: number; i: number; pos: number; nor: number; uv: number; si: number; sw: number; idx: number }
export interface Person { name: string; bones: number; frames: number; mats: number; height: number; clips: Record<string, number[]>; /** punkt chwytu parasola w układzie postaci */ grip: number[]; /** letni ubiór, nie na śnieg */ light?: boolean; /** telefon w dłoni: macierze 3x4 na klatkę klipu */ held?: Record<string, number>; lods: Lod[] }
export type Clip = 'walk' | 'stroll' | 'idle' | 'look' | 'sit' | 'brolly' | 'ride' | 'talk' | 'phone' | 'photo' | 'pick' | 'sit2' | 'play';
export interface Pose { who: number; x: number; y: number; z: number; yaw: number; lean?: number; clip: Clip; /** klatka w klipie, z ułamkiem */ frame: number; scale: number; shade: number; /** 0..1: jak wysoko ręka podniosła parasol */ raise?: number; /** poprzedni ruch, z którego postać płynnie przechodzi */ from?: { clip: Clip; frame: number }; /** 1..0: ile zostało z poprzedniego ruchu */ fade?: number; /** tusza: szerokość względem wzrostu */ girth?: number; /** czapka i szalik */ warm?: boolean; /** torba z zakupami w prawej dłoni */ bag?: boolean; /** stoi wśród widzów Orloja */ watching?: boolean }
/** Numer koloru ubrania; ten sam podział robi shader. */
export const TINTS = 6, tintOf = (shade: number) => Math.floor(((shade * 7) % 1) * TINTS);
/** Zmienia ruch bez przeskoku: stary zanika, gdy nowy narasta. */
export function change(p: Pose, clip: Clip, frame = 0) { if (p.clip === clip) return; p.from = { clip: p.clip, frame: p.frame }; p.fade = 1; p.clip = clip; p.frame = frame; }
const CAP = 48, NEAR = 10;
/** Mają już okrycie głowy. */
const VEILED = new Set(['Female_Adult_06', 'Female_Child_02']);
/** Dalej nikt nie jest rysowany; ostatnie metry to płynne zanikanie. */
export const FAR = 130;

const VERT = /* glsl */ `
  attribute vec4 skinI, skinW, aAnim, aFrom; uniform highp sampler2D uBones; varying float vShade;
  mat4 boneAt(int f) {
    mat4 m = mat4(0.0);
    for (int k = 0; k < 4; k++) { float w = skinW[k]; if (w <= 0.0) continue; int b = int(skinI[k] + 0.5) * 3;
      vec4 r0 = texelFetch(uBones, ivec2(b, f), 0), r1 = texelFetch(uBones, ivec2(b + 1, f), 0), r2 = texelFetch(uBones, ivec2(b + 2, f), 0);
      m += w * mat4(r0.x, r1.x, r2.x, 0.0, r0.y, r1.y, r2.y, 0.0, r0.z, r1.z, r2.z, 0.0, r0.w, r1.w, r2.w, 1.0); }
    return m;
  }
  mat4 poseNow() { mat4 b = boneAt(int(aAnim.x)) * (1.0 - aAnim.z) + boneAt(int(aAnim.y)) * aAnim.z; if (aFrom.w > 0.0) b = b * (1.0 - aFrom.w) + (boneAt(int(aFrom.x)) * (1.0 - aFrom.z) + boneAt(int(aFrom.y)) * aFrom.z) * aFrom.w; return b; }`;
function skinned(m: THREE.Material, bones: THREE.Texture) {
  m.onBeforeCompile = (s) => {
    s.uniforms.uBones = { value: bones };
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>${VERT}`)
      .replace('#include <beginnormal_vertex>', 'mat4 bm = poseNow(); vec3 objectNormal = mat3(bm) * normal; vShade = aAnim.w;')
      .replace('#include <begin_vertex>', `${m instanceof THREE.MeshDepthMaterial ? 'mat4 bm = poseNow();' : ''} vec3 transformed = (bm * vec4(position * 4.095875, 1.0)).xyz;`);
    if (!(m instanceof THREE.MeshDepthMaterial)) s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vShade;').replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
// Na granicy zasięgu postać rozpływa się w drobnym rastrze, zamiast nagle zniknąć.
if (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) < smoothstep(${(FAR - 16).toFixed(1)}, ${(FAR - 1).toFixed(1)}, length(vViewPosition))) discard;`).replace('#include <map_fragment>', `#include <map_fragment>
// Ubrania dostają własny kolor, skóra i głowa zostają bez zmian.
if (vMapUv.x < 0.667) { vec3 c = diffuseColor.rgb; float hi = max(c.r, max(c.g, c.b)), lo = min(c.r, min(c.g, c.b)), sat = (hi - lo) / max(hi, 0.001);
  float skin = smoothstep(0.22, 0.38, sat) * step(c.g, c.r) * step(c.b, c.g) * smoothstep(0.03, 0.1, hi);
  float k = fract(vShade * 7.0) * 6.0; vec3 t = k < 1.0 ? vec3(1.0) : k < 2.0 ? vec3(0.55, 0.62, 0.78) : k < 3.0 ? vec3(1.12, 0.86, 0.74) : k < 4.0 ? vec3(0.72, 0.84, 0.7) : k < 5.0 ? vec3(0.62, 0.56, 0.56) : vec3(1.1, 1.02, 0.86);
  diffuseColor.rgb = mix(c * t * (0.82 + 0.3 * vShade), c, skin); }`);
  };
  m.customProgramCacheKey = () => `tłum${m.type}`;
  return m;
}

/** Składa klatki z różnic (osobno młodsze i starsze bajty) w połówkowe liczby dla karty graficznej. */
export function unpackPoses(src: Uint8Array, frames: number, width: number): Uint16Array<ArrayBuffer> {
  const out = new Uint16Array(frames * width), n = frames * width;
  for (let c = 0, i = 0; c < width; c++) { let v = 0; for (let f = 0; f < frames; f++, i++) { v += ((src[i] | (src[n + i] << 8)) << 16) >> 16; out[f * width + c] = THREE.DataUtils.toHalfFloat(v / 4096); } }
  return out;
}

export class Crowd {
  readonly object = new THREE.Group();
  readonly people: Person[];
  private readonly meshes: { mesh: THREE.InstancedMesh; anim: THREE.InstancedBufferAttribute; from: THREE.InstancedBufferAttribute; n: number }[][] = [];
  private readonly m = new THREE.Matrix4(); private readonly q = new THREE.Quaternion(); private readonly e = new THREE.Euler(0, 0, 0, 'YXZ'); private readonly p = new THREE.Vector3(); private readonly s = new THREE.Vector3();
  private readonly g = new THREE.Matrix4(); private phoneN = 0; private grips: Float32Array | null = null;
  private readonly phones = new THREE.InstancedMesh(new THREE.BoxGeometry(0.074, 0.15, 0.009), new THREE.MeshStandardMaterial({ color: '#15171b', roughness: 0.25, metalness: 0.3 }), 64);
  private readonly wear = new Wear(); private readonly poses: Uint16Array[] = []; private readonly fits: Fit[] = [];
  private constructor(people: Person[]) { this.people = people; this.object.add(this.wear.object); this.phones.frustumCulled = false; this.phones.castShadow = true; this.phones.count = 0; this.object.add(this.phones); }

  static async load(url = './people/', progress: (f: number) => void = () => {}): Promise<Crowd> {
    const get = async (f: string) => { const r = await fetch(url + f); if (!r.ok) throw new Error(`Nie udało się wczytać postaci (${r.status})`); return r; };
    const [info, bin] = await Promise.all([get('people.json').then((r) => r.json()), get('people.pack').then((r) => new Response(r.body!.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())]);
    const c = new Crowd(info.people), loader = new THREE.TextureLoader(); c.grips = new Float32Array(bin, info.grips, info.gripCount * 12);
    let done = 0;
    const maps = await Promise.all(c.people.map(async (p) => { const t = await loader.loadAsync(`${url}${p.name}.webp`); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; progress(++done / c.people.length); return t; }));
    c.people.forEach((p, w) => {
      const data = unpackPoses(new Uint8Array(bin, p.mats), p.frames, p.bones * 12); c.poses.push(data); c.fits.push(measure(p, bin));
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
        const from = new THREE.InstancedBufferAttribute(new Float32Array(CAP * 4), 4); from.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aAnim', anim); g.setAttribute('aFrom', from); g.setIndex(new THREE.BufferAttribute(new Uint16Array(bin, l.idx, l.i).slice(), 1));
        const mesh = new THREE.InstancedMesh(g, mat, CAP);
        mesh.customDepthMaterial = depth; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.count = 0; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        c.object.add(mesh);
        return { mesh, anim, from, n: 0 };
      }));
    });
    return c;
  }

  begin() { this.phoneN = 0; this.wear.begin(); for (const l of this.meshes) for (const m of l) m.n = 0; }
  draw(o: Pose, eye: View) {
    const d = Math.hypot(o.x - eye.x, o.z - eye.z);
    if (d > FAR || !seen(eye, o.x, o.z, 8)) return;
    const t = this.meshes[o.who][d < NEAR ? 0 : 1];
    if (t.n >= CAP) return;
    const [start, len] = this.people[o.who].clips[o.clip], f = ((o.frame % len) + len) % len, a = Math.floor(f);
    this.m.compose(this.p.set(o.x, o.y, o.z), this.q.setFromEuler(this.e.set(0, o.yaw, o.lean ?? 0)), this.s.set(o.scale * (o.girth ?? 1), o.scale, o.scale * (o.girth ?? 1)));
    t.mesh.setMatrixAt(t.n, this.m); if (o.raise) {
      // Ręka z parasolem: przejście między zwykłym chodem a tą samą chwilą kroku z uniesioną dłonią.
      const [s2, l2] = this.people[o.who].clips.brolly, b = s2 + (Math.floor((f / len) * l2) % l2), next = s2 + (Math.floor((f / len) * l2 + 1) % l2);
      if (o.raise >= 1) t.anim.setXYZW(t.n, b, next, ((f / len) * l2) % 1, o.shade); else t.anim.setXYZW(t.n, start + a, b, o.raise, o.shade);
    } else t.anim.setXYZW(t.n, start + a, start + ((a + 1) % len), f - a, o.shade);
    if (o.from && o.fade) { const [s0, l0] = this.people[o.who].clips[o.from.clip], g = ((o.from.frame % l0) + l0) % l0, b = Math.floor(g), w = o.fade; t.from.setXYZW(t.n, s0 + b, s0 + ((b + 1) % l0), g - b, w * w * (3 - 2 * w)); } else t.from.setXYZW(t.n, 0, 0, 0, 0);
    const held = this.people[o.who].held?.[o.clip]; if (held !== undefined && d < 40 && (o.fade ?? 0) < 0.4) this.phone(held + a);
    if ((o.warm || o.bag) && d < FAR - 8) this.dress(o, t.anim.array as Float32Array, t.from.array as Float32Array, t.n * 4);
    t.n++;
  }
  private dress(o: Pose, now: Float32Array, from: Float32Array, i: number) {
    const p = this.people[o.who], poses = this.poses[o.who], fit = this.fits[o.who], a: Span = [now[i], now[i + 1], now[i + 2]], b: Span = [from[i], from[i + 1], from[i + 2]], at = (bone: number) => blend(poses, p.bones, bone, a, b, from[i + 3]);
    if (o.warm) this.wear.winter(this.m, at(HEAD), at(NECK), fit, o.shade, VEILED.has(p.name));
    if (o.bag && !/Child/.test(p.name)) { const [s, n] = p.clips.pick, pick = o.clip === 'pick' ? (f: number) => { const q = Math.min(n - 1, Math.floor(f)); return blend(poses, p.bones, HAND, [s + q, s + q, 0], [0, 0, 0], 0); } : null; this.wear.bag(this.m, bagAt(at(HAND), fit.hand, pick, o.frame), o.shade); }
  }
  end() { this.wear.end(); for (const l of this.meshes) for (const m of l) { m.mesh.count = m.n; m.mesh.visible = m.n > 0; if (m.n) { m.mesh.instanceMatrix.needsUpdate = true; m.anim.needsUpdate = true; m.from.needsUpdate = true; } } this.phones.count = this.phoneN; this.phones.visible = this.phoneN > 0; this.phones.instanceMatrix.needsUpdate = true; }
  private phone(at: number) { if (this.phoneN >= 64 || !this.grips) return; const e = this.grips, i = at * 12; this.g.set(e[i], e[i + 1], e[i + 2], e[i + 3], e[i + 4], e[i + 5], e[i + 6], e[i + 7], e[i + 8], e[i + 9], e[i + 10], e[i + 11], 0, 0, 0, 1); this.phones.setMatrixAt(this.phoneN++, this.g.premultiply(this.m)); }
  /** Prędkość, przy której stopy w klipie nie ślizgają się po ziemi. */
  pace(who: number, clip: 'walk' | 'stroll'): number { return this.people[who].clips[clip][2]; }
}
