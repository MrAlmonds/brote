// Herramientas a pie de cama: lo que el equipo de control de infecciones comprueba con sus propios ojos.
//
//   · Linterna UV. Antes de una limpieza terminal se marcan diez puntos con un gel que no se ve; después, la linterna
//     enseña los que nadie ha tocado. Lo que falta se repasa en el momento, y ver las marcas mejora las limpiezas
//     siguientes (Carling 2010, PMID 20081531: del 49,5 % al 82 % de los puntos).
//   · Hisopo de la cama o del desagüe de la habitación: el cultivo del entorno dice si el reservorio está ahí, y su
//     aislado se puede tipar con los de los pacientes.
//   · Acompañar a una persona del turno: `coaching.ts`. Mirar una vía: `lines.ts`.
//
// Verdad frente a vigilancia: lo que quedó sin limpiar y lo que hay en una superficie solo se conoce si alguien lo mira.
// Aleatoriedad: generadores derivados de (hora, cama), iguales en la partida y en su contrafactual.

import { pay } from './accounting';
import { startCoaching } from './coaching';
import type { RngStreams } from './rng';
import { TICKS_PER_DAY, TICKS_PER_WEEK } from './time';
import { reduceContamination } from './transmission';
import type {
  Action,
  BedId,
  BedsideDef,
  BedsideState,
  CleaningPoint,
  ScenarioDef,
  SimEvent,
  SimState,
} from './types';

export const CLEANING_POINTS: readonly CleaningPoint[] = [
  'rail',
  'table',
  'locker',
  'call',
  'phone',
  'switch',
  'door',
  'tap',
  'pole',
  'chair',
];

export function createBedsideState(): BedsideState {
  return {
    terminal: {},
    cleaners: { level: 0, tick: 0 },
    checks: [],
    watch: null,
    sessions: [],
    swabs: [],
    nextSwabId: 1,
    weeks: [],
  };
}

const BEDSIDE_ACTIONS = new Set<Action['type']>(['checkCleaning', 'coachStaff', 'swab']);
export const isBedsideAction = (a: Action): boolean => BEDSIDE_ACTIONS.has(a.type);

/** Parte de la mejora posible que el equipo de limpieza conserva hoy (0–1). */
export function cleanersLevel(state: SimState, scenario: ScenarioDef, tick: number): number {
  const c = state.bedside.cleaners;
  const days = scenario.bedside.cleaning.halfLifeDays;
  return c.level * Math.pow(0.5, (tick - c.tick) / (days * TICKS_PER_DAY));
}

/** Fracción media de los puntos que se limpian hoy en una limpieza terminal. */
export function terminalThoroughness(state: SimState, scenario: ScenarioDef, tick: number): number {
  const t = scenario.staffing.terminalCleaning;
  return t.baseline + (t.withFeedback - t.baseline) * cleanersLevel(state, scenario, tick);
}

/**
 * Probabilidad de limpiar cada punto para que la media sea la que toca: el patrón (el grifo casi siempre, el
 * interruptor casi nunca) se conserva y lo que mejora es lo que se olvidaba.
 */
export function pointChances(def: BedsideDef, mean: number): Record<CleaningPoint, number> {
  const base = def.cleaning.points;
  const avg = CLEANING_POINTS.reduce((a, p) => a + base[p], 0) / CLEANING_POINTS.length;
  const up = mean >= avg ? (mean - avg) / (1 - avg) : 0;
  const down = mean < avg ? mean / avg : 1;
  return Object.fromEntries(CLEANING_POINTS.map((p) => [p, base[p] * down + (1 - base[p]) * up])) as Record<
    CleaningPoint,
    number
  >;
}

/** Eficacia media de una limpieza que llega a la fracción `share` de los puntos (al resto, lo de cada día). */
const mixed = (e: { terminal: number; routine: number }, share: number): number =>
  share * e.terminal + (1 - share) * e.routine;

/** Limpieza terminal tras el alta: unos puntos se limpian a fondo y otros se quedan como en la limpieza diaria. */
export function terminalCleaning(
  state: SimState,
  scenario: ScenarioDef,
  bedId: BedId,
  streams: RngStreams,
  tick: number,
  events: SimEvent[],
): void {
  const chance = pointChances(scenario.bedside, terminalThoroughness(state, scenario, tick));
  // Un sorteo fijo por punto: con el equipo de limpieza más atento solo cambia lo que de verdad cambia.
  const rng = streams.deriveChance(`terminal:${tick}:${bedId}`);
  const missed = CLEANING_POINTS.filter((p) => rng.next() >= chance[p]);
  const share = 1 - missed.length / CLEANING_POINTS.length;
  for (const p of scenario.pathogens) {
    const surface = state.environment.surfaces[bedId]?.[p.id];
    if (surface) reduceContamination(surface, mixed(p.cleaningEfficacy, share));
  }
  state.bedside.terminal[bedId] = { tick, missed, checkedTick: null };
  const week = Math.floor(tick / TICKS_PER_WEEK);
  let w = state.bedside.weeks.at(-1);
  if (!w || w.week !== week) state.bedside.weeks.push((w = { week, cleaned: 0, of: 0 }));
  w.cleaned += CLEANING_POINTS.length - missed.length;
  w.of += CLEANING_POINTS.length;
  events.push({ type: 'cleaning', tick, bedId, kind: 'terminal' });
}

