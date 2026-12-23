/** Głośność źródła 0..1 zależnie od odległości; poza zasięgiem dokładnie zero. */
export function loudness(d: number, range: number): number { const k = Math.max(0, 1 - d / range); return k * k; }
/** Płynne przejście do nowej głośności. Najpierw kasuje wcześniejsze plany, bo inaczej rampa startowa cofa wyciszenie. */
export function fade(g: AudioParam, to: number, t: number) { const v = g.value; g.cancelScheduledValues(t); g.setValueAtTime(v, t); g.setTargetAtTime(to, t, 0.15); }

export interface Hear { crowd: number; river: number; trees: number; tram: number; car: number; busker: number; moving: number; bike: boolean; travelled: number; rain: number; snow: number; night: number; /** pod ziemią: hala, ruchome schody i pociąg */ metro?: { hall: number; belt: number; train: number } }
/** Tła w pętli: nazwa pliku i długość pętli w sekundach. Plik jest o sekundę dłuższy: dalej gra już jego początek. */
export const BEDS = { river: 21.5, crowd: 27.5, birds: 27.5, crickets: 19.5, rain: 21.5, air: 21.5, tram: 14.5, car: 11.5, bike: 11.5, 'metro-hall': 19.5, 'metro-train': 15.5, escalator: 11.5 } as const;
/** Muzyka odtwarzana strumieniem, bez rozpakowywania całości do pamięci. */
export const TRACKS = ['piano', 'accordion'] as const;
export const HITS = ['tram-bell', 'bike-bell', 'doors', 'cup', 'pigeons', 'death-bell', 'rooster', 'tower-bell', 'metro-doors', 'metro-closing', 'metro-next-malostranska', 'metro-next-staromestska'] as const;
/** Pojedyncze kroki: ile ich jest w pliku i co ile sekund się zaczynają. */
export const STEPS = { steps: 10, 'snow-steps': 9 } as const, SLOT = 0.6;
export type Bed = keyof typeof BEDS; export type Track = (typeof TRACKS)[number]; export type Hit = (typeof HITS)[number];

/** Głośność każdego tła w danej chwili. Nagrania mają wyrównany poziom, więc liczby są porównywalne. */
export function levels(h: Hear): Record<Bed | Track, number> {
  const under = { 'metro-hall': (h.metro?.hall ?? 0) * 0.3, escalator: (h.metro?.belt ?? 0) * 0.32, 'metro-train': (h.metro?.train ?? 0) * 0.55 };
  // Pod ziemię nie dochodzi nic z ulicy, zostaje tylko cicha muzyka.
  if (h.metro) return { river: 0, crowd: 0.05, air: 0, rain: 0, birds: 0, crickets: 0, tram: 0, car: 0, bike: 0, accordion: 0, piano: 0.1, ...under };
  const dry = Math.max(0, 1 - h.rain * 1.4), busker = loudness(h.busker, 55);
  return {
    ...under, river: h.river * 0.42, crowd: 0.03 + h.crowd * 0.5, air: 0.12, rain: h.rain * 0.5,
    birds: (0.03 + h.trees * 0.3) * dry * Math.max(0, 1 - h.night * 1.5) * (1 - h.snow * 0.7),
    crickets: h.night > 0.5 && h.snow < 0.2 ? h.trees * 0.16 * h.night * dry : 0,
    tram: loudness(h.tram, 70) * 0.8, car: loudness(h.car, 42) * 0.4, bike: h.bike ? Math.min(1, h.moving / 6) * 0.35 : 0,
    accordion: busker * 0.6, piano: 0.2 * Math.max(0, 1 - busker * 1.6),
  };
}
/** Kolejne nagranie z puli, nigdy to samo dwa razy z rzędu; `r` losowe 0..1. */
export function variant(n: number, last: number, r: number): number { if (last < 0) return Math.min(n - 1, Math.floor(r * n)); const k = Math.min(n - 2, Math.floor(r * (n - 1))); return k >= last ? k + 1 : k; }
