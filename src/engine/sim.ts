// Bucle principal de la simulación.
//
// Contrato:
//   - step() avanza 1 tick (1 hora). Orden dentro del tick:
//       acciones pendientes → altas (y limpieza terminal) → llegadas → relevo de turno
//       → contactos y transmisión por manos → entorno y desagües → evolución clínica
//       → laboratorio (peticiones, tomas, resultados, tipado) → contadores, alertas y medidores
//       → eventos con diálogo. Al empezar cada semana se renuevan las horas de PCI.
//   - Una acción inválida (p. ej. tipar un aislado que no existe) se registra igualmente y genera
//     un evento actionRejected, para que el replay sea idéntico.
//   - dispatch(action) encola la acción; se aplica al principio del siguiente step() y queda en actionLog
//     con el tick en que se aplicó. replay(semilla, actionLog) reproduce la partida exacta.
//   - getView() devuelve SOLO lo observable por el jugador. getTruth() expone el estado real
//     (solo para el debrief, los tests y el balance).

import { adjustMeter } from './accounting';
import { applyBuildingAction, buildingHour, BUILDING_ACTIONS, createBuildingState } from './building';
import {
  applyFrontDoorAction,
  corridorExposure,
  createFrontDoorState,
  doorTest,
  emergencyHour,
  FRONTDOOR_ACTIONS,
  radiologyDay,
  recordDoorResults,
} from './frontdoor';
import { admit, createPatient, release } from './agents/patients';
import { createRoster, generateContacts, shiftAt, startShift, updateFatigue } from './agents/staff';
import {
  applyBedsideAction,
  createBedsideState,
  deliverSwabs,
  isBedsideAction,
  terminalCleaning,
} from './bedside';
import { coachingHour } from './coaching';
import {
  applyDeferred,
  checkTriggers,
  EXTRA_INDEX_BASE,
  expireDialogs,
  supplyNotices,
  broadAbxBoost,
  extraArrivalsThisHour,
  initDialogs,
  resolveDialogAction,
  transferBed,
} from './events';
import { hashState } from './hash';
import {
  applyLabAction,
  collectSamples,
  createLabState,
  deliverResults,
  deliverTyping,
  expireNegatives,
  orderScreening,
  registerKnown,
  scheduleOrders,
} from './lab';
import {
  admissionBeds,
  applyLeverAction,
  canAfford,
  charge,
  chargeScreeningSamples,
  notificationHour,
  isLeverAction,
  isWeekStart,
  processDecolonizations,
  updateModifiers,
  weeklyRenewal,
} from './levers';
import { parseMap, type ParsedMap } from './map';
import {
  checkGameOver,
  dailyMeters,
  hourlyMeters,
  initialMeters,
  isEndOfWeek,
  recordDay,
  weeklyTrust,
} from './meters';
import { lateHour, scheduleLate } from './postdischarge';
import { applyLinesAction, clinicalCultureHour, createLinesState, isLinesAction, linesHour } from './lines';
import { deteriorationHour } from './deterioration';
import { dailyClinicalUpdate, progressionHour } from './progression';
import {
  createSterilizationState,
  sterilizationHour,
  applySterilizationAction,
  STERILIZATION_ACTIONS,
} from './sterilization';
import { createOperatingRooms, surgeryHour } from './surgery';
import { RngStreams, type RngState } from './rng';
import { applySurveillanceAction, createSurveillanceState, evaluateAlerts } from './surveillance';
import { hourOf, TICKS_PER_DAY, weekOf } from './time';
import { environmentHour, processContacts } from './transmission';
import type {
  Action,
  InboundPatient,
  LoggedAction,
  Meters,
  Patient,
  ScenarioDef,
  ServiceDef,
  SimEvent,
  SimState,
} from './types';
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
  /** Paciente que llega de otra planta o reingresa desde casa: entra en cuanto haya cama libre. */
  receive(inbound: InboundPatient): void;
}

