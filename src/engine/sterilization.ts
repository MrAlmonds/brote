// Esterilización (central del sótano −2): el cuello de botella del bloque quirúrgico.
//
// Qué modela, y qué no:
//   - Cada día la central lanza unos ciclos de autoclave; cada ciclo deja una caja de instrumental por
//     intervención. Sin caja estéril, el quirófano no empieza el caso siguiente: la cirugía se suspende.
//   - Cada ciclo lleva un control biológico (esporas de Geobacillus) que tarda horas en leerse. El jugador
//     elige la política: esperar la lectura (seguro, pero el programa se retrasa) o liberar antes
//     (el programa va holgado, pero si el ciclo falló se habrá operado con material no estéril).
//   - Si un ciclo falla, hay que saber qué cajas salieron de él y a qué pacientes llegaron: eso es la
//     trazabilidad. Retirar el lote y revisar a los expuestos es una acción con coste.
//   - El fallo del ciclo es verdad (`failed`); lo conocido es solo el resultado del control cuando llega.
//
// Honestidad epidemiológica: en un hospital con ciclos validados el riesgo real de infección por el
// instrumental es casi nulo (PMID 37890956). Aquí está amplificado para que la decisión exista, y el
// informe final se lo dice al jugador. Las cifras y su fuente están en el escenario.

import { adjustMeter, charge } from './accounting';
import type { RngStreams } from './rng';
import { hourOf, TICKS_PER_DAY } from './time';
import type {
  Action,
  PatientId,
  ScenarioDef,
  SimEvent,
  SimState,
  SterilizationDef,
  SterilizationLot,
  SterilizationState,
} from './types';
import { orderScreening } from './lab';

export function createSterilizationState(def: SterilizationDef): SterilizationState {
  // El almacén no empieza vacío: está el material de la víspera, ya con su control leído y correcto.
  const stock: SterilizationLot = {
    id: 'L000',
    autoclave: 1,
    startedTick: -def.cycleHours - def.indicatorHours,
    readyTick: -def.indicatorHours,
    indicatorTick: 0,
    sets: def.storeCapacity,
    failed: false,
    used: [],
    known: true,
    recalledTick: null,
    discarded: false,
  };
  return {
    release: def.initialRelease,
    lots: [stock],
    nextId: 1,
    suspended: 0,
    lastSuspendedTick: null,
    exposed: 0,
    recalls: 0,
  };
}

/** Cajas estériles disponibles ahora mismo, con la política en vigor. */
export function availableSets(state: SimState, tick: number): number {
  const s = state.sterilization;
  if (!s) return 0;
  return s.lots.filter((l) => usable(l, s.release, tick)).reduce((n, l) => n + l.sets, 0);
}

/** ¿Se pueden usar las cajas de este lote ahora? */
function usable(l: SterilizationLot, release: SterilizationState['release'], tick: number): boolean {
  if (l.sets <= 0 || l.discarded) return false;
  if (tick < l.readyTick) return false;
  // Esperando la lectura: solo cuando el control ha salido y ha salido bien.
  if (release === 'wait') return tick >= l.indicatorTick && !l.failed;
  return true;
}

/**
 * Toma una caja estéril para una intervención. Devuelve el lote del que sale (null si no hay ninguna).
 * Se sirve siempre del lote más antiguo utilizable: así la trazabilidad es la de un almacén real.
 */
export function takeSet(state: SimState, patientId: PatientId, tick: number): SterilizationLot | null {
  const s = state.sterilization;
  if (!s) return null;
  const lot = s.lots
    .filter((l) => usable(l, s.release, tick))
    .sort((a, b) => a.startedTick - b.startedTick)[0];
  if (!lot) return null;
  lot.sets--;
  lot.used.push(patientId);
  if (lot.failed) s.exposed++;
  return lot;
}

