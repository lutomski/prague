import { seen } from '../world/parts.ts';
import type { View } from '../world/parts.ts';
import { FAR } from './crowd.ts';
import { rng } from '../data/geo.ts';
import type { P2 } from '../data/geo.ts';
import type { CollisionWorld } from '../physics/collision.ts';
import { turn } from '../player/controller.ts';
import { TINTS, change, tintOf } from './crowd.ts';
import type { Crowd, Clip, Pose } from './crowd.ts';
import { Habit, clipOf } from './habits.ts';
import { PLACES } from '../ui/places.ts';
import type { WalkGraph } from './walkGraph.ts';
import { outside } from '../world/weather.ts';
import { Umbrellas } from './umbrellas.ts';

interface Walker extends Pose { edge: number; dir: 1 | -1; t: number; off: number; speed: number; friend: number; dodge: number; pause: number; out: boolean; habit: Habit; gait: 'walk' | 'stroll'; /** miejsce wśród widzów Orloja */ spot: P2 | null; /** wraca na swoją ścieżkę */ back: boolean; stuck: number; side: 1 | -1 }
interface Stander extends Pose { out: boolean; home: Clip; turnAt: number; circle: number }
/** place: nazwa lokalu, bez niej to ławka; view: 1 twarzą do ulicy, -1 do ściany. */
export interface Seat { x: number; y: number; z: number; yaw: number; place?: string; view?: number }
const NEAR = 25, REACH = FAR + 18;

/** Spacerowicze wokół gracza. Kto odejdzie za daleko, zaczyna gdzie indziej, ale wyłącznie tam, gdzie gracz go nie widzi. */
export class People {
  private readonly walkers: Walker[] = []; private readonly still: Stander[] = []; private seenFrom: { x: number; z: number } | null = null; private readonly r = rng(77);
  readonly umbrellas = new Umbrellas(); private walkersOut = 1; private seatsOut = 1; private rain = 0; private snow = false; private readonly warm: number[]; private readonly sights: P2[];
  private readonly crowd: Crowd; private readonly graph: WalkGraph; private readonly world: CollisionWorld;
  constructor(crowd: Crowd, graph: WalkGraph, world: CollisionWorld, seats: Seat[], groups: { at: P2; n: number; spread: number; look?: P2 }[], count: number, start: P2) {
    this.crowd = crowd; this.graph = graph; this.world = world;
    const r = this.r, who = () => Math.floor(r() * crowd.people.length); this.warm = crowd.people.map((p, i) => (p.light ? -1 : i)).filter((i) => i >= 0); this.sights = PLACES.map((p) => p.at);
    const pose = (clip: Clip): Pose => ({ who: who(), x: 0, y: 0, z: 0, yaw: r() * 6.28, clip, frame: r() * 30, scale: 0.92 + r() * 0.13, girth: 0.93 + r() * r() * 0.24, shade: r() });
    for (const s of seats) if (r() < 0.42) { const p = { ...pose(r() < 0.5 ? 'sit' : 'sit2'), ...s }; for (let q = 0; q < 12 && (/Child/.test(crowd.people[p.who].name) || this.still.some((o) => o.who === p.who && Math.hypot(o.x - s.x, o.z - s.z) < 9)); q++) p.who = who(); if (/Child/.test(crowd.people[p.who].name)) continue; this.still.push({ ...p, scale: 0.97 + r() * 0.05, home: p.clip, out: true, turnAt: 8 + r() * 30, circle: -1 }); }
    let circles = 0;
    for (const g of groups) for (let i = 0; i < g.n; i++) {
      circles++;
      // Stoją w kółkach po dwoje i troje, zwróceni do siebie albo do zabytku.
      const c: P2 = [g.at[0] + (r() - 0.5) * g.spread, g.at[1] + (r() - 0.5) * g.spread], k = 1 + Math.floor(r() * 3), a0 = r() * 6.28;
      for (let j = 0; j < k; j++) {
        const a = a0 + (j / k) * 6.28, x = c[0] + Math.cos(a) * 0.62, z = c[1] + Math.sin(a) * 0.62, y = world.groundAt(x, z, 1e9);
        if (world.blocked(x, z, y)) continue;
        const f = g.look && r() < 0.7 ? g.look : k > 1 ? c : [c[0] + r() - 0.5, c[1] + r() - 0.5];
        const home: Clip = k > 1 ? (j === 0 ? 'talk' : 'idle') : (['look', 'idle', 'phone', 'photo'] as const)[Math.floor(r() * 4)]; const base = pose(home); for (let q = 0; q < 12 && this.still.some((o) => o.who === base.who && Math.hypot(o.x - x, o.z - z) < 14); q++) base.who = who();
        this.still.push({ ...base, home, turnAt: 3 + r() * 9, circle: k > 1 ? circles : -1, x, y, z, yaw: Math.atan2(f[0] - x, f[1] - z) + (r() - 0.5) * 0.4, out: true });
      }
    }
    for (let i = 0; i < count; i++) { const w: Walker = { ...pose('walk'), edge: 0, dir: 1, t: 0, off: 0, speed: 1, friend: -1, dodge: 0, pause: 0, out: true, habit: new Habit(rng(9000 + i)), gait: 'walk', spot: null, back: false, stuck: 0, side: i % 2 ? 1 : -1, bag: i % 15 === 14 }; if (i % 3 === 1) w.friend = i - 1; this.walkers.push(w); this.place(w, { x: start[0], z: start[1], dx: 0, dz: 0, cos: 0 }, true); }
  }