/** Crea una partida: una planta suelta (createSim) o la planta de una misión dentro del hospital. */
export type SimFactory = (scenario: ScenarioDef, seed: number, options?: SimOptions) => Sim;

export interface SimOptions {
  /** El contrafactual sigue hasta el final aunque los medidores lleguen a 0. */
  ignoreGameOver?: boolean;
  /** Repite la partida con los mismos pacientes y otro azar dentro de la unidad (para el informe final). */
  chance?: number;
  /**
   * Planta de fondo de un hospital multiplanta: no lleva medidores propios (los del hospital se mueven
   * en la planta de la misión), no abre diálogos ni termina la partida por su cuenta.
   */
  background?: boolean;
  /** Presupuesto, horas y medidores compartidos por todo el hospital (mismo objeto en todas las plantas). */
  shared?: { meters: Meters; ledger: SimState['ledger'] };
  /** Antes de cada alta: si devuelve el nombre de otra planta, el paciente se traslada allí en vez de irse. */
  onDischarge?: (patient: Patient, tick: number) => string | null;
}

function initialState(scenario: ScenarioDef, map: ParsedMap, seed: number): SimState {
  const pathogenIds = scenario.pathogens.map((p) => p.id);
  const clean = () => Object.fromEntries(pathogenIds.map((id) => [id, { level: 0, strainId: null }]));
  const rng: Record<string, RngState> = {};
  // Hospitales de referencia: se generan una vez, en su propio flujo (iguales en la partida y su contrafactual).
  const refRng = new RngStreams(seed >>> 0, rng).stream('referenceHospitals');
  const kindOf = new Map(map.rooms.map((r) => [r.id, r.kind]));
  const airOf = new Map(map.rooms.map((r) => [r.id, r.air]));
  const bedsIn = new Map(map.rooms.map((r) => [r.id, r.bedIds.length]));
  const off = { active: false, since: null };
  return {
    scenarioId: scenario.id,
    seed: seed >>> 0,
    tick: 0,
    endTick: scenario.durationDays * TICKS_PER_DAY,
    status: 'running',
    background: false,
    rng,
    nextArrivalIndex: 0,
    admissionsOpen: true,
    beds: map.beds.map((b) => ({
      id: b.id,
      roomId: b.roomId,
      roomKind: kindOf.get(b.roomId) ?? 'single',
      ...(airOf.get(b.roomId) ? { roomAir: airOf.get(b.roomId)! } : {}),
      cohortArea: kindOf.get(b.roomId) === 'bay' && (bedsIn.get(b.roomId) ?? 0) >= 3,
      x: b.x,
      y: b.y,
      open: true,
      patientId: null,
      hold: null,
    })),
    operatingRooms: createOperatingRooms(scenario, map, pathogenIds),
    orTurnover: 'standard',
    sterilization: scenario.sterilization ? createSterilizationState(scenario.sterilization) : null,
    building: scenario.air && scenario.water ? createBuildingState(scenario.air, scenario.water) : null,
    frontdoor: scenario.emergency ? createFrontDoorState() : null,
    minigameWeek: null,
    patients: {},
    departed: [],
    lateCases: [],
    staff: createRoster(scenario, new RngStreams(seed >>> 0, {})),
    activeShift: -1,
    environment: {
      surfaces: Object.fromEntries(map.beds.map((b) => [b.id, clean()])),
      sinks: Object.fromEntries(map.rooms.filter((r) => r.sinks.length > 0).map((r) => [r.id, clean()])),
    },
    modifiers: {
      hygieneBoost: 0,
      roleHygiene: { nurse: 0, aux: 0, doctor: 0 },
      ppeBoost: 0,
      cleaning: 'routine',
      fatigue: 100 - scenario.meters.initial.morale,
      rubAvailable: true,
      bundleRisk: { cvc: 1, urinary: 1, mv: 1, ssi: 1 },
      bundleRemoval: { cvc: 1, urinary: 1, mv: 1 },
      stewardship: false,
    },
    lab: createLabState(),
    surveillance: createSurveillanceState(scenario, refRng),
    meters: initialMeters(scenario, map.beds.length),
    levers: {
      campaigns: [],
      audit: { active: false, since: null, stopped: null },
      reinforcedCleaning: false,
      soapWater: false,
      followUp: false,
      cohort: false,
      stewardship: { ...off },
      bundles: { cvc: { ...off }, urinary: { ...off }, mv: { ...off }, ssi: { ...off } },
      investigationTick: null,
      communications: { management: null, publicHealth: null },
      notification: { openedTick: null, dueTick: null, notifiedTick: null, overdue: false },
      decolonizations: [],
      decolonizationCount: {},
      everClosed: false,
      memory: { closures: 0, unjustifiedClosures: 0 },
    },
    dialogs: {
      open: [],
      resolved: [],
      count: {},
      scriptedDay: {},
      effects: [],
      pendingTransfers: [],
      refusedReturnDay: null,
      extraArrivalCount: 0,
      nextId: 1,
      deferredReputation: [],
    },
    ledger: { spent: 0, hoursUsed: 0, byItem: {} },
    history: [],
    truthHistory: [],
    outcome: null,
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
      acquisitions: {
        import: 0,
        hands: 0,
        environment: 0,
        sink: 0,
        crowding: 0,
        equipment: 0,
        scripted: 0,
        air: 0,
        water: 0,
      },
      transmittedStrains: {},
      outbreakStartTick: null,
      infections: 0,
      contacts: 0,
      hygieneOpportunities: 0,
      hygieneActions: 0,
      samples: { clinical: 0, screening: 0 },
      lostBedTicks: 0,
      closedTicks: 0,
      decolonized: 0,
      lateInfections: 0,
      surgeries: 0,
      suspendedSurgeries: 0,
      unsterileSets: 0,
      minigames: 0,
      escalations: 0,
      rescued: 0,
      transfersOut: 0,
      transfersIn: 0,
      readmissions: 0,
      phlebitis: 0,
      bacteremias: 0,
      endocarditis: 0,
      metastatic: 0,
    },
    inbound: [],
    absentStaff: {},
    hygieneWeeks: [],
    ...(scenario.lines ? { lines: createLinesState() } : {}),
    bedside: createBedsideState(),
    trace: { stays: [], transmissions: [] },
  };
}

