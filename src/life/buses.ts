import * as THREE from 'three';
import { rng } from '../data/geo.ts';
import { merge, part } from '../world/parts.ts';
import { BusStopper } from './busline.ts';
import type { BusCar } from './busline.ts';
import { BUSES } from './carTypes.ts';
import type { CarTraffic } from './cars.ts';
import type { Crowd, Pose } from './crowd.ts';
import { beam, Boards, buildSection, DOOR, glass, inner, paint, seatsOf } from './trams.ts';
import type { Part } from './trams.ts';

/** Autobusy miejskie: nadwozie i wnętrze budowane tak samo jak tramwaj, do tego skręcające koła. */
type Kind = 'bus' | 'midi';
const rubber = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
function wheel(r: number): THREE.BufferGeometry {
  const C = (a: number, w: number, c: string, x: number, n = 24) => part(new THREE.CylinderGeometry(a, a, w, n), c, { p: [x, 0, 0], r: [0, 0, Math.PI / 2] });
  return merge([C(r, 0.27, '#17181a', 0, 32), C(r * 0.6, 0.28, '#8d9195', 0), C(r * 0.42, 0.282, '#3a3c3f', 0), C(r * 0.2, 0.3, '#a9adb0', 0, 14), ...Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return part(new THREE.CylinderGeometry(0.022, 0.022, 0.295, 8), '#c9cccd', { p: [0, Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5], r: [0, 0, Math.PI / 2] }); })]);
}
interface View { kind: Kind; root: THREE.Group; leaves: THREE.Group[]; wheels: THREE.Group[]; board: THREE.Mesh; riders: { pose: Pose; u: number; side: number }[]; bus: BusCar | null; turn: number }

export class Buses {
  readonly object = new THREE.Group(); readonly stops: BusStopper;
  private readonly boards: Boards; private readonly parts: Record<Kind, Part>; private readonly tyres: Record<Kind, THREE.BufferGeometry>; private readonly views: View[] = []; private readonly adults: number[];
  constructor(traffic: CarTraffic, people: Crowd['people']) {
    this.stops = new BusStopper(traffic); this.boards = new Boards(traffic.busRuns.map((l) => ({ ref: l.ref, to: l.to }))); this.adults = people.map((p, i) => ({ i, n: p.name })).filter((p) => !/Child/.test(p.n)).map((p) => p.i);
    const build = (k: Kind): Part => {
      const t = BUSES[k], p = buildSection(t.kind, t.kind.sections[0]), arches: THREE.BufferGeometry[] = [];
      for (const u of [t.nose, t.nose + t.base]) for (const m of [-1, 1]) arches.push(part(new THREE.CylinderGeometry(t.wheel + 0.09, t.wheel + 0.09, 0.02, 32), '#101113', { p: [m * t.kind.half, t.wheel + 0.02, t.len / 2 - u], r: [0, 0, Math.PI / 2] }));
      return { ...p, body: merge([p.body, ...arches]) };
    };
    this.parts = { bus: build('bus'), midi: build('midi') }; this.tyres = { bus: wheel(BUSES.bus.wheel), midi: wheel(BUSES.midi.wheel) }; this.view('bus'); this.view('midi');
  }
  private view(kind: Kind): View {
    const root = new THREE.Group(), p = this.parts[kind], t = BUSES[kind], mesh = (g: THREE.BufferGeometry, m: THREE.Material, cast: boolean) => { const q = new THREE.Mesh(g, m); q.castShadow = cast; q.receiveShadow = m !== glass; if (m === glass) q.renderOrder = 2; return q; }; root.rotation.order = 'YXZ';
    root.add(mesh(p.body, paint, true), mesh(p.room, inner, false)); if (p.panes) root.add(mesh(p.panes, glass, false)); if (p.lights) root.add(mesh(p.lights, beam, false));
    const leaves = p.leaves.map((q) => { const e = new THREE.Group(); e.add(mesh(q.frame, paint, false), mesh(q.pane, glass, false)); root.add(e); return e; });
    const wheels = [t.nose, t.nose + t.base].flatMap((u) => [-1, 1].map((m) => { const g = new THREE.Group(); g.rotation.order = 'YXZ'; g.position.set(m * (t.kind.half - 0.11), t.wheel, t.len / 2 - u); g.add(mesh(this.tyres[kind], rubber, false)); root.add(g); return g; }));
    const board = new THREE.Mesh(new THREE.BufferGeometry(), this.boards.mat); board.visible = false; root.add(board); root.visible = false; this.object.add(root); const v: View = { kind, root, leaves, wheels, board, riders: [], bus: null, turn: 0 }; this.views.push(v); return v;
  }
  private assign(v: View, b: BusCar) {
    v.bus = b; v.board.geometry = this.boards.geometry(b.type, b.line.ref, b.line.to); v.board.visible = true; const r = rng(b.car.id * 37 + 5), who = () => this.adults[Math.floor(r() * this.adults.length)], pose = (scale: number): Pose => ({ who: who(), x: 0, y: 0, z: 0, yaw: 0, clip: 'sit', frame: r() * 30, scale, shade: r() });
    v.riders = this.adults.length ? [...seatsOf(b.type).filter(() => r() < 0.4).map((s) => ({ ...s, pose: pose(0.96 + r() * 0.05) })), { u: 1.55, side: -0.6, pose: pose(1) }] : [];
  }
  /** Zwraca pasażerów i kierowców do narysowania. */
  update(dt: number, eye: { x: number; z: number }): Pose[] {
    const list = this.stops.trams, out: Pose[] = [];
    for (const v of this.views) if (v.bus && !list.includes(v.bus)) { v.bus = null; v.root.visible = false; }
    for (const b of list) {
      const p = this.stops.middle(b), far = Math.hypot(p.x - eye.x, p.z - eye.z), old = this.views.find((v) => v.bus === b); if (far > 450) { if (old) { old.bus = null; old.root.visible = false; } continue; }
      const kind = b.type.name as Kind, v = old ?? this.views.find((q) => !q.bus && q.kind === kind) ?? this.view(kind); if (v.bus !== b) this.assign(v, b); v.root.visible = true;
      v.root.position.set(p.x, p.y + 0.02, p.z); v.root.rotation.set(p.pitch, p.yaw, 0); const e = b.open * b.open * (3 - 2 * b.open); /* skrzydła chowają się od środka, żeby nie zasłaniać kół */ v.leaves.forEach((q, k) => q.position.set(0.09 * Math.min(1, b.open * 4), 0, (k ? -1 : 1) * e * (DOOR - 0.04)));
      v.turn = (v.turn + (b.v * dt) / b.car.type.wheel) % (Math.PI * 2); v.wheels.forEach((w, i) => w.rotation.set(v.turn, i < 2 ? p.steer : 0, 0));
      if (far < 95) for (const r of v.riders) { const q = this.stops.inside(b, r.u, r.side); r.pose.x = q.x; r.pose.y = q.y; r.pose.z = q.z; r.pose.yaw = q.yaw; r.pose.frame += dt * 1.1; out.push(r.pose); }
    }
    return out;
  }
}
