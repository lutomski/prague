/** Format pliku public/data/prague.json. Współrzędne płaskie [x, z, ...] w decymetrach, wysokości w metrach. */
export type RoofShape = 'hip' | 'flat' | 'pyramid' | 'dome' | 'onion' | 'skillion';
export type BuildingKind = 'house' | 'church' | 'tower' | 'civic' | 'shed' | 'roof';

export interface Building {
  id: number;
  /** Obrys zewnętrzny, przeciwnie do ruchu wskazówek w układzie (x, -z). */
  o: number[];
  h?: number[][];
  /** Spód bryły nad gruntem. */
  b: number;
  /** Wysokość okapu nad gruntem. */
  e: number;
  /** Wysokość samego dachu. */
  r: number;
  s: RoofShape;
  k: BuildingKind;
  wc?: string;
  rc?: string;
  n?: string;
  /** Kierunek spadku dachu pulpitowego w stopniach. */
  d?: number;
  /** Ściany wspólne z sąsiadem: indeksy krawędzi obrysu. */
  p?: number[];
  /** Szkielet dachu: wierzchołki [x, z, odległość, ...] i ściany. */
  sk?: { v: number[]; f: number[][] };
}
export interface Road { k: 'road' | 'ped' | 'foot' | 'steps'; w: number; p: number[]; n?: string; br?: 1; tn?: 1; /** przejście dla pieszych, 2 z pasami */ cr?: 1 | 2 }
export interface Area { k: string; o: number[]; h?: number[][] }
/** t: rodzaj lokalu, o: ma ogródek według mapy. */
export interface PointItem { k: string; x: number; z: number; n?: string; d?: number; t?: string; o?: 1 }
export interface TerrainData { x0: number; z0: number; cell: number; nx: number; nz: number; /** decymetry względem lustra Wełtawy */ h: number[] }
export interface CityData {
  buildings: Building[];
  far: { o: number[]; e: number }[];
  roads: Road[];
  plazas: Area[];
  water: Area[];
  ponds: Area[];
  greens: Area[];
  walls: { p: number[]; h: number; /** nazwa, gdy mur jest zabytkiem */ n?: string }[];
  trams: number[][];
  /** Przejazdy linii tramwajowych: numer, kierunek, tor i przystanki w metrach od początku toru. */
  lines: { ref: string; to: string; p: number[]; stops: { n: string; s: number }[] }[];
  /** Wejścia do metra. */
  metro: [number, number][];
  /** Trasy samochodów: środek pasa co 2 m i prędkość odcinkami [od punktu, km/h]. */
  drives: { p: number[]; v: number[] }[];
  /** Linie autobusowe: pas ruchu jak w `drives` i przystanki w metrach trasy. */
  buses: { ref: string; to: string; p: number[]; v: number[]; stops: { n: string; s: number }[] }[];
  /** miejsca postojowe: x, z w decymetrach i kąt w setnych radiana */ parking: number[];
  points: PointItem[];
  bridges: { id: number; n: string; o: number[] }[];
  terrain: TerrainData;
}