/** Una limpieza terminal hecha con el equipo de PCI delante llega a todo: no queda nada que comprobar. */
export function supervisedCleaning(state: SimState, bedId: BedId, tick: number): void {
  state.bedside.terminal[bedId] = { tick, missed: [], checkedTick: tick };
}

/** ¿Se puede mirar aún la última limpieza terminal de esta cama? (Las marcas duran un día.) */
export function checkable(state: SimState, scenario: ScenarioDef, bedId: BedId, tick: number): boolean {
  const last = state.bedside.terminal[bedId];
  return (
    !!last && last.checkedTick === null && tick - last.tick <= scenario.bedside.cleaning.checkWindowHours
  );
}

/** Acciones a pie de cama. Devuelve el motivo de rechazo o null. */
export function applyBedsideAction(
  state: SimState,
  scenario: ScenarioDef,
  action: Action,
  streams: RngStreams,
  tick: number,
  events: SimEvent[],
): string | null {
  const def = scenario.bedside;
  const b = state.bedside;
  switch (action.type) {
    case 'coachStaff':
      return startCoaching(state, scenario, action.staffId, tick);

    case 'checkCleaning': {
      if (!state.beds.some((x) => x.id === action.bedId)) return 'unknownBed';
      if (!checkable(state, scenario, action.bedId, tick)) return 'nothingToCheck';
      const why = pay(state, scenario, def.costs.checkCleaning, 'checkCleaning');
      if (why) return why;
      const last = b.terminal[action.bedId]!;
      last.checkedTick = tick;
      const of = CLEANING_POINTS.length;
      const share = 1 - last.missed.length / of;
      // Lo que brilla se repasa en el momento: la cama queda como si la limpieza hubiera llegado a todo.
      for (const p of scenario.pathogens) {
        const e = p.cleaningEfficacy;
        const left = 1 - mixed(e, share);
        if (left > 0)
          reduceContamination(
            state.environment.surfaces[action.bedId]![p.id]!,
            1 - Math.min(1, (1 - e.terminal) / left),
          );
      }
      const level = cleanersLevel(state, scenario, tick);
      b.cleaners = { level: level + (1 - level) * def.cleaning.gainPerCheck, tick };
      const check = { tick, bedId: action.bedId, missed: [...last.missed], of };
      b.checks.push(check);
      events.push({ type: 'cleaningChecked', ...check, missed: [...check.missed] });
      return null;
    }

    case 'swab': {
      const bed = state.beds.find((x) => x.id === action.bedId);
      if (!bed) return 'unknownBed';
      const sink = action.site === 'sink';
      const at = sink ? state.environment.sinks[bed.roomId] : state.environment.surfaces[bed.id];
      if (!at) return 'noSink';
      const same = (s: BedsideState['swabs'][number]) =>
        s.site === action.site && (sink ? s.roomId === bed.roomId : s.bedId === bed.id);
      if (b.swabs.some((s) => same(s) && s.resultTick > tick)) return 'alreadyOrdered';
      const why = pay(state, scenario, def.costs.swab, 'swab');
      if (why) return why;
      const rng = streams.deriveChance(`swab:${tick}:${bed.id}:${action.site}`);
      const { min, max } = def.swab.turnaround;
      const resultTick = tick + min + Math.round(rng.next() * (max - min));
      const found = scenario.pathogens.flatMap((p) => {
        const c = at[p.id];
        const u = rng.next();
        const chance = c?.strainId ? def.swab.sensitivity * Math.min(1, c.level / def.swab.fullAt) : 0;
        return u < chance ? [{ pathogen: p.id, strainId: c!.strainId! }] : [];
      });
      b.swabs.push({
        id: `A${String(b.nextSwabId++).padStart(3, '0')}`,
        bedId: bed.id,
        roomId: bed.roomId,
        site: action.site,
        takenTick: tick,
        resultTick,
        found,
      });
      return null;
    }

    default:
      return 'notBedside';
  }
}

/** Resultados de los hisopos: lo que crece queda como aislado del entorno y se puede tipar con los de los pacientes. */
export function deliverSwabs(state: SimState, tick: number, events: SimEvent[]): void {
  for (const s of state.bedside.swabs) {
    if (s.resultTick !== tick) continue;
    const { bedId, roomId, site } = s;
    for (const f of s.found) {
      const id = `${s.id}-${f.pathogen}`;
      state.lab.isolates[id] = {
        id,
        pathogen: f.pathogen,
        patientId: '',
        place: { bedId, roomId, site },
        takenTick: s.takenTick,
        strainId: f.strainId,
      };
    }
    events.push({
      type: 'swabResult',
      tick,
      bedId,
      roomId,
      site,
      pathogens: s.found.map((f) => f.pathogen),
    });
  }
}
