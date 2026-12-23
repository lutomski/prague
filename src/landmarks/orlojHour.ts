/** Przedstawienie o pełnej godzinie: Śmierć dzwoni, w oknach idą apostołowie, pieje kogut, bije dzwon. */
export type Cue = 'śmierć' | 'kogut' | 'godzina';
export interface Show { /** otwarcie okien 0..1 */ doors: number; /** jak bardzo każdy wychylił się z okna */ apostles: number[]; /** ruch ręki Śmierci i głów −1..1 */ arm: number; heads: number; /** kogut 0..1 */ crow: number }
export const APOSTLES = 12;
const OPEN = 2, PARADE = 3.6, TURN = 4.8, PAIRS = APOSTLES / 2, CLOSE = PARADE + PAIRS * TURN + 0.4, CROW = CLOSE + 2.6, STRIKE = CROW + 4, EVERY = 2.3;
const smooth = (a: number, b: number, x: number) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };

/** Orloj nie zna czasu letniego: o 15:00 bije 14 razy. */
export const strikesAt = (summerHour: number): number => ((summerHour + 22) % 24) + 1;
/** Apostołowie wychodzą od 9 do 23. */
export const nextShow = (hour: number): number => { const h = Math.floor(hour) + 1; return h < 9 || h > 23 ? 9 : h; };
/** Godzina w grze trwa 100 sekund, więc gdy doba płynie, zegar gra tylko co trzecią. */
export const playsWhenFlowing = (hour: number): boolean => hour >= 9 && hour <= 23 && hour % 3 === 0;

export class Hour {
  private t = -1; private cues: { t: number; kind: Cue }[] = []; private end = 0;
  get active(): boolean { return this.t >= 0; }
  start(summerHour: number) {
    const n = strikesAt(summerHour); this.t = 0; this.cues = [];
    for (let t = 0.3; t < CLOSE; t += 1.15) this.cues.push({ t, kind: 'śmierć' }); this.cues.push({ t: CROW, kind: 'kogut' });
    for (let i = 0; i < n; i++) this.cues.push({ t: STRIKE + i * EVERY, kind: 'godzina' }); this.end = STRIKE + n * EVERY;
  }
  stop() { this.t = -1; this.cues = []; }
  /** Zwraca to, co w tej chwili słychać. */
  step(dt: number): Cue[] { if (this.t < 0) return []; const was = this.t; this.t += dt; const now = this.cues.filter((c) => c.t >= was && c.t < this.t).map((c) => c.kind); if (this.t > this.end) this.stop(); return now; }
  pose(): Show {
    const t = this.t, on = t >= 0, ring = on ? smooth(0, 0.6, t) * (1 - smooth(CLOSE, CLOSE + 0.8, t)) : 0;
    return {
      doors: on ? smooth(OPEN - 0.6, OPEN + 1, t) * (1 - smooth(CLOSE, CLOSE + 1.5, t)) : 0,
      apostles: Array.from({ length: APOSTLES }, (_, i) => { if (!on) return 0; const a = PARADE + Math.floor(i / 2) * TURN; return smooth(a, a + 1.3, t) * (1 - smooth(a + TURN - 1.4, a + TURN - 0.1, t)); }),
      arm: ring ? ring * Math.cos(((t - 0.3) / 1.15) * Math.PI * 2) : 0, heads: ring ? ring * Math.sin(t * 2.1) : 0, crow: on ? smooth(CROW - 0.3, CROW + 0.2, t) * (1 - smooth(CROW + 1.9, CROW + 2.6, t)) : 0,
    };
  }
}