  /** Kto jest na ulicy i kto właśnie idzie przez przejście. */
  onFoot(): { x: number; z: number; cross: boolean }[] { return this.walkers.filter((w) => w.out).map((w) => ({ x: w.x, z: w.z, cross: this.graph.edges[w.edge].cross })); }

  /** Czy zmiana w tym miejscu przejdzie niezauważona: za plecami albo poza zasięgiem rysowania. */
  hidden(eye: View, x: number, z: number): boolean { return Math.hypot(x - eye.x, z - eye.z) > FAR || !seen(eye, x, z, 24); }

  private place(w: Walker, eye: View, anywhere: boolean) {
    const g = this.graph, r = this.r; w.spot = null; w.back = w.watching = false; w.stuck = 0;
    for (let k = 0; k < 90; k++) {
      const i = Math.floor(r() * g.edges.length), e = g.edges[i], p = g.point(e, 0.5, 0), d = Math.hypot(p.x - eye.x, p.z - eye.z);
      if (!e.open || e.cross || d < 3 || d > REACH - 4 || (!anywhere && !this.hidden(eye, p.x, p.z)) || r() > (e.kind === 'ped' ? 1 : 0.35)) continue;
      w.edge = i; w.dir = r() < 0.5 ? 1 : -1; w.t = r(); w.off = r() * 2 - 1;
      w.who = this.fresh(w); w.gait = r() < 0.55 ? 'stroll' : 'walk'; w.clip = w.gait; w.fade = 0; w.habit = new Habit(r); w.speed = this.crowd.pace(w.who, w.clip as 'walk') * (0.95 + r() * 0.2);
      const q = g.point(e, w.t, 0); if (!anywhere && !this.hidden(eye, q.x, q.z)) continue; w.x = q.x; w.z = q.z; w.y = this.world.groundAt(q.x, q.z, q.y + 0.5);
      const a = g.nodes[e.a], b = g.nodes[e.b]; w.yaw = Math.atan2((b.x - a.x) * w.dir, (b.z - a.z) * w.dir);
      return;
    }
  }