/** Una hora de la central: ciclos nuevos, lectura de los controles y caducidad del material. */
export function sterilizationHour(
  state: SimState,
  scenario: ScenarioDef,
  streams: RngStreams,
  tick: number,
  events: SimEvent[],
): void {
  const def = scenario.sterilization;
  const s = state.sterilization;
  if (!def || !s) return;
  const hour = hourOf(tick);

  // 1. Ciclos del día: uno por autoclave a cada hora de carga, mientras quepa en el almacén.
  if (def.loadHours.includes(hour)) {
    const stored = s.lots.filter((l) => !l.discarded).reduce((n, l) => n + l.sets, 0);
    if (stored >= def.storeCapacity) return;
    const room = Math.max(0, def.storeCapacity - stored);
    const cycles = Math.min(def.autoclaves, Math.ceil(room / def.setsPerCycle));
    for (let a = 0; a < cycles; a++) {
      const id = `L${String(s.nextId++).padStart(3, '0')}`;
      const r = streams.deriveChance(`sterile:${id}`);
      const failed = r.bernoulli(def.failureProb);
      s.lots.push({
        id,
        autoclave: a + 1,
        startedTick: tick,
        readyTick: tick + def.cycleHours,
        indicatorTick: tick + def.cycleHours + def.indicatorHours,
        sets: def.setsPerCycle,
        failed,
        used: [],
        known: false,
        recalledTick: null,
        discarded: false,
      });
      events.push({ type: 'sterilizationCycle', tick, lotId: id, autoclave: a + 1 });
    }
  }

  // 2. Lectura del control biológico: lo conocido llega aquí, no antes.
  for (const l of s.lots) {
    if (l.known || tick < l.indicatorTick) continue;
    l.known = true;
    if (!l.failed) continue;
    // Lo que quedaba del lote se retira; lo ya usado es el problema.
    const left = l.sets;
    l.sets = 0;
    l.discarded = true;
    events.push({
      type: 'sterilizationFailure',
      tick,
      lotId: l.id,
      autoclave: l.autoclave,
      exposed: l.used.length,
      discarded: left,
    });
    // Un control positivo sin consecuencias es un aviso; con pacientes ya operados, un problema serio.
    // Solo la planta de la misión mueve los medidores: lo que pasa en una planta de fondo no se le
    // puede cobrar a quien no lo ve ni puede decidirlo.
    if (l.used.length > 0 && !state.background)
      adjustMeter(state, 'trust', -2 * l.used.length, 'sterilization', tick, events); // diseño de juego
  }

  // 3. El material estéril tiene fecha: lo que nadie usa en unos días vuelve a la central.
  const keep = tick - def.shelfLifeDays * TICKS_PER_DAY;
  for (const l of s.lots) if (!l.discarded && l.sets > 0 && l.readyTick < keep) l.sets = 0;
  // Los lotes agotados y ya leídos se guardan solo mientras pueda interesar su trazabilidad.
  s.lots = s.lots.filter((l) => l.sets > 0 || !l.known || tick - l.indicatorTick < 28 * TICKS_PER_DAY);
}

export const STERILIZATION_ACTIONS = new Set<Action['type']>(['setSterilizationRelease', 'recallLot']);

export function applySterilizationAction(
  state: SimState,
  scenario: ScenarioDef,
  action: Action,
  tick: number,
  events: SimEvent[],
): string | null {
  const def = scenario.sterilization;
  const s = state.sterilization;
  if (!def || !s) return 'noSterilization';
  switch (action.type) {
    case 'setSterilizationRelease':
      if (s.release === action.mode) return 'noChange';
      s.release = action.mode;
      return null;

    case 'recallLot': {
      const lot = s.lots.find((l) => l.id === action.lotId);
      if (!lot) return 'unknownLot';
      if (!lot.known) return 'notReported';
      if (lot.recalledTick !== null) return 'alreadyDone';
      const cost = scenario.economy.costs.sterilizationRecall;
      const why = canAffordRecall(state, cost.euros, cost.hours);
      if (why) return why;
      charge(state, scenario, cost, 'sterilizationRecall');
      lot.recalledTick = tick;
      lot.sets = 0;
      lot.discarded = true;
      s.recalls++;
      // Lo que de verdad importa: revisar a quien se operó con ese material.
      let traced = 0;
      for (const id of lot.used) {
        const p = state.patients[id];
        if (!p) continue;
        orderScreening(state, scenario, p, 'manual', tick);
        traced++;
      }
      events.push({ type: 'lotRecalled', tick, lotId: lot.id, traced, exposed: lot.used.length });
      // Retirar el lote y revisar a los expuestos es lo correcto, y la dirección lo reconoce.
      if (lot.failed && !state.background) adjustMeter(state, 'trust', 3, 'lotRecalled', tick, events); // diseño de juego
      return null;
    }
    default:
      return 'notSterilization';
  }
}

function canAffordRecall(state: SimState, euros: number, hours: number): 'noBudget' | 'noHours' | null {
  if (euros > 0 && state.meters.budget < euros) return 'noBudget';
  if (hours > 0 && state.meters.pciHours < hours - 1e-9) return 'noHours';
  return null;
}

/** Pacientes operados con material de un lote que falló (verdad: para el informe final). */
export function exposedPatients(state: SimState): { lotId: string; patients: PatientId[] }[] {
  const s = state.sterilization;
  if (!s) return [];
  return s.lots
    .filter((l) => l.failed && l.used.length > 0)
    .map((l) => ({ lotId: l.id, patients: [...l.used] }));
}
