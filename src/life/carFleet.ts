import * as THREE from 'three';
import type { CityData } from '../data/types.ts';
import type { CollisionWorld } from '../physics/collision.ts';
import { seen } from '../world/parts.ts';
import type { View } from '../world/parts.ts';
import { buildCar, buildWheel, coarse } from './carModels.ts';
import type { CarModel } from './carModels.ts';
import { FLEET } from './carTypes.ts';
import type { CarType } from './carTypes.ts';
import type { Parked } from './parked.ts';
import { CarTraffic } from './cars.ts';
import type { Car, OnFoot } from './cars.ts';
import type { Sweep } from './tramline.ts';

/** Rysuje auta: jeden zestaw siatek na model, kopie w jednym przebiegu. */
const REACH = 340, STILL = 230, MAX = 14, PLATES = 24;
/** Lakiery w proporcjach zbliżonych do ulicznych: dużo bieli, szarości i czerni. */
const PAINT = ['#e9eaea', '#e9eaea', '#8f9599', '#a9aeb1', '#1a1c1f', '#22262b', '#474d53', '#1d3a63', '#27507f', '#7d1a1a', '#a3241d', '#2f4538', '#b9a98c', '#5d6f7c'];
/** Małe auta bywają w weselszych kolorach. */
const SWEET = ['#d8e4dc', '#e8dcc0', '#a8c5c9', '#b3271f', '#e9eaea', '#d9b03c'];
export const colorOf = (c: Pick<Car, 'type' | 'paint'>): string => { const l = c.type.shape === 'mini' ? SWEET : c.type.shape === 'van' ? ['#e9eaea', '#e9eaea', '#dfe2e2', '#24476f', '#8f9599'] : PAINT; return l[Math.floor(c.paint * l.length) % l.length]; };

