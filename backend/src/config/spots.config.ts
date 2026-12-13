// Como o patio é montado: 3 setores, 12 vagas cada (36 no total).
// o "base" diz o quao longe o setor fica da cancela (A é o mais perto).
import { Spot } from '../types';

export const SECTORS = [
  { id: 'A', name: 'Proximo a entrada', base: 0 },
  { id: 'B', name: 'Setor central', base: 100 },
  { id: 'C', name: 'Setor periferico', base: 200 },
];

export const PER_SECTOR = 12;

export function buildSpots(): Spot[] {
  const spots: Spot[] = [];
  for (const sec of SECTORS) {
    for (let i = 1; i <= PER_SECTOR; i++) {
      spots.push({
        id: `${sec.id}-${String(i).padStart(2, '0')}`,
        sector: sec.id,
        num: i,
        dist: sec.base + i,
        status: 'free',
        since: Date.now(),
      });
    }
  }
  return spots;
}