  private turnOf = 0;
  private twin(w: Walker, who: number, d: number): boolean { return this.walkers.some((o) => o !== w && o.who === who && tintOf(o.shade) === tintOf(w.shade) && Math.hypot(o.x - w.x, o.z - w.z) < d) || this.still.some((o) => o.who === who && tintOf(o.shade) === tintOf(w.shade) && Math.hypot(o.x - w.x, o.z - w.z) < d * 0.5); }
  /** Osoba, której nie ma w pobliżu; w śniegu tylko ktoś ciepło ubrany. */
  private fresh(w: Walker): number {
    const near = new Float32Array(this.crowd.people.length).fill(1e9), note = (o: Pose) => { const d = Math.hypot(o.x - w.x, o.z - w.z); if (d < near[o.who]) near[o.who] = d; };
    for (const o of this.walkers) if (o !== w) note(o); for (const o of this.still) note(o);
    const all = this.snow ? this.warm : this.crowd.people.map((_, i) => i), far = all.filter((i) => near[i] > 30);
    const best = far.length ? far[Math.floor(this.r() * far.length)] : all.reduce((a, b) => (near[b] > near[a] ? b : a));
    // Ta sama sylwetka w okolicy ma zawsze inny kolor ubrania.
    const used = new Set([...this.walkers, ...this.still].filter((o) => o !== w && o.who === best && Math.hypot(o.x - w.x, o.z - w.z) < 150).map((o) => tintOf(o.shade)));
    for (let k = 0; k < 24 && used.size < TINTS && used.has(tintOf(w.shade)); k++) w.shade = this.r();
    return best;
  }
  /** Krzesło gracza: nikt na nim nie usiądzie, dopóki gracz siedzi. */
  reserved: Seat | null = null;
  /** Tramwaj w pobliżu: kierunek ucieczki i odległość od osi wagonu. */
  avoid: ((x: number, z: number) => { x: number; z: number; d: number; still?: boolean } | null) | null = null;
  taken(s: Seat): boolean { return this.still.some((p) => p.out && p.circle < 0 && p.x === s.x && p.z === s.z); }
  weather(walkers: number, seats: number, rain: number, snow = false) { this.walkersOut = walkers; this.seatsOut = seats; this.rain = rain; this.snow = snow; }
  private show(w: Walker, i: number, eye: View) {
    if (!w.out) return;
    this.crowd.draw(w, eye);
    // Najpierw ręka idzie w górę, potem otwiera się czasza.
    if (w.raise) { const open = Math.min(1, Math.max(0, w.raise * 2 - 1)); this.umbrellas.add(w.x, w.y, w.z, w.yaw, w.scale, this.crowd.people[w.who].grip, open * open * (3 - 2 * open), i); }
  }

  /** Klatki na przebytą drogę; z parasolem krok jest zawsze zwykły, więc spacerowy cykl trzeba przeliczyć. */
  private stride(w: Walker, moved: number): number {
    const p = this.crowd.people[w.who], own = this.crowd.pace(w.who, w.gait);
    return ((w.raise ?? 0) > 0.5 ? (moved / this.crowd.pace(w.who, 'walk')) * (p.clips[w.gait][1] / p.clips.brolly[1]) : moved / own) * 30;
  }

