import * as THREE from 'three';
import { rng } from '../data/geo.ts';
import type { CollisionWorld } from '../physics/collision.ts';
import { merge, part, tube } from '../world/parts.ts';
import { SURFACE } from '../world/wetness.ts';
import type { Crowd, Pose } from './crowd.ts';
import { CURB, HULL, Line, Voyage } from './cruise.ts';
import type { Stop } from './cruise.ts';

const B = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const OAK = '#8a4f28', DARK = '#4a2816', LIGHT = '#b98148', BRASS = '#c79a4a', CREAM = '#e9dfc6';

/** Słoje: smugi wzdłuż deski i spoina na jej brzegu. */
function grain(): THREE.Texture {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d')!, r = rng(21);
  g.fillStyle = '#e2e2e2'; g.fillRect(0, 0, 512, 128);
  for (let i = 0; i < 420; i++) { const v = Math.round(150 + r() * 105); g.fillStyle = `rgba(${v},${v},${v},0.28)`; const y = r() * 128, w = 80 + r() * 430; g.fillRect(r() * 512 - 100, y, w, 0.6 + r() * 1.8); }
  g.fillStyle = 'rgba(40,40,40,0.55)'; g.fillRect(0, 0, 512, 2);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; return t;
}
const width = (z: number) => HULL.beam * (z < 0 ? 1 - 0.3 * Math.abs(z / HULL.half) ** 2.2 : Math.max(0.015, 1 - (z / HULL.half) ** 2.7));
const sheer = (z: number) => 1.08 + 0.62 * Math.max(0, z / HULL.half) ** 2.2 + 0.22 * Math.max(0, -z / HULL.half) ** 2;
/** Punkt na burcie: u=0 stępka, u=1 krawędź; dziób wychylony do przodu. */
function side(z: number, u: number, x: number): [number, number, number] {
  const w = width(z), y = -0.45 + (sheer(z) + 0.45) * u, round = Math.sin(Math.min(1, u * 1.25) * Math.PI / 2) ** 0.75;
  return [x * w * (0.12 + 0.88 * round), y, z + (z > 4 ? ((z - 4) / 3) ** 2 * 0.75 * (u - 0.4) : 0)];
}
/** Powierzchnia z siatki punktów, z normalnymi i kolorem pasów poszycia. */
function sheet(nu: number, nv: number, at: (i: number, j: number) => [number, number, number], color: (j: number) => string, uv = (i: number, j: number): [number, number] => [i * 0.12, j]): THREE.BufferGeometry {
  const p: number[] = [], t: number[] = [], c: number[] = [], q = new THREE.Color();
  for (let j = 0; j < nv; j++) { q.set(color(j)); for (let i = 0; i < nu; i++) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { p.push(...at(i + a, j + b)); t.push(...uv(i + a, j + b)); c.push(q.r, q.g, q.b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); return g;
}

const SEATS: [number, number][] = []; for (let z = -4; z <= 1.3; z += 1.02) for (const x of [-0.86, 0.86]) SEATS.push([x, z]);

/** Drewniany statek typu Vodouch, jakie wożą ludzi spod mostu Karola; dziób w +Z. */
function vodouch(): THREE.Group {
  const wood: THREE.BufferGeometry[] = [], matte: THREE.BufferGeometry[] = [], metal: THREE.BufferGeometry[] = [], H = HULL.half, F = HULL.floor, N = 44, zs = (i: number) => -H + (2 * H * i) / N;
  // Poszycie na zakładkę: każda klepka wystaje odrobinę poza poprzednią.
  const planks = 9, plank = (x: number, inset: number) => { for (let j = 0; j < planks; j++) wood.push(sheet(N, 1, (i, b) => { const q = side(zs(i), (j + b) / planks, x); q[0] += x * (b ? 0 : 0.014) - x * inset; return q; }, () => (j === 4 ? CREAM : j < 4 ? '#3c1f14' : j === planks - 1 ? DARK : j % 2 ? OAK : '#95592f'))); };
  for (const x of [-1, 1]) { plank(x, 0); plank(x, 0.05); }
  wood.push(sheet(8, 1, (i, b) => { const u = i / 8, l = side(-H, u, -1), r = side(-H, u, 1); return b ? r : l; }, () => OAK, (i, j) => [j * 0.5, i / 8]));
  // Pokład z wąskich desek i nadburcie.
  for (let k = -7; k < 7; k++) wood.push(sheet(N, 1, (i, b) => { const z = zs(i), w = width(z) * 0.93; return [Math.max(-w, Math.min(w, (k + b) * 0.25)), F, z]; }, () => (k % 2 ? LIGHT : '#ad763f'), (i, j) => [i * 0.15, j]));
  for (const x of [-1, 1]) { const rail: [number, number, number][] = []; for (let i = 0; i <= N; i += 2) { const q = side(zs(i), 1, x); rail.push([q[0], q[1] + 0.02, q[2]]); } wood.push(tube(rail, 0.05, DARK, 8, true)); const rub = rail.map((q): [number, number, number] => [q[0] * 1.012, q[1] - 0.22, q[2]]); wood.push(tube(rub, 0.032, LIGHT, 6, true)); }
  wood.push(tube([0, 0.25, 0.5, 0.75, 1, 1.09].map((u) => { const q = side(H, u, 0); return [0, q[1], q[2] + 0.02] as [number, number, number]; }), 0.065, DARK, 8, true));
  // Ławki z oparciami, przodem do dziobu.
  for (const [x, z] of SEATS) { for (let k = 0; k < 3; k++) wood.push(part(B(1.02, 0.03, 0.125), LIGHT, { p: [x, F + 0.44, z - 0.13 + k * 0.14] })); for (let k = 0; k < 3; k++) wood.push(part(B(1.02, 0.1, 0.025), LIGHT, { p: [x, F + 0.6 + k * 0.14, z - 0.25 - k * 0.025], r: [-0.16, 0, 0] })); for (const e of [-0.46, 0.46]) wood.push(part(B(0.05, 0.44, 0.4), DARK, { p: [x + e, F + 0.22, z] }), part(B(0.05, 0.55, 0.05), DARK, { p: [x + e, F + 0.68, z - 0.28], r: [-0.16, 0, 0] })); }
  for (const x of [-1, 1]) wood.push(part(B(0.34, 0.05, 1.5), LIGHT, { p: [x * 1.08, F + 0.42, 4.05], r: [0, x * -0.22, 0] }), part(B(0.28, 0.4, 1.3), DARK, { p: [x * 1.1, F + 0.2, 4.05], r: [0, x * -0.22, 0] }));
  // Daszek na słupkach, lekko wypukły, od spodu z listew.
  const z0 = -4.75, z1 = 2.3, top = HULL.top - 0.42, hw = 1.62, arch = (u: number, y: number): [number, number] => [(u - 0.5) * 2 * hw, y + 0.24 * (1 - ((u - 0.5) * 2) ** 2)];
  matte.push(sheet(12, 1, (i, b) => { const [x, y] = arch(i / 12, top + 0.05); return [x, y, b ? z0 - 0.15 : z1 + 0.15]; }, () => CREAM));
  for (let k = 0; k < 24; k++) wood.push(sheet(1, 1, (i, b) => { const [x, y] = arch((k + b) / 24, top); return [x, y, i ? z1 : z0]; }, () => (k % 2 ? LIGHT : '#a87440'), (i, j) => [i * 1.6, j]));
  for (const x of [-hw, hw]) wood.push(part(B(0.05, 0.16, z1 - z0 + 0.3), DARK, { p: [x, top + 0.02, (z0 + z1) / 2] }));
  for (const z of [z0 - 0.15, z1 + 0.15]) wood.push(sheet(12, 1, (i, b) => { const [x, y] = arch(i / 12, top + (b ? 0.06 : -0.1)); return [x, y, z]; }, () => DARK));
  for (let z = z0 + 0.1; z <= z1; z += 1.38) for (const x of [-1, 1]) { const w = Math.min(hw - 0.05, width(z) * 0.95); wood.push(part(B(0.06, top - sheer(z) + 0.06, 0.06), DARK, { p: [x * w, (top + sheer(z)) / 2, z] }), part(B(0.035, 0.3, 0.035), DARK, { p: [x * (w - 0.1), top - 0.16, z], r: [0, 0, x * -0.75] })); }
  // Mosiądz: poręcze, latarnie, knagi, dzwon i koło sterowe.
  for (const x of [-1, 1]) { metal.push(tube([[x * 1.58, sheer(0) + 0.3, z0 + 0.1], [x * 1.58, sheer(0) + 0.3, HULL.gate - 0.9]], 0.018, BRASS)); for (const z of [-6, 5]) metal.push(part(B(0.05, 0.06, 0.24), BRASS, { p: [x * width(z) * 0.97, sheer(z) + 0.08, z] })); }
  for (const z of [-3, 0.4]) metal.push(part(new THREE.CylinderGeometry(0.09, 0.06, 0.16, 12), BRASS, { p: [0, top + 0.08, z] }));
  metal.push(part(new THREE.CylinderGeometry(0.03, 0.09, 0.14, 14), BRASS, { p: [0, top - 0.02, z1 - 0.05] }), part(new THREE.TorusGeometry(0.27, 0.02, 8, 28), BRASS, { p: [0, F + 1.02, -5.35], r: [-0.3, 0, 0] }));
  for (let k = 0; k < 6; k++) wood.push(part(B(0.025, 0.66, 0.025), DARK, { p: [0, F + 1.02, -5.35], r: [-0.3, 0, (k * Math.PI) / 6] }));
  wood.push(part(B(0.3, 0.9, 0.22), OAK, { p: [0, F + 0.45, -5.2] }));
  // Koła ratunkowe, odbijacze i czeska flaga na rufie.
  for (const x of [-1, 1]) { matte.push(part(new THREE.TorusGeometry(0.25, 0.065, 10, 24), '#e8e4da', { p: [x * 1.7, top - 0.42, -2.1], r: [0, Math.PI / 2, 0] })); for (let k = 0; k < 4; k++) matte.push(part(new THREE.TorusGeometry(0.25, 0.069, 10, 6, 0.5).rotateZ((k * Math.PI) / 2), '#c5302a', { p: [x * 1.7, top - 0.42, -2.1], r: [0, Math.PI / 2, 0] })); for (const z of [-3.6, 0, 3]) matte.push(part(new THREE.CapsuleGeometry(0.09, 0.32, 4, 10), '#e6e1d5', { p: [x * (width(z) + 0.08), 0.62, z] }), tube([[x * (width(z) + 0.06), 0.85, z], [x * width(z), sheer(z), z]], 0.012, '#cfc6b2')); }
  wood.push(tube([[0, 1.2, -H + 0.05], [0, 2.75, -H - 0.5]], 0.022, LIGHT));
  const flag = (c: string, pts: number[][]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(pts.flatMap(() => [0, 0]), 2)); g.computeVertexNormals(); matte.push(part(g, c)); }, P = (u: number, v: number) => [0.09 * Math.sin(u * 5), 2.12 + v * 0.55 - u * 0.12, -H - 0.31 - v * 0.17 - u * 0.85];
  for (let k = 0; k < 8; k++) { const a = k / 8, b = (k + 1) / 8; flag('#f4f2ec', [P(a, 0.5), P(b, 0.5), P(b, 1), P(a, 0.5), P(b, 1), P(a, 1)]); flag('#c8242c', [P(a, 0), P(b, 0), P(b, 0.5), P(a, 0), P(b, 0.5), P(a, 0.5)]); if (a < 0.5) flag('#1f3f7c', [P(a, a), P(b, b), P(b, 1 - b), P(a, a), P(b, 1 - b), P(a, 1 - a)].map((q) => [q[0] + 0.006, q[1], q[2]]), ); if (a < 0.5) flag('#1f3f7c', [P(a, a), P(b, b), P(b, 1 - b), P(a, a), P(b, 1 - b), P(a, 1 - a)].map((q) => [q[0] - 0.006, q[1], q[2]])); }
  const g = new THREE.Group(), map = grain();
  for (const [l, m] of [[wood, new THREE.MeshPhysicalMaterial({ map, vertexColors: true, roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.22, side: THREE.DoubleSide })], [matte, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: THREE.DoubleSide })], [metal, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.9 })]] as [THREE.BufferGeometry[], THREE.Material][]) { const q = new THREE.Mesh(merge(l), m); q.castShadow = q.receiveShadow = true; g.add(q); }
  return g;
}

