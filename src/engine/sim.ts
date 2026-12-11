// Bucle principal de la simulación.
//
// Contrato:
//   - step() avanza 1 tick (1 hora). Orden dentro del tick:
//       acciones pendientes → altas (y limpieza terminal) → llegadas → relevo de turno
//       → contactos y transmisión por manos → entorno y desagües → evolución clínica
//       → laboratorio (peticiones, tomas, resultados, tipado) → contadores y alertas semanales.
//   - Una acción inválida (p. ej. tipar un aislado que no existe) se registra igualmente y genera
//     un evento actionRejected, para que el replay sea idéntico.
//   - dispatch(action) encola la acción; se aplica al principio del siguiente step() y queda en actionLog
//     con el tick en que se aplicó. replay(semilla, actionLog) reproduce la partida exacta.
//   - getView() devuelve SOLO lo observable por el jugador. getTruth() expone el estado real
//     (solo para el debrief, los tests y el balance).

import { admit, createPatient, freeBeds, release } from './agents/patients';
import { createRoster, generateContacts, shiftAt, startShift } from './agents/staff';
import { hashState } from './hash';
import {
  applyLabAction,
  collectSamples,
  createLabState,
  deliverResults,
  deliverTyping,
  orderScreening,
  registerKnown,
  scheduleOrders,
} from './lab';
import { parseMap, type ParsedMap } from './map';
import { dailyClinicalUpdate, progressionHour } from './progression';
import { RngStreams, type RngState } from './rng';
import { applySurveillanceAction, createSurveillanceState, evaluateAlerts } from './surveillance';
import { hourOf, TICKS_PER_DAY, TICKS_PER_WEEK, weekOf } from './time';
import { environmentHour, processContacts, terminalCleaning } from './transmission';
import type { Action, LoggedAction, Patient, ScenarioDef, SimEvent, SimState } from './types';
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

/** Fatiga inicial del personal hasta que los medidores la gestionen (H5). */
const INITIAL_FATIGUE = 30; // REF_TODO: valor orientativo, verificar

function initialState(scenario: ScenarioDef, map: ParsedMap, seed: number): SimState {
  const pathogenIds = scenario.pathogens.map((p) => p.id);
  const clean = () => Object.fromEntries(pathogenIds.map((id) => [id, { level: 0, strainId: null }]));
  const rng: Record<string, RngState> = {};
  // Hospitales de referencia: se generan una vez, en su propio flujo (iguales en la partida y su contrafactual).
  const refRng = new RngStreams(seed >>> 0, rng).stream('referenceHospitals');
  return {
    scenarioId: scenario.id,
    seed: seed >>> 0,
    tick: 0,
    endTick: scenario.durationDays * TICKS_PER_DAY,
    status: 'running',
    rng,
    nextArrivalIndex: 0,
    admissionsOpen: true,
    beds: map.beds.map((b) => ({ id: b.id, roomId: b.roomId, x: b.x, y: b.y, open: true, patientId: null })),
    patients: {},
    departed: [],
    staff: createRoster(scenario),
    activeShift: -1,
    environment: {
      surfaces: Object.fromEntries(map.beds.map((b) => [b.id, clean()])),
      sinks: Object.fromEntries(map.rooms.filter((r) => r.sinks.length > 0).map((r) => [r.id, clean()])),
    },
    modifiers: { hygieneBoost: 0, ppeBoost: 0, cleaning: 'routine', fatigue: INITIAL_FATIGUE },
    lab: createLabState(),
    surveillance: createSurveillanceState(scenario, refRng),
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
      attributableDeaths: 0,
      patientTicks: 0,
      acquisitions: { import: 0, hands: 0, environment: 0, sink: 0, scripted: 0 },
      infections: 0,
      contacts: 0,
      hygieneOpportunities: 0,
      hygieneActions: 0,
      samples: { clinical: 0, screening: 0 },
    },
  };
}