/** Aplica una acción. Devuelve el motivo de rechazo o null si se aplicó. */
function applyAction(
  state: SimState,
  scenario: ScenarioDef,
  action: Action,
  streams: RngStreams,
  tick: number,
  events: SimEvent[],
): string | null {
  const costs = scenario.economy.costs;
  switch (action.type) {
    case 'setAlertRule':
      return applySurveillanceAction(state, action);
    case 'minigameReward': {
      // Media hora del equipo o un poco de moral: diseño de juego, lo justo para que apetezca jugar.
      // Un premio por semana de juego, el minijuego que sea: no se puede repetir para hacer caja.
      const week = weekOf(tick);
      if (state.minigameWeek === week) return 'alreadyDone';
      state.minigameWeek = week;
      state.stats.minigames++;
      if (action.game === 'trace') state.meters.pciHours += 1;
      else adjustMeter(state, 'morale', action.game === 'clean' ? 2 : 1, 'minigame', tick, events);
      return null;
    }
    case 'resolveEvent':
      return resolveDialogAction({ state, scenario, tick, events, streams }, action.dialogId, action.option);
    case 'pointPrevalenceScreening': {
      const why = canAfford(state, costs.pointPrevalence);
      if (why) return why;
      charge(state, scenario, costs.pointPrevalence, 'pointPrevalence');
      return applyLabAction(state, scenario, action, streams.stream('labActions'), tick);
    }
    case 'requestTyping': {
      const n = action.isolateIds.length;
      const cost = { euros: costs.typingPerIsolate.euros * n, hours: costs.typingPerIsolate.hours * n };
      const why = canAfford(state, cost);
      if (why) return why;
      const rejected = applyLabAction(state, scenario, action, streams.stream('labActions'), tick);
      if (!rejected) charge(state, scenario, cost, 'typing');
      return rejected;
    }
    default:
      if (isLinesAction(action)) return applyLinesAction(state, scenario, action, streams, tick, events);
      if (isBedsideAction(action)) return applyBedsideAction(state, scenario, action, streams, tick, events);
      if (BUILDING_ACTIONS.has(action.type))
        return applyBuildingAction(state, scenario, action, tick, events);
      if (FRONTDOOR_ACTIONS.has(action.type)) return applyFrontDoorAction(state, action);
      if (STERILIZATION_ACTIONS.has(action.type))
        return applySterilizationAction(state, scenario, action, tick, events);
      if (isLeverAction(action)) return applyLeverAction(state, scenario, action, streams, tick, events);
      return applyLabAction(state, scenario, action, streams.stream('labActions'), tick);
  }
}

