// Plano de camas: la planta entera en pequeño, con lo que se sabe de cada cama. Puro.

import type { ParsedMap, PathogenId, SimView } from '../../engine';
import { bedVisual, type BedVisualState } from './bedState';

export interface PlanBed {
  id: string;
  /** Centro de la cama, en casillas. */
  x: number;
  y: number;
  state: BedVisualState;
}

export interface BedPlan {
  width: number;
  height: number;
  rooms: { id: string; x: number; y: number; w: number; h: number }[];
  beds: PlanBed[];
  counts: { positive: number; unknown: number; negative: number };
}

export function bedPlan(map: ParsedMap, view: SimView, pathogen: PathogenId): BedPlan {
  const place = new Map(map.beds.map((b) => [b.id, b]));
  const beds: PlanBed[] = [];
  const counts = { positive: 0, unknown: 0, negative: 0 };
  for (const b of view.beds) {
    const p = place.get(b.id);
    if (!p) continue;
    const { state } = bedVisual(b, pathogen);
    beds.push({ id: b.id, x: p.x + 0.5, y: p.y + 0.5, state });
    if (state === 'colonized' || state === 'infected') counts.positive++;
    else if (state === 'unknown' || state === 'negative') counts[state]++;
  }
  // Los positivos se dibujan los últimos, por encima.
  const rank = (s: BedVisualState) => (s === 'infected' ? 2 : s === 'colonized' ? 1 : 0);
  beds.sort((a, b) => rank(a.state) - rank(b.state));
  return {
    width: map.tiles[0]?.length ?? 0,
    height: map.tiles.length,
    rooms: map.rooms.map((r) => ({ id: r.id, x: r.rect.x, y: r.rect.y, w: r.rect.w, h: r.rect.h })),
    beds,
    counts,
  };
}

/** La cama más cercana a un punto del plano (en casillas): así no hace falta acertar con el dedo. */
export function nearestBed(plan: BedPlan, x: number, y: number, reach = 3.5): string | null {
  let best: string | null = null;
  let min = reach;
  for (const b of plan.beds) {
    const d = Math.hypot(b.x - x, b.y - y);
    if (d < min) {
      min = d;
      best = b.id;
    }
  }
  return best;
}