  /** Najbliższy zabytek w zasięgu wzroku, wart zdjęcia. */
  private sightFrom(w: Walker): P2 | null { let best: P2 | null = null, d = 170; for (const s of this.sights) { const q = Math.hypot(s[0] - w.x, s[1] - w.z); if (q < d && q > 12) { d = q; best = s; } } return best; }
  /** Postój: obrót ku temu, co ogląda, i właściwy ruch. */
  private act(w: Walker, i: number, sight: P2 | null, lone: boolean, dt: number, player: { x: number; z: number }) {
    const a = w.habit.act; if (a === 'go') return; const mate = lone ? null : this.walkers[i + 1];
    const clip = a === 'talk' && Math.floor(w.habit.time / 5) % 2 ? 'idle' : clipOf(a); if (w.clip !== clip) change(w, clip, clip === 'pick' ? 0 : w.x * 7 % 20);
    // Podnoszenie to jeden pełny ruch, bez zapętlenia.
    const [, n, , fps] = this.crowd.people[w.who].clips[clip]; w.frame += dt * (fps ?? 4); if (clip === 'pick') w.frame = Math.min(w.frame, n - 1);
    const to = a === 'talk' && mate ? [mate.x, mate.z] : a === 'photo' && sight ? sight : null; if (to) w.yaw = turn(w.yaw, Math.atan2(to[0] - w.x, to[1] - w.z), 1 - Math.exp(-dt * 2.5));
    this.yieldTo(w, dt, player);
  }
  /** Pokaz na Orloju: `at` to zegar, `face` kierunek, w którym patrzy. */
  gather: { at: P2; face: P2 } | null = null; private spots: P2[] | null = null;
  /** Przechodnie z okolicy dostają miejsca w półkolu przed zegarem; po pokazie każdy wraca na najbliższą ścieżkę. */
  private summon(player: { x: number; z: number }) {
    const q = this.gather;
    if (!q) { if (this.spots) { this.spots = null; for (const w of this.walkers) if (w.spot) { w.spot = null; w.watching = false; w.stuck = 0; if (w.friend < 0) { w.back = true; this.rejoin(w); } } } return; }
    if (!this.spots) {
      this.spots = []; const a0 = Math.atan2(q.face[0], q.face[1]);
      for (const R of [8.4, 10, 11.7]) for (let a = -0.85; a <= 0.85; a += 1.25 / R) { const b = a0 + a + (this.r() - 0.5) * 0.03, d = R + (this.r() - 0.5) * 0.5, x = q.at[0] + Math.sin(b) * d, z = q.at[1] + Math.cos(b) * d; if (!this.world.blocked(x, z, this.world.groundAt(x, z, 1e9))) this.spots.push([x, z]); }
    }
    if (!this.spots.length) return;
    this.walkers.forEach((w) => {
      if (w.spot || w.back || !w.out || !this.spots!.length || w.habit.act !== 'go') return; const d = Math.hypot(w.x - q.at[0], w.z - q.at[1]); if (d > 75) return;
      // Każdy wybiera miejsce po swojej stronie, nie tuż przy graczu.
      let best = -1, e = 1e9; this.spots!.forEach((s, k) => { const c = Math.hypot(s[0] - w.x, s[1] - w.z); if (c < e && Math.hypot(s[0] - player.x, s[1] - player.z) > 1.3) { e = c; best = k; } }); if (best >= 0) { w.spot = this.spots!.splice(best, 1)[0]; w.stuck = 0; }
    });
  }
  private rejoin(w: Walker) {
    const g = this.graph; let best = 1e9; g.edges.forEach((e, i) => { if (e.kind !== 'ped' || !e.open) return; for (const t of [0.15, 0.5, 0.85]) { const p = g.point(e, t, 0), d = Math.hypot(p.x - w.x, p.z - w.z) + (Math.abs(p.y - w.y) > 2 ? 40 : 0); if (d < best) { best = d; w.edge = i; w.t = t; } } }); w.dir = this.r() < 0.5 ? 1 : -1;
  }
  /** Droga na miejsce i z powrotem na przełaj przez plac, z obchodzeniem przeszkód. */
  private audience(w: Walker, i: number, dt: number, player: { x: number; z: number }) {
    const e = this.graph.edges[w.edge], home = w.spot ? null : this.graph.point(e, w.t, e.clear * w.off), tx = home ? home.x : w.spot![0], tz = home ? home.z : w.spot![1], dx = tx - w.x, dz = tz - w.z, d = Math.hypot(dx, dz);
    if (home && (d < 1.2 || w.stuck > 8)) { w.back = false; return; }
    if (!home && (d < 0.3 || w.watching || (w.stuck > 5 && d < 6))) {
      const q = this.gather!.at; w.watching = true; const beat = Math.floor((w.frame / 40 + i * 0.37) % 3), clip: Clip = w.bag || (w.raise ?? 0) > 0 ? 'idle' : beat === 1 ? 'photo' : beat === 2 ? 'look' : 'idle';
      if (w.clip !== clip && !w.fade) { const f = w.frame; change(w, clip, f); } w.frame += dt * (this.crowd.people[w.who].clips[w.clip][3] ?? 4); w.yaw = turn(w.yaw, Math.atan2(q[0] - w.x, q[1] - w.z), 1 - Math.exp(-dt * 2.5)); this.yieldTo(w, dt, player); return;
    }
    if (!home && w.stuck > 5) { w.spot = null; w.stuck = 0; if (w.friend < 0) { w.back = true; this.rejoin(w); } return; }
    change(w, w.gait); const step = Math.min(d, w.speed * 1.15 * dt), a = Math.atan2(dx, dz); let moved = 0;
    for (const o of [0, 0.5, 1, 1.5, 2.1, -0.5, -1, -1.5]) { const b = a + o * w.side, x = w.x + Math.sin(b) * step, z = w.z + Math.cos(b) * step, nx = x + Math.sin(b) * 0.25, nz = z + Math.cos(b) * 0.25; if (this.world.blocked(x, z, w.y) || this.world.blocked(nx, nz, w.y) || Math.hypot(nx - player.x, nz - player.z) < 0.8 && Math.hypot(w.x - player.x, w.z - player.z) > Math.hypot(nx - player.x, nz - player.z)) continue; w.x = x; w.z = z; moved = step; w.yaw = turn(w.yaw, b, 1 - Math.exp(-dt * 5)); break; }
    // Bez zbliżania się do celu licznik rośnie, więc nikt nie krąży w kółko bez końca.
    const gain = d - Math.hypot(tx - w.x, tz - w.z); w.stuck = gain > step * 0.3 ? Math.max(0, w.stuck - dt * 0.5) : w.stuck + dt; w.y += (this.world.groundAt(w.x, w.z, w.y + 0.5) - w.y) * (1 - Math.exp(-dt * 12)); w.frame += this.stride(w, moved);
  }
  /** Stojący robi miejsce graczowi. */
  private yieldTo(w: Walker, dt: number, player: { x: number; z: number }) { const dx = w.x - player.x, dz = w.z - player.z, d = Math.hypot(dx, dz) || 1; if (d < 0.75) { const k = (0.75 - d) * Math.min(1, dt * 6), x = w.x + (dx / d) * k, z = w.z + (dz / d) * k; if (!this.world.blocked(x, z, w.y)) { w.x = x; w.z = z; } } }
  /** Stojący i siedzący zmieniają zajęcie co kilka lub kilkanaście sekund; w kółku mówi jedna osoba naraz. */
  private stir(p: Stander, dt: number) {
    p.turnAt -= dt; if (p.turnAt > 0) return; const r = this.r; p.turnAt = 5 + r() * 12;
    if (p.home === 'sit' || p.home === 'sit2') { change(p, p.clip === 'sit' ? 'sit2' : 'sit'); p.turnAt += 10; return; }
    if (p.circle >= 0) { if (p.clip === 'talk') { const others = this.still.filter((o) => o.circle === p.circle && o !== p); if (others.length) { change(p, 'idle'); change(others[Math.floor(r() * others.length)], 'talk'); } } else change(p, r() < 0.3 ? 'look' : 'idle'); return; }
    change(p, (['look', 'idle', 'phone', 'photo', 'look'] as const)[Math.floor(r() * 5)]);
  }

