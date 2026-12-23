import type { Clip } from './crowd.ts';

/** Co robi przechodzień, gdy nie idzie. */
export const ACTS = ['look', 'phone', 'photo', 'pick', 'talk', 'idle'] as const;
export type Act = 'go' | (typeof ACTS)[number];
/** Czas trwania w sekundach; podniesienie trwa dokładnie jeden cykl ruchu. */
const LAST: Record<Exclude<Act, 'go'>, [number, number]> = { look: [5, 11], phone: [8, 20], photo: [5, 10], pick: [4, 4], talk: [12, 30], idle: [4, 9] };
export interface Around { /** idzie z kimś */ pair: boolean; /** pada, ręka trzyma parasol */ wet: boolean; /** miejsce, w którym można stanąć */ clear: boolean; /** w pobliżu widać zabytek */ sight: boolean; /** prawa ręka niesie torbę */ bag: boolean }

/** Rytm jednego przechodnia: idzie, zwalnia, przystaje, robi swoje i rusza dalej. */
export class Habit {
  act: Act = 'go'; /** 0..1: ułamek zwykłej prędkości */ pace = 1; time = 0;
  private wait: number; private next: Act = 'go'; private readonly r: () => number; private readonly restless: number;
  constructor(r: () => number) { this.r = r; this.restless = 0.6 + r() * 1.4; this.wait = r() * 45 * this.restless; }

  private choose(a: Around): Act {
    const w: [Act, number][] = a.pair ? [['talk', 5], ['look', 2], ['photo', a.sight ? 2 : 0], ['idle', 1]] : a.bag ? [['look', 4], ['pick', 3], ['idle', 1]] : [['look', 4], ['phone', 3], ['photo', a.sight ? 3 : 0], ['idle', 1]];
    let q = this.r() * w.reduce((s, [, v]) => s + v, 0); for (const [k, v] of w) { q -= v; if (q < 0) return k; } return 'look';
  }
  update(dt: number, a: Around) {
    if (this.act !== 'go') {
      this.time -= dt; if (this.time <= 0 || (a.wet && this.act !== 'pick')) { this.act = 'go'; this.next = 'go'; this.wait = (14 + this.r() * 50) * this.restless; } return;
    }
    if (this.next === 'go') { this.pace = Math.min(1, this.pace + dt * 1.3); this.wait -= dt; if (this.wait <= 0) { if (a.clear && !a.wet) this.next = this.choose(a); else this.wait = 1 + this.r() * 3; } return; }
    if (!a.clear || a.wet) { this.next = 'go'; this.wait = 2 + this.r() * 4; return; }
    this.pace = Math.max(0, this.pace - dt * 1.4);
    if (this.pace < 0.05) { this.act = this.next; const [lo, hi] = LAST[this.act as 'look']; this.time = lo + this.r() * (hi - lo); this.pace = 0; }
  }
}
export const clipOf = (a: Exclude<Act, 'go'>): Clip => a;