function countImports(state: SimState, patient: Patient): void {
  for (const ps of Object.values(patient.carriage))
    if (ps.acquiredBy === 'import') state.stats.acquisitions.import++;
}

export function createSim(scenario: ScenarioDef, seed: number, options: SimOptions = {}): Sim {
  const map = parseMap(scenario.map);
  const state = initialState(scenario, map, seed);
  if (options.shared) {
    state.meters = options.shared.meters;
    state.ledger = options.shared.ledger;
  }
  const bg = options.background === true;
  state.background = bg;
  const streams = new RngStreams(state.seed, state.rng, options.chance);
  const firstService = scenario.services[0];
  if (!firstService) throw new Error(`El escenario ${scenario.id} no define servicios`);
  const service: ServiceDef = firstService;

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
  if (!bg) initDialogs(state, scenario, streams);

  /** Llegadas desde otra planta o desde casa: primero las más antiguas, si hay cama abierta y libre. */
  function admitInbound(tick: number, events: SimEvent[]): void {
    state.inbound = state.inbound.filter((ib) => {
      if (tick > ib.untilTick) return false;
      const free = admissionBeds(state);
      if (free.length === 0) return true;
      const p = ib.patient;
      p.bedId = free[0]!;
      p.admittedTick = tick;
      admit(state, p);
      registerKnown(state, scenario, p.id, tick);
      const known = state.lab.known[p.id]!;
      if (ib.alert.length > 0) {
        known.alert = [...ib.alert];
        for (const id of ib.alert) if (id in known.status) known.status[id] = 'colonized';
      }
      state.stats.transfersIn++;
      if (ib.kind === 'readmission') state.stats.readmissions++;
      events.push({
        type: 'transferIn',
        tick,
        patientId: p.id,
        bedId: p.bedId,
        from: ib.from,
        kind: ib.kind,
      });
      if (state.lab.screening.onAdmission) orderScreening(state, scenario, p, 'admission', tick);
      return false;
    });
  }

  /** Ingreso por la puerta normal o por un evento (con cama ya elegida). */
  function admitNew(patient: Patient, tick: number, events: SimEvent[]): void {
    admit(state, patient);
    countImports(state, patient);
    registerKnown(state, scenario, patient.id, patient.admittedTick);
    state.stats.admitted++;
    events.push({ type: 'admission', tick, patientId: patient.id, bedId: patient.bedId });
    if (state.lab.screening.onAdmission) orderScreening(state, scenario, patient, 'admission', tick);
    // La prueba rápida de la puerta: no evita nada, adelanta lo que se sabe.
    doorTest(state, scenario, patient, tick);
  }

  function arrival(
    arrivalIndex: number,
    svc: ServiceDef,
    tick: number,
    bedRng: { int(n: number): number },
    events: SimEvent[],
  ): void {
    state.stats.arrivals++;
    if (!state.admissionsOpen) {
      state.stats.diverted++;
      events.push({ type: 'diverted', tick, arrivalIndex, reason: 'closed' });
      return;
    }
    const free = admissionBeds(state);
    if (free.length === 0) {
      state.stats.diverted++;
      events.push({ type: 'diverted', tick, arrivalIndex, reason: 'full' });
      return;
    }
    const bedId = free[bedRng.int(free.length)]!;
    const arrived = createPatient(
      scenario,
      streams,
      { arrivalIndex, service: svc },
      bedId,
      tick,
      false,
      broadAbxBoost(state, tick),
    );
    // Lo que se trae del pasillo de urgencias, antes de que nadie lo vea.
    corridorExposure(state, scenario, arrived, streams.stream('emergency'), tick, events);
    admitNew(arrived, tick, events);
  }

  /** Traslados aceptados: entran colonizados (verdad) en cuanto hay cama. */
  function admitTransfers(tick: number, events: SimEvent[]): void {
    const d = state.dialogs;
    d.pendingTransfers = d.pendingTransfers.filter((t) => {
      if (tick < t.notBeforeTick) return true;
      const bedId = transferBed(state);
      if (!bedId) return true;
      const patient = createPatient(
        scenario,
        streams,
        { arrivalIndex: t.arrivalIndex, service },
        bedId,
        tick,
      );
      patient.transferIn = !t.unannounced;
      const tp = scenario.transferPatient;
      patient.severity = tp.severity;
      patient.devices = { ...tp.devices };
      if (tp.broadAbx) patient.abx = { active: true, broad: true, days: 0 };
      patient.plannedLeaveTick = Math.max(patient.plannedLeaveTick, tick + tp.minStayDays * TICKS_PER_DAY);
      const p0 = scenario.pathogens[0]!;
      const strainId = `${p0.id}-transfer-${t.arrivalIndex - 900_000}`;
      patient.carriage[p0.id] = {
        status: 'C',
        strainId,
        sinceTick: tick,
        acquiredBy: 'scripted',
        colonizedTick: tick,
        infectedTick: null,
        site: null,
      };
      state.stats.arrivals++;
      state.stats.acquisitions.scripted++;
      state.stats.transmittedStrains[strainId] = (state.stats.transmittedStrains[strainId] ?? 0) + 1;
      state.stats.outbreakStartTick ??= tick;
      events.push({
        type: 'acquisition',
        tick,
        patientId: patient.id,
        pathogen: p0.id,
        route: 'scripted',
        strainId,
      });
      if (t.precautions) {
        const single = state.beds.find((b) => b.id === bedId)?.roomKind === 'single';
        patient.precautions = { contact: true, isolation: single };
      }
      admitNew(patient, tick, events);
      if (t.precautions) orderScreening(state, scenario, patient, 'admission', tick);
      return false;
    });
  }

  function step(): void {
    if (state.status !== 'running') return;
    const tick = state.tick;
    const hour = hourOf(tick);
    const events: SimEvent[] = [];
    const ctx = { state, scenario, tick, events, streams };

    // 0. Nueva semana: horas de PCI y reserva de las palancas continuas (una sola vez por hospital).
    if (!bg && isWeekStart(tick)) weeklyRenewal(state, scenario, tick, events);

    // 1. Acciones del jugador y diálogos caducados.
    for (const action of state.pendingActions) {
      const rejected = applyAction(state, scenario, action, streams, tick, events);
      state.actionLog.push(rejected ? { tick, action, rejected } : { tick, action });
      events.push(
        rejected
          ? { type: 'actionRejected', tick, action, reason: rejected }
          : { type: 'action', tick, action },
      );
    }
    state.pendingActions = [];
    expireDialogs(ctx);
    supplyNotices(ctx);
    updateModifiers(state, scenario, tick);

    // 2. Altas y fallecimientos (orden estable por id), con limpieza terminal de la cama. Un fallecido se
    //    queda en la cama unas horas hasta que el personal se lo lleva; entonces se limpia la cama.
    for (const bed of state.beds) {
      if (!bed.hold || bed.hold.untilTick > tick) continue;
      bed.hold = null;
      events.push({ type: 'bodyRemoved', tick, bedId: bed.id });
      terminalCleaning(state, scenario, bed.id, streams, tick, events);
    }
    for (const id of Object.keys(state.patients).sort()) {
      const p = state.patients[id]!;
      if (p.plannedLeaveTick > tick) continue;
      // No se da el alta en mitad de una operación ni antes de operar (hasta una semana de espera).
      if (p.surgery?.status === 'inOr') continue;
      // Una bacteriemia sin resolver retiene al paciente: no se va a casa con la sangre sin limpiar.
      if (p.outcome !== 'death' && p.lines?.bacteremia && p.lines.bacteremia.resolved === null) continue;
      if (
        p.outcome !== 'death' &&
        p.surgery?.status === 'pending' &&
        tick - p.admittedTick < 7 * TICKS_PER_DAY
      )
        continue;
      const to = p.outcome !== 'death' && options.onDischarge ? options.onDischarge(p, tick) : null;
      if (to) {
        release(state, p, tick);
        state.stats.transfersOut++;
        events.push({ type: 'transferOut', tick, patientId: p.id, bedId: p.bedId, to });
        terminalCleaning(state, scenario, p.bedId, streams, tick, events);
        continue;
      }
      if (p.outcome !== 'death') scheduleLate(state, scenario, streams, p, tick);
      release(state, p, tick, scenario.deterioration.bodyRemovalHours);
      if (p.outcome === 'death') {
        state.stats.died++;
        if (p.attributableDeath) state.stats.attributableDeaths++;
        events.push({
          type: 'death',
          tick,
          patientId: p.id,
          bedId: p.bedId,
          cause: p.deathCause ?? { kind: 'multiOrgan' },
        });
        if (scenario.deterioration.bodyRemovalHours <= 0)
          terminalCleaning(state, scenario, p.bedId, streams, tick, events);
      } else {
        state.stats.discharged++;
        events.push({ type: 'discharge', tick, patientId: p.id, bedId: p.bedId });
        terminalCleaning(state, scenario, p.bedId, streams, tick, events);
      }
    }

    // 3. Llegadas: Poisson por servicio en su propio flujo (independiente de las decisiones del jugador);
    //    después, las llegadas extra de los eventos y los traslados aceptados.
    const arrivalsRng = streams.stream('admissions');
    const bedRng = streams.stream('bedAssign');
    for (const svc of scenario.services) {
      const n = arrivalsRng.poisson(svc.admissionsPerDay / TICKS_PER_DAY);
      for (let i = 0; i < n; i++) arrival(state.nextArrivalIndex++, svc, tick, bedRng, events);
    }
    const extra = extraArrivalsThisHour(state, tick, streams);
    for (let i = 0; i < extra; i++)
      arrival(
        EXTRA_INDEX_BASE + state.dialogs.extraArrivalCount++,
        service,
        tick,
        streams.stream('extraBeds'),
        events,
      );
    admitTransfers(tick, events);
    admitInbound(tick, events);

    // 4. Relevo de turno.
    const shift = shiftAt(scenario.staffing, hour);
    if (shift !== state.activeShift) {
      startShift(state, shift);
      events.push({ type: 'shiftChange', tick, shift });
    }

    // 4b. Central de esterilización (antes que el quirófano: el programa depende de su material).
    sterilizationHour(state, scenario, streams, tick, events);

    // 4c. Quirófanos y signos de deterioro.
    surgeryHour(state, scenario, streams, tick, hour, events);
    if (state.orTurnover === 'thorough')
      for (const e of events)
        if (e.type === 'surgeryEnd')
          charge(state, scenario, scenario.economy.costs.orThoroughTurnoverPerCase, 'orTurnover');
    deteriorationHour(state, scenario, streams, tick, events);

    // 5. Contactos de la hora y transmisión por manos.
    const contacts = generateContacts(state, scenario, hour, streams, tick);
    processContacts(state, scenario, contacts, streams, tick, events);
    coachingHour(state, scenario, tick, events);
    updateFatigue(state, scenario);

    // 6. Entorno: excreción, persistencia, desagües, limpieza diaria, y el aire y el agua del edificio.
    environmentHour(state, scenario, streams, tick, hour, events);
    buildingHour(state, scenario, map, streams, tick, events);
    emergencyHour(state, scenario, streams, tick, events);
    // La lista de radiología se hace de una vez, a media mañana.
    if (hour === 10) radiologyDay(state, scenario, streams, tick, events);

    // 7. Evolución clínica y descolonizaciones.
    progressionHour(state, scenario, streams, tick, events);
    linesHour(state, scenario, streams, tick, events);
    clinicalCultureHour(state, scenario, streams, tick);
    processDecolonizations(state, scenario, streams, tick);
    if (hour === 0 && tick > 0) dailyClinicalUpdate(state, scenario, streams, tick);

    // 8. Laboratorio: peticiones, tomas (el cribado se paga al tomar la muestra), resultados y tipado.
    const labRng = streams.stream('lab');
    scheduleOrders(state, scenario, labRng, tick, hour, events);
    collectSamples(state, scenario, labRng, tick, events);
    // Las muestras del corte de prevalencia las paga la red regional.
    const toPay = state.lab.samples.filter(
      (s) => s.takenTick === tick && s.kind === 'screening' && s.reason !== 'survey',
    );
    chargeScreeningSamples(state, scenario, toPay.filter((x) => x.method !== 'pcr').length, 'culture');
    chargeScreeningSamples(state, scenario, toPay.filter((x) => x.method === 'pcr').length, 'pcr');
    lateHour(state, scenario, streams, tick);
    deliverResults(state, scenario, tick, events);
    recordDoorResults(state, events);
    deliverSwabs(state, tick, events);
    deliverTyping(state, tick, events);
    expireNegatives(state, scenario, tick);

    // 9. Contadores, vigilancia y medidores.
    const census = Object.keys(state.patients).length;
    state.stats.patientTicks += census;
    const week = weekOf(tick);
    const weekly = state.surveillance.weeklyPatientTicks;
    while (weekly.length <= week) weekly.push(0);
    weekly[week]! += census;
    if (!bg) hourlyMeters(state);
    if (!bg && hour === 0 && tick > 0) dailyMeters(state, scenario, tick, events);
    if (isEndOfWeek(tick)) {
      evaluateAlerts(state, scenario, week, tick, events);
      if (!bg) weeklyTrust(state, scenario, week, tick, events);
    }
    applyDeferred(ctx);
    if (!bg) notificationHour(state, scenario, tick, events);

    // 10. Eventos con diálogo (9:00) y filtraciones a la prensa (12:00).
    if (!bg) checkTriggers(ctx, streams);

    if (hour === 23) recordDay(state, tick);
    state.events = events;
    state.tick = tick + 1;
    if (!bg && !options.ignoreGameOver && checkGameOver(state, tick, events)) state.status = 'ended';
    else if (state.tick >= state.endTick) {
      state.status = 'ended';
      state.outcome = { reason: 'completed', cause: null, tick: state.tick };
    }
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
    receive(inbound) {
      state.inbound.push(inbound);
    },
  };
  return sim;
}

/** Reproduce una partida a partir de su semilla y su registro de acciones. */
export function replay(
  scenario: ScenarioDef,
  seed: number,
  log: readonly LoggedAction[],
  untilTick?: number,
  options: SimOptions = {},
): Sim {
  const sim = createSim(scenario, seed, options);
  const end = untilTick ?? sim.state.endTick;
  let i = 0;
  while (sim.state.status === 'running' && sim.state.tick < end) {
    while (i < log.length && log[i]!.tick === sim.state.tick) sim.dispatch(log[i++]!.action);
    sim.step();
  }
  return sim;
}
