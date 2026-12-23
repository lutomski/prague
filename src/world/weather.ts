/** Jak wygląda, brzmi i kogo wygania z ulicy dana pogoda. Kolory są w przestrzeni liniowej. */
export type Rgb = [number, number, number];
export interface Look {
  /** Siła słońca, zachmurzenie 0..1, kolor chmur i mgły, gęstość mgły, wysokość pasa mgły na niebie. */
  sun: number; cover: number; cloud: Rgb; haze: Rgb; fog: number; hazeTop: number;
  /** Światło nieba, doświetlenie, ekspozycja, ciepło obrazu. */
  env: number; fill: number; exposure: number; warm: number;
  /** Mokry bruk, warstwa śniegu, padający deszcz, padający śnieg. */
  wet: number; snow: number; rain: number; flakes: number;
  /** Jaka część spacerowiczów i gości kawiarni zostaje na dworze. */
  walkers: number; seats: number;
}
const CLEAR: Look = { sun: 7.5, cover: 0, cloud: [0.8, 0.84, 0.9], haze: [0.485, 0.565, 0.658], fog: 0.00026, hazeTop: 0.11, env: 0.6, fill: 0.35, exposure: 1.25, warm: 1, wet: 0, snow: 0, rain: 0, flakes: 0, walkers: 1, seats: 1 };
export const WEATHERS = {
  słonecznie: CLEAR,
  pochmurno: { ...CLEAR, sun: 0, cover: 1, cloud: [0.8, 0.85, 0.92], haze: [0.56, 0.61, 0.67], fog: 0.0006, hazeTop: 0.16, env: 1.25, fill: 0.5, exposure: 1.4, warm: 0.45 },
  deszcz: { ...CLEAR, sun: 0, cover: 1, cloud: [0.4, 0.44, 0.5], haze: [0.25, 0.28, 0.32], fog: 0.0016, hazeTop: 0.3, env: 1.25, fill: 0.25, exposure: 1.5, warm: 0.15, wet: 1, rain: 1, walkers: 0.5, seats: 0 },
  mgła: { ...CLEAR, sun: 0, cover: 1, cloud: [0.72, 0.75, 0.78], haze: [0.62, 0.65, 0.68], fog: 0.0095, hazeTop: 0.95, env: 1.2, fill: 0.5, exposure: 1.35, warm: 0.4, wet: 0.35, walkers: 0.7, seats: 0.4 },
  śnieg: { ...CLEAR, sun: 0, cover: 1, cloud: [0.74, 0.78, 0.84], haze: [0.66, 0.7, 0.76], fog: 0.0022, hazeTop: 0.4, env: 1.25, fill: 0.45, exposure: 1.75, warm: 0.35, snow: 1, flakes: 1, walkers: 0.75, seats: 0 },
} satisfies Record<string, Look>;
export type Weather = keyof typeof WEATHERS;

export const parseWeather = (s: string | null): Weather => (s && Object.hasOwn(WEATHERS, s) ? (s as Weather) : 'słonecznie');

export function blend(a: Look, b: Look, k: number): Look {
  const mix = (x: number, y: number) => (k >= 1 ? y : x + (y - x) * k), out = {} as Record<string, number | number[]>;
  for (const n of Object.keys(a) as (keyof Look)[]) { const x = a[n], y = b[n]; out[n] = Array.isArray(x) ? x.map((v, i) => mix(v, (y as Rgb)[i])) : mix(x, y as number); }
  return out as unknown as Look;
}

const SECONDS = 3;
/** Płynna zmiana pogody. `step` zwraca prawdę, dopóki coś się zmienia. */
export function approach(start: Look) {
  let from = start, goal = start, k = 1;
  const s = { now: start, get done() { return k >= 1; }, to(w: Weather) { from = s.now; goal = WEATHERS[w]; k = 0; }, step(dt: number) { if (k >= 1) return false; k = Math.min(1, k + dt / SECONDS); s.now = blend(from, goal, k * k * (3 - 2 * k)); return true; } };
  return s;
}

/** Czy i-ta osoba wychodzi na dwór. Kolejne trójki mają wspólny los, więc pary idą albo zostają razem. */
export const outside = (i: number, share: number): boolean => (Math.floor(i / 3) * 0.618034 + 0.31) % 1 < share;
