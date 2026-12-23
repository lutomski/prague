import { readFileSync } from 'node:fs';
import type { CityData } from '../src/data/types.ts';

export const city: CityData = JSON.parse(readFileSync(new URL('../public/data/prague.json', import.meta.url), 'utf8'));