/** Aplica una acción. Devuelve el motivo de rechazo o null si se aplicó. */
function applyAction(
  state: SimState,
  scenario: ScenarioDef,
  action: Action,
  streams: RngStreams,
  tick: number,
): string | null {
  switch (action.type) {
    case 'setAdmissionsOpen':
      state.admissionsOpen = action.open;
      return null;
    case 'setAlertRule':
      return applySurveillanceAction(state, action);
    default:
      return applyLabAction(state, scenario, action, streams.stream('labActions'), tick);
  }
}

function countImports(state: SimState, patient: Patient): void {
  for (const ps of Object.values(patient.carriage))
    if (ps.acquiredBy === 'import') state.stats.acquisitions.import++;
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
      countImports(state, patient);
      registerKnown(state, scenario, patient.id, patient.admittedTick);
      state.stats.initialCensus++;
    }
  }
  startShift(state, shiftAt(scenario.staffing, hourOf(0)));

  function step(): void {
    if (state.status !== 'running') return;
    const tick = state.tick;
    const hour = hourOf(tick);
    const events: SimEvent[] = [];

    // 1. Acciones del jugador.
    for (const action of state.pendingActions) {
      const rejected = applyAction(state, scenario, action, streams, tick);
      state.actionLog.push({ tick, action });
      events.push(
        rejected
          ? { type: 'actionRejected', tick, action, reason: rejected }
          : { type: 'action', tick, action },
      );
    }
    state.pendingActions = [];

    // 2. Altas y fallecimientos (orden estable por id), con limpieza terminal de la cama.
    const cleaningRng = streams.stream('cleaning');
    for (const id of Object.keys(state.patients).sort()) {
      const p = state.patients[id]!;
      if (p.plannedLeaveTick > tick) continue;
      release(state, p, tick);
      if (p.outcome === 'death') {
        state.stats.died++;
        if (p.attributableDeath) state.stats.attributableDeaths++;
        events.push({ type: 'death', tick, patientId: p.id, bedId: p.bedId });
      } else {
        state.stats.discharged++;
        events.push({ type: 'discharge', tick, patientId: p.id, bedId: p.bedId });
      }
      terminalCleaning(state, scenario, p.bedId, cleaningRng, tick, events);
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
        countImports(state, patient);
        registerKnown(state, scenario, patient.id, patient.admittedTick);
        state.stats.admitted++;
        events.push({ type: 'admission', tick, patientId: patient.id, bedId });
        if (state.lab.screening.onAdmission) orderScreening(state, scenario, patient, 'admission', tick);
      }
    }

    // 4. Relevo de turno.
    const shift = shiftAt(scenario.staffing, hour);
    if (shift !== state.activeShift) {
      startShift(state, shift);
      events.push({ type: 'shiftChange', tick, shift });
    }

    // 5. Contactos de la hora y transmisión por manos.
    const contacts = generateContacts(state, scenario, hour, streams.stream('contacts'));
    processContacts(state, scenario, contacts, streams.stream('transmission'), tick, events);

    // 6. Entorno: excreción, persistencia, desagües, limpieza diaria.
    environmentHour(state, scenario, streams.stream('environment'), tick, hour, events);

    // 7. Evolución clínica.
    progressionHour(state, scenario, streams, tick, events);
    if (hour === 0 && tick > 0) dailyClinicalUpdate(state, scenario, streams, tick);

    // 8. Laboratorio: peticiones, tomas, resultados y tipado.
    const labRng = streams.stream('lab');
    scheduleOrders(state, scenario, labRng, tick, hour, events);
    collectSamples(state, scenario, labRng, tick, events);
    deliverResults(state, scenario, tick, events);
    deliverTyping(state, tick, events);

    // 9. Contadores y vigilancia (alertas al cerrar cada semana).
    const census = Object.keys(state.patients).length;
    state.stats.patientTicks += census;
    const week = weekOf(tick);
    const weekly = state.surveillance.weeklyPatientTicks;
    while (weekly.length <= week) weekly.push(0);
    weekly[week]! += census;
    if ((tick + 1) % TICKS_PER_WEEK === 0) evaluateAlerts(state, scenario, week, tick, events);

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
    getView: () => buildView(state, scenario, map),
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