/** Kilwater: jasne ramiona od dziobu i wzburzony pas za rufą, dopisywane na powierzchni wody. */
function wake(): THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial> {
  const L = 30, W = 12, g = new THREE.PlaneGeometry(W, L, 1, 1).rotateX(-Math.PI / 2).translate(0, 0.05, HULL.half - L / 2 + 1);
  const m = new THREE.ShaderMaterial({
    transparent: false, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    uniforms: { uT: { value: 0 }, uV: { value: 0 }, uGlow: SURFACE.uGlow },
    vertexShader: 'varying vec2 vP; varying vec3 vW; void main() { vP = position.xz; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: /* glsl */ `uniform float uT, uV, uGlow; varying vec2 vP; varying vec3 vW;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.0), f.x), f.y); }
      void main() {
        float back = ${(HULL.half - 0.5).toFixed(1)} - vP.y, foam = n(vW.xz * 3.1 + uT * 0.3) * 0.55 + n(vW.xz * 8.3 - uT * 0.5) * 0.45, x = abs(vP.x);
        float arm = (1.0 - smoothstep(0.0, 0.22 + back * 0.035, abs(x - 0.25 - back * 0.19))) * exp(-back * 0.075) * step(0.0, back);
        float aft = back - ${(HULL.half * 2 - 0.5).toFixed(1)}, churn = (1.0 - smoothstep(0.3, 1.2 + aft * 0.04, x)) * smoothstep(-0.6, 0.8, aft) * exp(-max(aft, 0.0) * 0.16);
        float hull = (1.0 - smoothstep(0.0, 0.3, abs(x - ${(HULL.beam - 0.05).toFixed(2)}))) * step(2.5, back) * step(aft, 0.0) * 0.5;
        float a = (arm * 0.9 + churn + hull) * smoothstep(0.34, 0.78, foam + arm * 0.12) * uV * (1.0 - smoothstep(60.0, 160.0, distance(vW, cameraPosition)));
        gl_FragColor = vec4(vec3(0.82, 0.87, 0.88) * (0.25 + 0.75 * uGlow), a * 0.75);
      }`,
  });
  const q = new THREE.Mesh(g, m); q.renderOrder = 5; return q;
}

/** Pływający pomost ze schodkami z nabrzeża, tablicą i latarnią. Oś +Z wzdłuż brzegu, +X w stronę lądu. */
function pier(s: Stop): THREE.Group {
  const wood: THREE.BufferGeometry[] = [], iron: THREE.BufferGeometry[] = [], g = new THREE.Group(), W = 2.5, y = 0.78, top = s.landY + CURB, G = HULL.gate, BLACK = '#23262a';
  for (let k = 0; k < 40; k++) wood.push(part(B(W, 0.05, 0.27), k % 3 ? '#9a8265' : '#8b7355', { p: [-W / 2 - 0.05, y - 0.03, -5.7 + k * 0.29] }));
  iron.push(part(B(W - 0.2, 0.7, 11.4), '#4c5257', { p: [-W / 2 - 0.05, 0.36, 0] }), part(B(W + 0.04, 0.12, 11.7), BLACK, { p: [-W / 2 - 0.05, y - 0.11, 0] }));
  // Schodki biegną wzdłuż muru, od korony nabrzeża do pomostu.
  const n = Math.max(3, Math.round((top - y) / 0.17)), za = G - 3.4, zb = G - 0.6;
  for (let k = 0; k < n; k++) { const f = (k + 0.5) / n; wood.push(part(B(0.95, 0.05, (zb - za) / n + 0.05), '#a08a6c', { p: [-0.62, top - (top - y) * f - 0.02, za + (zb - za) * f] })); }
  wood.push(part(B(1.75, 0.06, 1.1), '#a08a6c', { p: [-0.25, top - 0.02, za - 0.45] }), part(B(0.4, 0.17, 1.1), '#8f795c', { p: [0.82, top - CURB + 0.08, za - 0.45] }));
  for (const x of [-1.1, -0.14]) { iron.push(tube([[x, top + 0.98, za - 0.95], [x, top + 0.98, za], [x, y + 0.98, zb]], 0.022, BLACK), tube([[x, top - 0.12, za], [x, y - 0.05, zb]], 0.04, BLACK)); for (let k = 0; k <= 4; k++) { const f = k / 4, yy = top + (y - top) * f; iron.push(tube([[x, yy, za + (zb - za) * f], [x, yy + 0.98, za + (zb - za) * f]], 0.016, BLACK)); } }
  for (const z of [-5.4, 5.4]) iron.push(part(new THREE.CylinderGeometry(0.11, 0.11, 4.6, 14), '#3a3f44', { p: [-W + 0.1, 0.7, z] }), part(new THREE.CylinderGeometry(0.07, 0.1, 0.3, 12), BLACK, { p: [-W + 0.35, y + 0.15, z * 0.75] }));
  for (let z = -5.2; z < 0.2; z += 1.3) iron.push(tube([[-W + 0.05, y, z], [-W + 0.05, y + 1, z]], 0.02, BLACK)); for (const h of [0.5, 1]) iron.push(tube([[-W + 0.05, y + h, -5.2], [-W + 0.05, y + h, 0]], 0.018, BLACK));
  // Tablica przystanku na słupku przy schodkach.
  iron.push(tube([[0.55, top - 0.5, za - 1.1], [0.55, top + 2.65, za - 1.1]], 0.04, BLACK), part(B(0.06, 0.62, 1.7), '#1c2f49', { p: [0.55, top + 2.32, za - 1.1] }));
  const c = document.createElement('canvas'); c.width = 768; c.height = 256; const x = c.getContext('2d')!;
  x.fillStyle = '#1c2f49'; x.fillRect(0, 0, 768, 256); x.strokeStyle = '#d9ae52'; x.lineWidth = 6; x.strokeRect(14, 14, 740, 228);
  x.fillStyle = '#f5efe0'; x.textAlign = 'center'; x.font = '600 74px Georgia, serif'; x.fillText(s.name, 384, 120, 700); x.fillStyle = '#d9ae52'; x.font = '44px Georgia, serif'; x.fillText('vyhlídkové lodě', 384, 194);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const face = new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 });
  for (const f of [-1, 1]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(1.64, 0.56), face); q.position.set(0.55 + f * 0.035, top + 2.32, za - 1.1); q.rotation.y = (f * Math.PI) / 2; g.add(q); }
  for (const [l, m] of [[wood, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 })], [iron, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.4 })]] as [THREE.BufferGeometry[], THREE.Material][]) { const q = new THREE.Mesh(merge(l), m); q.castShadow = q.receiveShadow = true; g.add(q); }
  g.position.set(s.edge[0], 0, s.edge[1]); g.rotation.y = Math.atan2(s.dir[0], s.dir[1]); return g;
}

/** Linia statków wycieczkowych: rysuje pomosty, statki, sternika i pasażerów. */
export class Cruise {
  readonly object = new THREE.Group(); readonly wakes = new THREE.Group(); readonly line: Line; readonly voyage: Voyage;
  private readonly ships: { o: THREE.Group; foam: ReturnType<typeof wake>; crew: Pose[]; at: [number, number, number][] }[] = [];
  constructor(world: CollisionWorld, people: Crowd['people']) {
    this.line = new Line(world); this.voyage = new Voyage(this.line);
    for (const s of this.line.stops) { this.object.add(pier(s)); }
    const proto = vodouch(), r = rng(77), adults = people.map((p, i) => ({ i, n: p.name })).filter((p) => !/Child|Male_Adult_04/.test(p.n)).map((p) => p.i);
    this.line.boats(0).forEach(() => {
      const o = proto.clone(), foam = wake(), crew: Pose[] = [], at: [number, number, number][] = [], who = () => adults[Math.floor(r() * adults.length)];
      const add = (x: number, z: number, clip: Pose['clip']) => { crew.push({ who: who(), x: 0, y: 0, z: 0, yaw: 0, clip, frame: r() * 16, scale: 0.97 + r() * 0.05, shade: r() }); at.push([x, HULL.floor, z]); };
      add(0, -5.85, 'idle'); for (const [x, z] of SEATS) if (r() < 0.55) add(x + (r() - 0.5) * 0.25, z - 0.02, 'sit');
      this.object.add(o); this.wakes.add(foam); this.ships.push({ o, foam, crew, at });
    });
  }
  /** Przesuwa statki; zwraca osoby do narysowania razem z tłumem. */
  update(dt: number, t: number): Pose[] {
    const out: Pose[] = [];
    this.line.boats(t).forEach((b, i) => {
      const s = this.ships[i], y = Voyage.bob(t, b), c = Math.cos(b.yaw), q = Math.sin(b.yaw);
      s.o.position.set(b.x, y, b.z); s.o.rotation.y = b.yaw; s.foam.position.set(b.x, 0, b.z); s.foam.rotation.y = b.yaw; s.foam.material.uniforms.uT.value = t; s.foam.material.uniforms.uV.value = b.v / 4.4; s.foam.visible = b.v > 0.1;
      s.crew.forEach((p, k) => { const [x, h, z] = s.at[k]; p.x = b.x + x * c + z * q; p.y = h + y; p.z = b.z - x * q + z * c; p.yaw = b.yaw; p.frame += dt * 4; out.push(p); });
    });
    return out;
  }
}
