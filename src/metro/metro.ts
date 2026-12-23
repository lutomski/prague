import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { CityData } from '../data/types.ts';
import type { Crowd } from '../life/crowd.ts';
import type { CollisionWorld } from '../physics/collision.ts';
import type { Intent, Player } from '../player/controller.ts';
import type { View } from '../world/parts.ts';
import { PITCH } from './build.ts';
import { entranceNear, entrances, openView } from './entrances.ts';
import type { Entrance } from './entrances.ts';
import { BELT, HALL, MetroRide, MetroWorld, SLOPE, STATIONS, stationAt, trains, waitFor } from './line.ts';
import type { Station } from './line.ts';
import { passengers } from './passengers.ts';
import { buildStations } from './station.ts';
import type { Built } from './station.ts';
import { TrainModel } from './train.ts';

/** Podziemie jest osobną sceną: gdy gość tu jest, miasto się nie rysuje, i odwrotnie. */
export class Metro {
  readonly scene = new THREE.Scene(); readonly world = new MetroWorld(); readonly ride = new MetroRide(this.world); readonly doors: Entrance[];
  active = false; private built: Built | null = null; private model: TrainModel | null = null; private from: Entrance | null = null; private boardT = 0; private readonly renderer: THREE.WebGLRenderer; private readonly crowd: Crowd;
  /** Chwila, do której odnoszą się komunikaty; zmienia się raz na postój. */
  private said = '';
  constructor(city: CityData, street: CollisionWorld, renderer: THREE.WebGLRenderer, crowd: Crowd) { this.doors = entrances(city, street); this.renderer = renderer; this.crowd = crowd; }
  near(p: { x: number; z: number }): Entrance | null { return this.active ? null : entranceNear(this.doors, p.x, p.z); }
  /** Stacje powstają dopiero przy pierwszym zejściu, więc nie wydłużają wczytywania. */
  private build() {
    if (this.built) return; this.built = buildStations(); this.model = new TrainModel(); const gen = new THREE.PMREMGenerator(this.renderer), room = new RoomEnvironment(); this.scene.environment = gen.fromScene(room, 0.04).texture; this.scene.environmentIntensity = 0.16; gen.dispose(); room.dispose();
    this.scene.background = new THREE.Color('#020202'); const hemi = new THREE.HemisphereLight('#fff6e4', '#a89a80', 1.25), sun = new THREE.DirectionalLight('#fff4e0', 0.35); sun.position.set(0.2, 1, 0.35); this.scene.add(this.built.object, this.model.object, hemi, sun);
  }
  enter(p: Player, e: Entrance, daylight: number) {
    this.build(); this.active = true; this.from = e; this.scene.add(this.crowd.object); const s = STATIONS.find((q) => q.name === e.station)!; p.world = this.world; [p.x, p.z] = this.world.freeSpot(s.top + s.out * (HALL - 2.2), 0.4, 0, 0.35); p.y = s.depth; p.yaw = p.heading = (s.out * Math.PI) / 2; p.pitch = 0; this.boardT = 0; this.built!.sky.color.setRGB(0.05 + daylight * 1.5, 0.07 + daylight * 1.65, 0.12 + daylight * 1.8);
  }
  /** Wyjście tam, skąd się zeszło, a po przejeździe najbliższym wyjściem drugiej stacji. */
  leave(p: Player, street: CollisionWorld, city: THREE.Scene) {
    const e = this.above(p); this.abandon(p, street, city); [p.x, p.z] = street.freeSpot(e.x, e.z, street.groundAt(e.x, e.z, 1e9), 0.4); p.y = street.groundAt(p.x, p.z, 1e9); p.yaw = p.heading = openView(street, p.x, p.z, p.y); p.pitch = 0.04;
  }
  abandon(p: Player, street: CollisionWorld, city: THREE.Scene) { if (!this.active) return; this.active = false; this.ride.abandon(); p.world = street; city.add(this.crowd.object); }
  atExit(p: { x: number }): Station | null { const s = stationAt(p.x); return this.active && !this.ride.active && (p.x - s.top) * s.out > HALL - 4.6 ? s : null; }
  /** Zejście odpowiadające stacji, na której jest gość: tak widzi go mapa miasta. */
  above(p: { x: number }): Entrance { const s = stationAt(p.x); return this.from?.station === s.name ? this.from : this.doors.find((d) => d.station === s.name)!; }
  walk(dt: number, t: number, i: Intent, p: Player) { if (this.ride.active) this.ride.update(dt, t, i, p); else { p.update(dt, i); this.world.carry(p, Math.min(dt, 0.1)); } }
  update(dt: number, t: number, eye: View) {
    const b = this.built!, list = trains(t); this.model!.update(list, eye.x); for (const q of b.belts) { const k = ((((t * BELT * Math.cos(Math.PI / 6)) % PITCH) + PITCH) % PITCH) * q.dir, rise = Math.abs(k) * SLOPE * (q.dir * q.s.out); q.mesh.position.set(q.x + k, rise, q.mesh.position.z); }
    if ((this.boardT -= dt) < 0) { this.boardT = 0.5; for (const d of b.boards) if (Math.abs(d.station.x - eye.x) < 130) d.set(waitFor(d.station, d.dir, t)); }
    this.crowd.begin(); for (const q of passengers(t, this.crowd.people, eye)) this.crowd.draw(q, eye); this.crowd.end();
  }
  /** Co ma teraz zabrzmieć: drzwi albo zapowiedź, każda raz. */
  cue(t: number, p: { x: number; z: number }): 'metro-doors' | 'metro-closing' | 'metro-next-malostranska' | 'metro-next-staromestska' | null {
    const mine = this.ride.train(t), q = mine ?? trains(t).find((o) => o.at && Math.abs(o.x - p.x) < 60 && Math.abs(p.z) > 4 && Math.sign(p.z) === o.dir); if (!q) return null;
    const next = mine && this.ride.next(t), key = q.at ? (q.left > 20 ? (q.left < 22.9 ? 'metro-doors' : '') : q.left < 8 && q.left > 3.5 ? 'metro-closing' : q.left < 2 && q.left > 0.6 ? 'metro-doors' : '') : next && Math.abs(q.x - next.x) < 560 && Math.abs(q.x - next.x) > 420 ? (next === STATIONS[1] ? 'metro-next-malostranska' : 'metro-next-staromestska') : '';
    const id = `${q.id}${q.at?.name ?? ''}${key}${q.left > 20}`; if (!key || id === this.said) return null; this.said = id; return key as never;
  }
  /** Głośności teł: hala, schody i jadący pociąg. */
  noise(t: number, p: { x: number; z: number }): { hall: number; belt: number; train: number } {
    const s = stationAt(p.x), u = (p.x - s.foot) * s.out, U = (s.top - s.foot) * s.out, mine = this.ride.train(t); if (mine) return { hall: 0.1, belt: 0, train: 0.22 + 0.78 * (mine.v / 16) }; let train = 0; for (const q of trains(t)) train = Math.max(train, Math.max(0, 1 - Math.max(0, Math.abs(q.x - p.x) - 48) / 130) ** 2 * (q.v / 16) * (Math.abs(p.z) > 4 ? 0.9 : 0.5));
    return { hall: 0.8, belt: Math.abs(p.z) > 4.9 ? 0.12 : u < 0 ? Math.max(0.1, 1 + u / 18) : u > U ? Math.max(0.2, 1 - (u - U) / 14) : 1, train: u > 8 ? train * Math.max(0, 1 - u / 40) : train };
  }
}