const body = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.46, metalness: 0.2, clearcoat: 0.85, clearcoatRoughness: 0.16 });
body.onBeforeCompile = (s) => {
  // Nadkola wycina odległość od osi koła, więc krawędź jest idealnie okrągła.
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aCut; varying float vCut;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvCut = aCut;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vCut;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vCut < 0.0) discard;');
};
body.customProgramCacheKey = () => 'car-body';
const trim = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.35 });
const glass = new THREE.MeshStandardMaterial({ color: '#0c1114', roughness: 0.05, metalness: 0.5, opacity: 0.84, transparent: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
const lamp = () => new THREE.MeshBasicMaterial({ color: '#ffffff' });

interface Set3 { paint: THREE.InstancedMesh; trim: THREE.InstancedMesh; glass: THREE.InstancedMesh; head: THREE.InstancedMesh; tail: THREE.InstancedMesh; mark: THREE.InstancedMesh }
/** Dokładność siatki i odległość, do której wystarcza. */
const DETAIL = [{ to: 18, cell: 0, wheel: 0 }, { to: 50, cell: 0.1, wheel: 0.16 }, { to: Infinity, cell: 0.2, wheel: 0.28 }], levelAt = (d: number) => (d < DETAIL[0].to ? 0 : d < DETAIL[1].to ? 1 : 2);
const parts = (s: Set3) => [s.paint, s.trim, s.glass, s.head, s.tail, s.mark];
/** Do karty graficznej idzie tylko zajęta część bufora. */
function sent(g: THREE.InstancedMesh) { for (const [a, k] of [[g.instanceMatrix, 16], [g.instanceColor, 3]] as [THREE.InstancedBufferAttribute | null, number][]) if (a && g.count) { a.clearUpdateRanges(); a.addUpdateRange(0, g.count * k); a.needsUpdate = true; } }
export class Cars {
  readonly object = new THREE.Group(); readonly traffic: CarTraffic; private readonly models: CarModel[]; private readonly sets: Set3[][]; private readonly wheels: THREE.InstancedMesh[]; private readonly drivers: THREE.InstancedMesh[]; private readonly plates: THREE.InstancedMesh; private readonly row: THREE.InstancedBufferAttribute; private readonly beams: THREE.InstancedMesh; private night = 0; private day = 1; private danger: { x: number; z: number; still: boolean }[] = []; private readonly spin = new Map<Car, number>(); private readonly tilt = new Map<Car, { v: number; a: number }>();
  private readonly still: { c: Parked; i: number; body: THREE.Matrix4; wheels: THREE.Matrix4[]; color: THREE.Color }[] = []; private readonly max: number[];
  constructor(city: CityData, world: CollisionWorld, hour: number, on = true, parked: readonly Parked[] = []) {
    this.max = FLEET.map((t) => MAX + parked.filter((c) => c.type === t).length); const total = this.max.reduce((a, b) => a + b, 0);
    this.traffic = new CarTraffic(city.drives, (x, z) => world.groundAt(x, z, 1e9), hour, city.buses); this.traffic.on = on;
    const inst = (g: THREE.BufferGeometry, m: THREE.Material, n: number, cast = false, tint = false) => { const q = new THREE.InstancedMesh(g, m, n); q.count = 0; q.frustumCulled = false; q.castShadow = cast; q.receiveShadow = m !== glass && !(m instanceof THREE.MeshBasicMaterial); q.instanceMatrix.setUsage(THREE.DynamicDrawUsage); if (tint) q.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); if (m === glass) q.renderOrder = 2; this.object.add(q); return q; };
    const marks = badges();
    this.models = FLEET.map(buildCar); this.drivers = this.models.map((m) => inst(m.driver, trim, MAX));
    this.sets = FLEET.map((_, i) => {
      const model = this.models[i], n = this.max[i], w = model.mark.w, g = new THREE.PlaneGeometry(w, w / 5), uv = g.getAttribute('uv'); for (let k = 0; k < uv.count; k++) uv.setY(k, 1 - (i + 1 - uv.getY(k)) / FLEET.length); g.rotateY(Math.PI).rotateX(-model.mark.tilt).translate(...model.mark.at);
      return DETAIL.map(({ cell }) => { const f = (q: THREE.BufferGeometry, k = 1) => (cell ? coarse(q, cell * k) : q); return { paint: inst(f(model.paint), body, n, true, true), trim: inst(f(model.trim, 1.3), trim, n, !cell), glass: inst(f(model.glass), glass, n), head: inst(f(model.head, 0.5), lamp(), n, false, true), tail: inst(f(model.tail, 0.5), lamp(), n, false, true), mark: inst(g, marks, n) }; });
    });
    const wheel = buildWheel(); this.wheels = DETAIL.map((d) => inst(d.wheel ? coarse(wheel, d.wheel) : wheel, trim, total * 4, d.wheel < 0.2)); const plate = new THREE.PlaneGeometry(0.52, 0.11); this.row = new THREE.InstancedBufferAttribute(new Float32Array(total * 2), 1); plate.setAttribute('aRow', this.row); this.plates = inst(plate, plateMaterial(), total * 2); this.beams = inst(new THREE.PlaneGeometry(5.6, 13).rotateX(-Math.PI / 2).translate(0, 0.05, 7.5), beamMaterial(), MAX * FLEET.length); this.beams.renderOrder = 3; this.rest(parked);
  }
  private rest(parked: readonly Parked[]) {
    const O = new THREE.Object3D(), W = new THREE.Object3D(); O.rotation.order = W.rotation.order = 'YXZ';
    for (const c of parked) {
      const i = FLEET.indexOf(c.type), mid = c.type.base / 2 + c.type.nose - c.type.len / 2; O.position.set(c.x - Math.sin(c.yaw) * mid, c.y + 0.02, c.z - Math.cos(c.yaw) * mid); O.rotation.set(c.pitch, c.yaw, 0); O.updateMatrix(); const steer = ((c.id * 37) % 11 - 5) * 0.05;
      this.still.push({ c, i, body: O.matrix.clone(), color: new THREE.Color(colorOf(c)), wheels: this.models[i].wheels.map((p, e) => { W.position.set(...p); W.rotation.set(0, (e < 2 ? steer : 0) + (p[0] > 0 ? 0 : Math.PI), 0); W.scale.set(0.34, c.type.wheel, c.type.wheel); W.updateMatrix(); return new THREE.Matrix4().multiplyMatrices(O.matrix, W.matrix); }) });
    }
  }
  get nearest(): number { return this.traffic.nearest; }
  lights(k: number) { this.night = k; this.day = 1 - k; }
  /** Przechodzień przy jadącym aucie: kierunek ucieczki i odległość, liczona jak przy tramwaju. */
  avoid = (x: number, z: number): { x: number; z: number; d: number; still: boolean } | null => { let d = 1.5, a = 0, b = 0, still = false; for (const p of this.danger) { const e = Math.hypot(x - p.x, z - p.z); if (e < d) { d = e; a = x - p.x; b = z - p.z; still = p.still; } } return d < 1.5 ? { x: a / (d || 1), z: b / (d || 1), d: d + 0.9, still } : null; };
  /** Wypycha gracza z nadwozia na najbliższy bok. */
  push(p: { x: number; z: number }, world: CollisionWorld, y: number) {
    for (const c of this.traffic.cars) { const q = this.traffic.pose(c), dx = p.x - q.x, dz = p.z - q.z; if (dx * dx + dz * dz > (c.type.len / 2 + 2.5) ** 2) continue; const s = Math.sin(q.yaw), k = Math.cos(q.yaw), along = dx * s + dz * k, side = dx * k - dz * s, mid = (c.type.base / 2 + c.type.nose) - c.type.len / 2, l = Math.abs(along - mid) - c.type.len / 2 - 0.3, w = Math.abs(side) - c.type.width / 2 - 0.3; if (l > 0 || w > 0) continue;
      const m = w > l ? { a: 0, b: -w * (side < 0 ? -1 : 1) } : { a: -l * (along < mid ? -1 : 1), b: 0 }, x = p.x + s * m.a + k * m.b, z = p.z + k * m.a - s * m.b; if (!world.blocked(x, z, y)) { p.x = x; p.z = z; } }
  }
  update(dt: number, hour: number, eye: View, walkers: readonly OnFoot[], trams: readonly Sweep[]) {
    const T = this.traffic; T.update(dt, { hour, walkers, trams, eye }); this.danger = []; const n = FLEET.map(() => DETAIL.map(() => 0)), w = DETAIL.map(() => 0), people = FLEET.map(() => 0); let k = 0, b = 0;
    const O = new THREE.Object3D(), W = new THREE.Object3D(), m = new THREE.Matrix4(), col = new THREE.Color(); O.rotation.order = 'YXZ'; W.rotation.order = 'YXZ';
    for (const c of this.spin.keys()) if (!T.cars.includes(c)) { this.spin.delete(c); this.tilt.delete(c); }
    for (const c of T.cars) {
      const q = T.pose(c), far = Math.hypot(q.x - eye.x, q.z - eye.z), turn = (this.spin.get(c) ?? 0) + (c.v * dt) / c.type.wheel; this.spin.set(c, turn % (Math.PI * 2));
      if (far < 135) for (let u = -(c.v > 0.4 ? 1 + c.v * 0.9 : 0); u <= c.type.len; u += 1) for (const e of c.bus ? [-0.6, 0.6] : [0]) this.danger.push({ x: c.path.x(c.s - u) + Math.cos(q.yaw) * e, z: c.path.z(c.s - u) - Math.sin(q.yaw) * e, still: c.v < 0.4 });
      const i = FLEET.indexOf(c.type as CarType); if (i < 0 || far > REACH || !seen(eye, q.x, q.z, 16) || people[i] >= MAX) continue; const l = levelAt(far), set = this.sets[i][l], model = this.models[i], j = n[i][l]++;
      // Nadwozie lekko nurkuje przy hamowaniu i unosi się przy ruszaniu.
      const s = this.tilt.get(c) ?? { v: c.v, a: 0 }; if (dt > 0) s.a += (Math.max(-3, Math.min(3, (c.v - s.v) / dt)) - s.a) * (1 - Math.exp(-dt * 4)); s.v = c.v; this.tilt.set(c, s);
      O.position.set(q.x, q.y + 0.02, q.z); O.rotation.set(q.pitch - s.a * 0.006, q.yaw, 0); O.updateMatrix(); for (const g of parts(set)) g.setMatrixAt(j, O.matrix); if (far < 60) this.drivers[i].setMatrixAt(people[i]++, O.matrix);
      set.paint.setColorAt(j, col.set(colorOf(c))); const h = 0.75 + this.night * 5; set.head.setColorAt(j, col.setRGB(h, h * 0.96, h * 0.86)); const r = 0.22 + this.night * 0.7 + (c.brake ? 1.3 : 0); set.tail.setColorAt(j, col.setRGB(r, r * 0.05, r * 0.035));
      if (far < 190) model.wheels.forEach((p, e) => { W.position.set(...p); W.rotation.set(p[0] > 0 ? turn : -turn, (e < 2 ? q.steer : 0) + (p[0] > 0 ? 0 : Math.PI), 0); W.scale.set(0.34, c.type.wheel, c.type.wheel); W.updateMatrix(); this.wheels[l].setMatrixAt(w[l]++, m.multiplyMatrices(O.matrix, W.matrix)); });
      if (far < 60) for (const p of model.plates) { W.position.set(...p.at); W.rotation.set(p.back ? p.tilt : -p.tilt, p.back ? Math.PI : 0, 0); W.scale.setScalar(1); W.updateMatrix(); this.row.setX(k, c.id % PLATES); this.plates.setMatrixAt(k++, m.multiplyMatrices(O.matrix, W.matrix)); }
      if (this.night > 0.05 && far < 200) { W.position.set(0, 0, c.type.base / 2); W.rotation.set(0, q.steer * 0.5, 0); W.scale.setScalar(1); W.updateMatrix(); this.beams.setColorAt(b, col.setScalar(this.night)); this.beams.setMatrixAt(b++, m.multiplyMatrices(O.matrix, W.matrix)); }
    }
    // Stojące auta mają gotowe macierze; wystarczy skopiować te, które widać.
    for (const q of this.still) {
      const c = q.c, far = Math.hypot(c.x - eye.x, c.z - eye.z); if (far > STILL || !seen(eye, c.x, c.z, 10)) continue; const l = levelAt(far), set = this.sets[q.i][l], j = n[q.i][l]++;
      for (const g of parts(set)) g.setMatrixAt(j, q.body); set.paint.setColorAt(j, q.color); set.head.setColorAt(j, col.setScalar(0.34 * this.day + 0.04)); set.tail.setColorAt(j, col.setRGB(0.16 * this.day + 0.03, 0.01, 0.008));
      if (far < 120) for (const e of q.wheels) this.wheels[l].setMatrixAt(w[l]++, e);
      if (far < 45) for (const p of this.models[q.i].plates) { W.position.set(...p.at); W.rotation.set(p.back ? p.tilt : -p.tilt, p.back ? Math.PI : 0, 0); W.scale.setScalar(1); W.updateMatrix(); this.row.setX(k, c.id % PLATES); this.plates.setMatrixAt(k++, m.multiplyMatrices(q.body, W.matrix)); }
    }
    this.sets.forEach((q, i) => q.forEach((s, l) => { for (const g of parts(s)) { g.count = n[i][l]; g.visible = n[i][l] > 0 && (l < 1 || g !== s.mark); sent(g); } }));
    for (const [g, c] of [...this.wheels.map((q, l) => [q, w[l]]), ...this.drivers.map((q, i) => [q, people[i]]), [this.plates, k], [this.beams, b]] as [THREE.InstancedMesh, number][]) { g.count = c; g.visible = c > 0; sent(g); } this.row.clearUpdateRanges(); this.row.addUpdateRange(0, k); this.row.needsUpdate = k > 0;
  }
}

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!]; }
function texture(c: HTMLCanvasElement): THREE.CanvasTexture { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
/** Napisy na klapie: nazwy wymyślonych marek i modeli. */
function badges(): THREE.Material {
  const [c, g] = canvas(640, 128 * FLEET.length); FLEET.forEach((t, i) => { const y = i * 128; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillStyle = '#d9dcde'; g.font = "700 74px 'Helvetica Neue', Arial, sans-serif"; const s = t.brand.split('').join(' '); g.fillText(s, 320, y + 64, 600); });
  const m = new THREE.MeshStandardMaterial({ map: texture(c), alphaTest: 0.35, metalness: 0.7, roughness: 0.3, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); return m;
}
/** Tablice w układzie czeskim, z wymyślonymi numerami. */
function plateMaterial(): THREE.Material {
  const [c, g] = canvas(520, 110 * PLATES); let s = 77; const r = (n: number) => (s = (s * 16807) % 2147483647) % n;
  for (let i = 0; i < PLATES; i++) { const y = i * 110; g.fillStyle = '#f4f4f0'; g.fillRect(0, y, 520, 110); g.strokeStyle = '#15171a'; g.lineWidth = 5; g.strokeRect(3, y + 3, 514, 104); g.fillStyle = '#1c4a9c'; g.fillRect(6, y + 6, 44, 98); g.fillStyle = '#ffffff'; g.font = "700 26px 'Helvetica Neue', Arial, sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('CZ', 28, y + 84); g.fillStyle = '#15171a'; g.font = "700 82px 'DIN Condensed', 'Arial Narrow', Arial, sans-serif"; g.fillText(`${1 + r(9)}A${'ABCEHJKLMPTVXZ'[r(14)]} ${String(1000 + r(9000))}`, 286, y + 60, 430); }
  const m = new THREE.MeshStandardMaterial({ map: texture(c), roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  m.onBeforeCompile = (q) => { q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nattribute float aRow;').replace('#include <uv_vertex>', `#include <uv_vertex>\nvMapUv.y = 1.0 - (aRow + 1.0 - vMapUv.y) / ${PLATES}.0;`); }; m.customProgramCacheKey = () => 'car-plate'; return m;
}
/** Światła mijania: mnożą jasność bruku, więc widać jego fugi. */
function beamMaterial(): THREE.Material {
  const [c, g] = canvas(128, 256), d = g.createImageData(128, 256); for (let y = 0; y < 256; y++) for (let x = 0; x < 128; x++) { const v = y / 255, far = v, spread = 0.16 + far * 0.34, u = Math.abs(x / 127 - 0.5), k = Math.exp(-((u / spread) ** 2) * 1.6) * Math.min(1, far * 9) * (1 - far) ** 1.7, e = Math.min(1, (0.5 - u) * 8), q = Math.max(0, k * e) * 255, i = ((255 - y) * 128 + x) * 4; d.data[i] = q; d.data[i + 1] = q * 0.92; d.data[i + 2] = q * 0.74; d.data[i + 3] = 255; } g.putImageData(d, 0, 0);
  const t = texture(c); t.flipY = false; return new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(9, 8.6, 7.4), blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.OneFactor, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
}
