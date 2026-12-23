import type { Look, Rgb } from './weather.ts';

/** Doba nad Pragą: skąd świeci słońce, jak jasno jest na ulicy i kto jeszcze nie śpi. Godziny letnie, 0..24. */
export type Vec = [number, number, number];
const LAT = (50.087 * Math.PI) / 180, DECL = (15 * Math.PI) / 180, MOON = (6 * Math.PI) / 180, NOON = 13;
export const TIMES = { świt: 6.4, południe: 13, popołudnie: 15.8, zachód: 19.65, wieczór: 20.8, noc: 23.5 } as const;
export type Time = keyof typeof TIMES;

const wrap = (h: number) => ((h % 24) + 24) % 24;
const step = (a: number, b: number, x: number) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
/** Wartość z tabeli punktów [x, y], łączonych prostą. */
const curve = (t: [number, number][], x: number) => { if (x <= t[0][0]) return t[0][1]; for (let i = 1; i < t.length; i++) if (x <= t[i][0]) { const [a, p] = t[i - 1], [b, q] = t[i]; return p + ((q - p) * (x - a)) / (b - a); } return t[t.length - 1][1]; };
const mix = (a: Rgb, b: Rgb, k: number): Rgb => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
/** Kierunek do ciała niebieskiego: +X wschód, +Z południe. */
function toward(hour: number, noon: number, decl: number): Vec {
  const H = ((hour - noon) / 12) * Math.PI, up = Math.sin(LAT) * Math.sin(decl) + Math.cos(LAT) * Math.cos(decl) * Math.cos(H);
  return [-Math.cos(decl) * Math.sin(H), up, Math.cos(decl) * Math.sin(LAT) * Math.cos(H) - Math.sin(decl) * Math.cos(LAT)];
}

export interface Day {
  sun: Vec; moon: Vec;
  /** Kierunek, siła (1 = letnie popołudnie) i kolor tego światła, które akurat rzuca cienie. */
  light: Vec; power: number; color: Rgb;
  /** Jasność nieba, siła latarni, gwiazdy, łuna po zachodzie, rozjaśnienie oka w ciemności. */
  ambient: number; lamps: number; stars: number; dusk: number; gain: number;
}
export function dayAt(hour: number): Day {
  const sun = toward(hour, NOON, DECL), moon = toward(hour, NOON + 12.4, MOON), e = (Math.asin(sun[1]) * 180) / Math.PI;
  const day = e > -3, up = (Math.asin(Math.max(-1, Math.min(1, moon[1]))) * 180) / Math.PI;
  const warm = mix([1, 0.36, 0.12], [1, 0.58, 0.29], step(0, 11, e)), color: Rgb = day ? mix(warm, [1, 0.72, 0.43], step(9, 32, e)) : [0.55, 0.7, 1];
  return {
    sun, moon, light: day ? sun : moon, color,
    power: day ? curve([[0, 0], [3, 0.26], [10, 0.62], [25, 0.93], [38, 1]], e) : 0.017 * step(-5, -10, e) * step(1, 9, up),
    ambient: curve([[-13, 0.028], [-7, 0.075], [-2, 0.24], [3, 0.48], [10, 0.76], [25, 0.98], [38, 1]], e),
    lamps: step(2, -4, e), stars: step(-6, -13, e), dusk: step(13, 2, e) * step(-11, -3, e), gain: curve([[-12, 1.9], [-4, 1.35], [4, 1.12], [15, 1]], e),
  };
}

export interface Scene extends Look { ambient: number; lamps: number; stars: number; dusk: number; color: Rgb }
/** Pogoda w świetle danej godziny. Wzorce pogody zostają nietknięte. */
export function blaze(l: Look, d: Day): Scene {
  const a = d.ambient, glow = d.dusk * (1 - l.cover * 0.85), city = d.lamps * (1 - a);
  const haze: Rgb = [l.haze[0] * a * (1 + 0.95 * glow) + 0.02 * city, l.haze[1] * a * (1 + 0.12 * glow) + 0.015 * city, l.haze[2] * a * (1 - 0.18 * glow) + 0.012 * city];
  // Niskie chmury nad miastem podświetla jego własna łuna.
  const cloud: Rgb = [l.cloud[0] * a + 0.03 * city, l.cloud[1] * a + 0.021 * city, l.cloud[2] * a + 0.015 * city];
  return { ...l, sun: l.sun * d.power, haze, cloud, fill: l.fill * a, exposure: l.exposure * d.gain, warm: l.warm * (1 - 0.35 * d.stars), ambient: a, lamps: d.lamps, stars: d.stars * (1 - l.cover), dusk: glow, color: d.color };
}

/** Ile osób, gości kawiarni i tramwajów jest o tej porze, względem środka dnia. */
export function streetLife(hour: number): { walkers: number; seats: number; trams: number } {
  const h = wrap(hour);
  return {
    walkers: curve([[0, 0.2], [2, 0.08], [4, 0.05], [6, 0.12], [8, 0.4], [10, 0.8], [11.5, 1], [19, 1], [21, 0.75], [22.5, 0.42], [24, 0.2]], h),
    seats: curve([[7.5, 0], [9, 0.35], [12, 1], [14, 0.8], [17, 0.85], [18.5, 1], [20.5, 1], [22, 0.55], [23.2, 0]], h),
    trams: curve([[0, 0.4], [0.8, 0.3], [4.3, 0.3], [5.5, 0.8], [6.5, 1], [20.5, 1], [22, 0.6], [24, 0.4]], h),
  };
}
/** Część okien, w których pali się światło. */
export const windows = (hour: number): number => curve([[0, 0.17], [1, 0.08], [3, 0.03], [4.5, 0.04], [5.6, 0.16], [6.4, 0.12], [7.4, 0], [18.6, 0], [20, 0.34], [21, 0.5], [22, 0.46], [23, 0.3], [24, 0.17]], wrap(hour));

/** Cała doba trwa 40 minut. Wybrana pora nadchodzi jak na przyspieszonym filmie. */
const DAY_SECONDS = 2400, SWEEP = 4;
export class Clock {
  hour: number; flowing: boolean; private from = 0; private far = 0; private k = 1; private goal = 0;
  constructor(hour: number, flowing: boolean) { this.hour = hour; this.flowing = flowing; }
  get sweeping(): boolean { return this.k < 1; }
  to(h: number) { this.from = this.hour; this.goal = h; this.far = wrap(h - this.hour); this.k = this.far ? 0 : 1; }
  step(dt: number) {
    if (this.k < 1) { this.k = Math.min(1, this.k + dt / SWEEP); this.hour = this.k < 1 ? wrap(this.from + this.far * this.k * this.k * (3 - 2 * this.k)) : this.goal; }
    else if (this.flowing) this.hour = wrap(this.hour + (dt * 24) / DAY_SECONDS);
  }
}
