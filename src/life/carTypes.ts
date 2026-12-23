/** Auta wymyślonych marek. Wymiary jak u prawdziwych samochodów z tych samych klas. */
export interface CarType { brand: string; model: string; shape: 'kombi' | 'hatch' | 'sedan' | 'suv' | 'mini' | 'van'; len: number; width: number; height: number; /** rozstaw osi */ base: number; /** od zderzaka do przedniej osi */ nose: number; wheel: number; /** temperament kierowcy */ pace: number }
export const FLEET: readonly CarType[] = [
  { brand: 'VLTAVAN', model: 'Duna', shape: 'kombi', len: 4.69, width: 1.83, height: 1.47, base: 2.69, nose: 0.9, wheel: 0.325, pace: 0.97 },
  { brand: 'RHEINAU', model: 'Vier', shape: 'hatch', len: 4.28, width: 1.79, height: 1.46, base: 2.63, nose: 0.85, wheel: 0.32, pace: 1 },
  { brand: 'ISARION', model: '30', shape: 'sedan', len: 4.71, width: 1.83, height: 1.44, base: 2.85, nose: 0.8, wheel: 0.335, pace: 1.04 },
  { brand: 'VLTAVAN', model: 'Hora', shape: 'suv', len: 4.7, width: 1.88, height: 1.68, base: 2.79, nose: 0.92, wheel: 0.36, pace: 0.95 },
  { brand: 'MILO', model: 'Uno e Mezzo', shape: 'mini', len: 3.57, width: 1.63, height: 1.49, base: 2.3, nose: 0.72, wheel: 0.295, pace: 0.93 },
  { brand: 'RHEINAU', model: 'Lastra', shape: 'van', len: 4.9, width: 1.9, height: 1.97, base: 3, nose: 0.93, wheel: 0.335, pace: 0.9 },
];
