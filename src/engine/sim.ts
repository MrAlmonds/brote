// Bucle principal de la simulación.
//
// Contrato:
//   - step() avanza 1 tick (1 hora). Orden dentro del tick: acciones pendientes → altas → llegadas → contadores.
//   - dispatch(action) encola la acción; se aplica al principio del siguiente step() y queda en actionLog
//     con el tick en que se aplicó. replay(semilla, actionLog) reproduce la partida exacta.
//   - getView() devuelve SOLO lo observable por el jugador. getTruth() expone el estado real
//     (solo para el debrief, los tests y el balance).

import { admit, createPatient, freeBeds, release } from './agents/patients';
import { hashState } from './hash';
import { parseMap, type ParsedMap } from './map';
import { RngStreams } from './rng';
import { hourOf, TICKS_PER_DAY } from './time';
import type { Action, LoggedAction, ScenarioDef, SimEvent, SimState } from './types';
import { buildView, type SimView } from './view';

export interface Sim {
  readonly scenario: ScenarioDef;
  readonly map: ParsedMap;
  /** Estado completo. Solo lectura fuera del motor. */
  readonly state: Readonly<SimState>;
  step(): void;
  /** Avanza hasta `ticks` pasos (se detiene si la partida termina). */
  run(ticks: number): void;
  runToEnd(): void;
  dispatch(action: Action): void;
  getView(): SimView;
  getTruth(): Readonly<SimState>;
  hash(): string;
}

function initialState(scenario: ScenarioDef, map: ParsedMap, seed: number): SimState {
  return {
    scenarioId: scenario.id,
    seed: seed >>> 0,
    tick: 0,
    endTick: scenario.durationDays * TICKS_PER_DAY,
    status: 'running',
    rng: {},
    nextArrivalIndex: 0,
    admissionsOpen: true,
    beds: map.beds.map((b) => ({ id: b.id, roomId: b.roomId, x: b.x, y: b.y, open: true, patientId: null })),
    patients: {},
    departed: [],
    pendingActions: [],
    actionLog: [],
    events: [],
    stats: {
      initialCensus: 0,
      arrivals: 0,
      admitted: 0,
      diverted: 0,
      discharged: 0,
      died: 0,
      patientTicks: 0,
    },
  };
}

function applyAction(state: SimState, action: Action): void {
  switch (action.type) {
    case 'setAdmissionsOpen':
      state.admissionsOpen = action.open;
      break;
  }
}

export function createSim(scenario: ScenarioDef, seed: number): Sim {
  const map = parseMap(scenario.map);
  const state = initialState(scenario, map, seed);
  const streams = new RngStreams(state.seed, state.rng);
  const service = scenario.services[0];
  if (!service) throw new Error(`El escenario ${scenario.id} no define servicios`);

  // Censo inicial: camas elegidas al azar en su propio flujo.
  {
    const r = streams.stream('initialCensus');
    const n = Math.round(scenario.initialOccupancy * state.beds.length);
    const pool = state.beds.map((b) => b.id);
    for (let i = 0; i < n && pool.length > 0; i++) {
      const bedId = pool.splice(r.int(pool.length), 1)[0]!;
      const patient = createPatient(
        scenario,
        streams,
        { arrivalIndex: state.nextArrivalIndex++, service },
        bedId,
        0,
        true,
      );
      admit(state, patient);
      state.stats.initialCensus++;
    }
  }

  function step(): void {
    if (state.status !== 'running') return;
    const tick = state.tick;
    const events: SimEvent[] = [];

    // 1. Acciones del jugador.
    for (const action of state.pendingActions) {
      applyAction(state, action);
      state.actionLog.push({ tick, action });
      events.push({ type: 'action', tick, action });
    }
    state.pendingActions = [];

    // 2. Altas y fallecimientos (orden estable por id).
    for (const id of Object.keys(state.patients).sort()) {
      const p = state.patients[id]!;
      if (p.plannedLeaveTick <= tick) {
        release(state, p, tick);
        if (p.outcome === 'death') {
          state.stats.died++;
          events.push({ type: 'death', tick, patientId: p.id, bedId: p.bedId });
        } else {
          state.stats.discharged++;
          events.push({ type: 'discharge', tick, patientId: p.id, bedId: p.bedId });
        }
      }
    }

    // 3. Llegadas: Poisson por servicio en su propio flujo (independiente de las decisiones del jugador).
    const arrivalsRng = streams.stream('admissions');
    const bedRng = streams.stream('bedAssign');
    for (const svc of scenario.services) {
      const n = arrivalsRng.poisson(svc.admissionsPerDay / TICKS_PER_DAY);
      for (let i = 0; i < n; i++) {
        const arrivalIndex = state.nextArrivalIndex++;
        state.stats.arrivals++;
        if (!state.admissionsOpen) {
          state.stats.diverted++;
          events.push({ type: 'diverted', tick, arrivalIndex, reason: 'closed' });
          continue;
        }
        const free = freeBeds(state);
        if (free.length === 0) {
          state.stats.diverted++;
          events.push({ type: 'diverted', tick, arrivalIndex, reason: 'full' });
          continue;
        }
        const bedId = free[bedRng.int(free.length)]!;
        const patient = createPatient(scenario, streams, { arrivalIndex, service: svc }, bedId, tick);
        admit(state, patient);
        state.stats.admitted++;
        events.push({ type: 'admission', tick, patientId: patient.id, bedId });
      }
    }

    // 4. Contadores por día (a medianoche) y pacientes-tick.
    if (hourOf(tick) === 0 && tick > 0) {
      for (const p of Object.values(state.patients)) if (p.abx.active) p.abx.days++;
    }
    state.stats.patientTicks += Object.keys(state.patients).length;

    state.events = events;
    state.tick = tick + 1;
    if (state.tick >= state.endTick) state.status = 'ended';
  }

  const sim: Sim = {
    scenario,
    map,
    state,
    step,
    run(ticks) {
      for (let i = 0; i < ticks && state.status === 'running'; i++) step();
    },
    runToEnd() {
      while (state.status === 'running') step();
    },
    dispatch(action) {
      state.pendingActions.push(structuredClone(action));
    },
    getView: () => buildView(state, map),
    getTruth: () => state,
    hash: () => hashState(state),
  };
  return sim;
}

/** Reproduce una partida a partir de su semilla y su registro de acciones. */
export function replay(
  scenario: ScenarioDef,
  seed: number,
  log: readonly LoggedAction[],
  untilTick?: number,
): Sim {
  const sim = createSim(scenario, seed);
  const end = untilTick ?? sim.state.endTick;
  let i = 0;
  while (sim.state.status === 'running' && sim.state.tick < end) {
    while (i < log.length && log[i]!.tick === sim.state.tick) sim.dispatch(log[i++]!.action);
    sim.step();
  }
  return sim;
}