  update(dt: number, eye: View, player: { x: number; z: number }, extra: Pose[]) {
    dt = Math.min(dt, 0.1);
    const g = this.graph, c = this.crowd;
    // Po przeniesieniu gracza cała okolica jest nowa, więc ludzie mogą stanąć wszędzie.
    const fresh = !this.seenFrom || Math.hypot(eye.x - this.seenFrom.x, eye.z - this.seenFrom.z) > 15; this.seenFrom = { x: eye.x, z: eye.z };
    const settle = (p: Pose & { out: boolean }, want: boolean) => { if (p.out !== want && (fresh || this.hidden(eye, p.x, p.z))) p.out = want; };
    this.walkers.forEach((w, i) => {
      settle(w, outside(i, this.walkersOut));
      // Każdy sięga po parasol w swojej chwili; co piąty idzie bez.
      const goal = this.rain > 0.2 + (i % 7) * 0.09 && i % 5 < 4 ? 1 : 0, was = w.raise ?? 0; w.raise = fresh ? goal : goal > was ? Math.min(goal, was + dt * 0.9) : Math.max(goal, was - dt * 0.9);
      if (this.snow && this.crowd.people[w.who].light && (fresh || this.hidden(eye, w.x, w.z))) w.who = this.fresh(w);
      if (w.fade) w.fade = Math.max(0, w.fade - dt * 2.4);
    });
    if (fresh) for (const w of this.walkers) if (w.friend >= 0) { const o = this.walkers[w.friend]; w.x = o.x + Math.cos(o.yaw) * 0.72; w.z = o.z - Math.sin(o.yaw) * 0.72; w.y = o.y; w.yaw = o.yaw; }
    // Dwie takie same osoby, które się zeszły: jedna zmienia wygląd, gdy nikt nie patrzy.
    for (let q = 0; q < (fresh ? this.walkers.length : 12); q++) { const w = this.walkers[(this.turnOf = (this.turnOf + 1) % this.walkers.length)]; if ((fresh || this.hidden(eye, w.x, w.z)) && this.twin(w, w.who, 40)) w.who = this.fresh(w); }
    // Czapki i szaliki, tak jak każda zmiana wyglądu, pojawiają się tylko poza wzrokiem.
    const dress = (p: Pose) => { if (!!p.warm !== this.snow && (fresh || this.hidden(eye, p.x, p.z))) p.warm = this.snow; }; this.walkers.forEach(dress); this.still.forEach(dress); this.summon(player);
    c.begin(); this.umbrellas.begin();
    for (const p of extra) { if (p.warm === undefined) p.warm = this.snow; else dress(p); c.draw(p, eye); }
    this.still.forEach((p, i) => { p.frame += dt * (c.people[p.who].clips[p.clip][3] ?? 4); if (p.fade) p.fade = Math.max(0, p.fade - dt * 1.8); if (this.snow && c.people[p.who].light && (fresh || this.hidden(eye, p.x, p.z))) p.who = this.warm[i % this.warm.length];
      this.stir(p, dt); settle(p, this.rain < 0.5 && outside(i, p.home === 'sit' || p.home === 'sit2' ? this.seatsOut : this.walkersOut) && !(this.reserved && p.x === this.reserved.x && p.z === this.reserved.z)); if (p.out) c.draw(p, eye); });
    this.walkers.forEach((w, i) => {
      const lead = w.friend >= 0 ? this.walkers[w.friend] : null;
      if (lead && w.spot) { this.audience(w, i, dt, player); this.show(w, i, eye); return; }
      if (lead) {
        // Para idzie ramię w ramię.
        const s = Math.cos(lead.yaw) * 0.72, q = -Math.sin(lead.yaw) * 0.72;
        if (lead.habit.act !== 'go' && Math.hypot(lead.x - w.x, lead.z - w.z) < 1.6) {
          // Prowadzący przystanął: druga osoba zwraca się do niego i słucha albo rozgląda się obok.
          const listen = lead.habit.act === 'talk'; change(w, listen ? (Math.floor(lead.habit.time / 5) % 2 ? 'talk' : 'idle') : 'look'); if (listen) w.yaw = turn(w.yaw, Math.atan2(lead.x - w.x, lead.z - w.z), 1 - Math.exp(-dt * 3));
          w.frame += dt * (c.people[w.who].clips[w.clip][3] ?? 4); this.show(w, i, eye); return;
        }
        w.gait = lead.gait; change(w, w.gait); w.y = lead.y; w.yaw = turn(w.yaw, lead.yaw, 1 - Math.exp(-dt * 6));
        // Gdzie jest za ciasno albo stoi pojazd, druga osoba idzie krok za pierwszą.
        const tight = this.world.blocked(lead.x + s, lead.z + q, w.y) || !!this.avoid?.(lead.x + s, lead.z + q), tx = tight ? lead.x - Math.sin(lead.yaw) * 0.85 : lead.x + s, tz = tight ? lead.z - Math.cos(lead.yaw) * 0.85 : lead.z + q;
        const px = w.x, pz = w.z, gap = Math.hypot(tx - w.x, tz - w.z);
        if (gap > 4 && (fresh || (this.hidden(eye, w.x, w.z) && this.hidden(eye, tx, tz)))) { w.x = tx; w.z = tz; }
        else { const k = Math.min(1 - Math.exp(-dt * 5), (2.6 * dt) / (gap || 1)); w.x += (tx - w.x) * k; w.z += (tz - w.z) * k; w.frame += this.stride(w, Math.hypot(w.x - px, w.z - pz)); }
        this.show(w, i, eye); return;
      }
      const far = Math.hypot(w.x - eye.x, w.z - eye.z);
      if (fresh ? far > REACH : far > REACH && this.hidden(eye, w.x, w.z)) this.place(w, eye, fresh);
      if (w.spot || w.back) { this.audience(w, i, dt, player); this.show(w, i, eye); return; }
      // Stojące auto obchodzą bokiem. Przed tramwajem czekają, a kto stoi za blisko, odsuwa się.
      const at = this.avoid?.(w.x, w.z) ?? null, ahead = this.avoid?.(w.x + Math.sin(w.yaw) * 0.5, w.z + Math.cos(w.yaw) * 0.5) ?? null, halt = !!ahead && !ahead.still && (!at || ahead.d < at.d), near = at ?? (ahead?.still ? ahead : null);
      const e = g.edges[w.edge]; const lone = !this.walkers[i + 1] || this.walkers[i + 1].friend !== i, sight = this.sightFrom(w); w.habit.update(dt, { pair: !lone, wet: (w.raise ?? 0) > 0 || this.rain > 0.2, clear: !near && !halt && e.kind === 'ped' && !this.avoid?.(w.x + 1.5, w.z) && !this.avoid?.(w.x - 1.5, w.z), sight: !!sight, bag: !!w.bag });
      if (w.habit.act !== 'go' && !near) { this.act(w, i, sight, lone, dt, player); this.show(w, i, eye); return; }
      change(w, w.gait); const step = halt ? 0 : w.speed * w.habit.pace * dt;
      w.t += (w.dir * step) / e.len;
      if (w.t > 1 || w.t < 0) { const over = (w.t > 1 ? w.t - 1 : -w.t) * e.len, n = g.next(w.edge, w.dir, this.r); if (n.dir !== w.dir) w.off *= -1; w.edge = n.edge; w.dir = n.dir; w.t = n.dir > 0 ? Math.min(1, over / g.edges[n.edge].len) : 1 - Math.min(1, over / g.edges[n.edge].len); }
      const q = g.edges[w.edge], p = g.point(q, w.t, q.clear * w.off);
      // Ustępują drogi graczowi, odchylając się w bok.
      let tx = p.x, tz = p.z; const dx = tx - player.x, dz = tz - player.z, d = Math.hypot(dx, dz) || 1;
      if (d < 1.7) { const k = (1.7 - d) * 0.9, sx = -dz / d, sz = dx / d; tx += (dx / d) * k * 0.6 + sx * k; tz += (dz / d) * k * 0.6 + sz * k; }
      if (near) { tx = w.x + near.x * (2.45 - near.d); tz = w.z + near.z * (2.45 - near.d); if (near.still) { const a = g.nodes[q.a], b = g.nodes[q.b], along = ((b.z - a.z) * near.x - (b.x - a.x) * near.z) * w.dir / q.len, s = Math.abs(along) > 0.25 ? Math.sign(along) : w.side; tx -= near.z * s; tz += near.x * s; } } else if (halt) { tx = w.x; tz = w.z; }
      const k = 1 - Math.exp(-dt * 3.2), px = w.x, pz = w.z;
      let mx = (tx - w.x) * k, mz = (tz - w.z) * k; const L = Math.hypot(mx, mz), cap = w.speed * 1.6 * Math.max(0.12, w.habit.pace) * dt;
      if (L > cap) { mx *= cap / L; mz *= cap / L; }
      if (!this.world.blocked(w.x + mx, w.z + mz, w.y)) { w.x += mx; w.z += mz; } else { const back = Math.min(k * 0.3, cap / (Math.hypot(p.x - w.x, p.z - w.z) || 1)); w.x += (p.x - w.x) * back; w.z += (p.z - w.z) * back; }
      const moved = Math.hypot(w.x - px, w.z - pz);
      if (moved > 0.0015) w.yaw = turn(w.yaw, Math.atan2(w.x - px, w.z - pz), 1 - Math.exp(-dt * 5));
      const gy = this.world.groundAt(w.x, w.z, w.y + 0.5); w.y += (gy - w.y) * (far < NEAR ? 1 - Math.exp(-dt * 12) : 1);
      w.frame += this.stride(w, moved);
      this.show(w, i, eye);
    });
    c.end(); this.umbrellas.end();
  }
}
