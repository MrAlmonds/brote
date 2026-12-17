// Contabilidad de las acciones: costes en € y horas, y medidores. Aparte de las palancas para que el
// laboratorio pueda cobrar sin importar `levers` (que ya importa el laboratorio).

import { clamp } from './math';
import type { Cost, ScenarioDef, SimEvent, SimState } from './types';

export function canAfford(state: SimState, cost: Cost): 'noBudget' | 'noHours' | null {
  if (cost.euros > 0 && state.meters.budget < cost.euros) return 'noBudget';
  if (cost.hours > 0 && state.meters.pciHours < cost.hours - 1e-9) return 'noHours';
  return null;
}

/** Cobra un coste (sin comprobar). El gasto en € erosiona la confianza de Dirección. */
export function charge(state: SimState, scenario: ScenarioDef, cost: Cost, item: string): void {
  if (cost.euros) {
    state.meters.budget -= cost.euros;
    state.ledger.spent += cost.euros;
    state.ledger.byItem[item] = (state.ledger.byItem[item] ?? 0) + cost.euros;
    state.meters.trust = clamp(
      state.meters.trust - (scenario.meters.trust.perThousandEuros * cost.euros) / 1000,
      0,
      100,
    );
  }
  if (cost.hours) {
    state.meters.pciHours = Math.max(0, state.meters.pciHours - cost.hours);
    state.ledger.hoursUsed += cost.hours;
  }
}

/** Comprueba y cobra. Devuelve el motivo de rechazo o null. */
export function pay(state: SimState, scenario: ScenarioDef, cost: Cost, item: string): string | null {
  const why = canAfford(state, cost);
  if (why) return why;
  charge(state, scenario, cost, item);
  return null;
}

export function adjustMeter(
  state: SimState,
  meter: 'trust' | 'morale' | 'reputation',
  amount: number,
  source: string,
  tick: number,
  events: SimEvent[],
): void {
  if (amount === 0) return;
  state.meters[meter] = clamp(state.meters[meter] + amount, 0, 100);
  events.push({ type: 'meterDelta', tick, meter, amount, source });
}
