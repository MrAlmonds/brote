// La puerta y el sótano: urgencias y radiología. Dos sitios por los que pasa el paciente antes y durante el
// ingreso y que la planta solo nota de rebote.
//
// Urgencias: llegan personas, hay un número de boxes y una parte acaba ingresando. Cuando la planta está
// llena, los que ya tienen el ingreso decidido esperan en el pasillo. Con la urgencia saturada, la confianza
// baja y quien ha pasado la noche en el pasillo llega a la planta con más probabilidad de traer algo puesto.
// La prueba rápida en la puerta no evita nada por sí sola: adelanta lo que se sabe (y eso permite aislar el
// primer día en vez del cuarto).
//
// Radiología: un TC al que bajan los pacientes de la planta. La mesa se contamina con quien pasa por ella y
// se la pasa al siguiente. Hay dos maneras de cortarlo: limpiar entre estudios (cuesta tiempo en cada uno) o
// dejar al final de la lista a los portadores... pero solo se puede dejar al final a los que se CONOCEN, así
// que esta decisión vale lo que valga la vigilancia.
//
// Los valores epidemiológicos llevan su fuente o REF_TODO en el escenario, no aquí.

import { adjustMeter, canAfford, charge } from './accounting';
import { colonize } from './transmission';
import { TICKS_PER_DAY } from './time';
import type { Rng, RngStreams } from './rng';
import type { Action, EmergencyDef, FrontDoorState, Patient, ScenarioDef, SimEvent, SimState } from './types';

export const FRONTDOOR_ACTIONS = new Set<Action['type']>([
  'setDoorScreening',
  'setImagingOrder',
  'setImagingCleaning',
]);

export function createFrontDoorState(): FrontDoorState {
  return {
    waiting: 0,
    boarding: 0,
    crowdedHours: 0,
    peakWaiting: 0,
    doorScreening: false,
    doorTests: 0,
    doorPositives: 0,
    corridorCases: 0,
    imaging: { order: 'asRequested', clean: false, studies: 0, onDirty: 0, dirty: false, cases: 0 },
  };
}

/** Urgencias está saturada ahora mismo. */
export const crowded = (er: EmergencyDef, st: FrontDoorState): boolean => st.waiting >= er.crowdedAt;

/**
 * Una hora de urgencias: entran los que llegan, salen los que caben por los boxes y los que ya tienen
 * ingreso esperan a que haya cama arriba.
 */
export function emergencyHour(
  state: SimState,
  scenario: ScenarioDef,
  streams: RngStreams,
  tick: number,
  events: SimEvent[],
): void {
  const er = scenario.emergency;
  const st = state.frontdoor;
  if (!er || !st) return;
  const rng = streams.stream('emergency');

  // Llegadas: más de día que de noche, como en cualquier urgencia.
  const hour = tick % TICKS_PER_DAY;
  const shape = hour >= 9 && hour < 22 ? 1.45 : 0.4;
  const rate = (er.arrivalsPerDay / 24) * shape;
  let arrivals = Math.floor(rate);
  if (rng.next() < rate - arrivals) arrivals++;
  st.waiting += arrivals;

  // Atención: los boxes dan para tantas personas por hora, y las que ingresan pasan a esperar cama.
  const capacity = er.boxes / er.hoursPerPatient;
  let served = Math.min(st.waiting - st.boarding, Math.floor(capacity));
  if (rng.next() < capacity - Math.floor(capacity) && st.waiting - st.boarding > served) served++;
  for (let i = 0; i < served; i++) {
    st.waiting--;
    if (rng.bernoulli(er.admitProb)) {
      st.waiting++;
      st.boarding++;
    }
  }

  // Camas libres arriba: sube uno cada hora como mucho, que es lo que tarda en prepararse la cama.
  const free = state.beds.filter((b) => b.open && !b.patientId && !b.hold).length;
  const up = Math.min(st.boarding, free > 0 ? 1 : 0);
  st.boarding -= up;
  st.waiting -= up;
  st.waiting = Math.max(0, st.waiting);
  st.peakWaiting = Math.max(st.peakWaiting, st.waiting);

  if (crowded(er, st)) {
    st.crowdedHours++;
    // Solo la planta de la misión: la cola de la puerta no le resta confianza a quien está en otra planta.
    if (!state.background)
      adjustMeter(state, 'trust', -er.trustPerCrowdedDay / 24, 'emergencyCrowded', tick, events);
    // Un aviso al día como mucho, y solo al entrar en saturación.
    if (st.crowdedHours % TICKS_PER_DAY === 1)
      events.push({ type: 'emergencyCrowded', tick, waiting: st.waiting });
  }
}

/**
 * Lo que trae puesto quien ha esperado cama en el pasillo. Se sortea al ingresar, antes de que nadie lo vea.
 * Diseño de juego sobre una base plausible: con la urgencia saturada la higiene de manos cae (PMID 26356832)
 * y la espera para subir a planta se mide en decenas de horas (PMID 29573904).
 */
export function corridorExposure(
  state: SimState,
  scenario: ScenarioDef,
  patient: Patient,
  rng: Rng,
  tick: number,
  events: SimEvent[],
): void {
  const er = scenario.emergency;
  const st = state.frontdoor;
  if (!er || !st || !crowded(er, st)) return;
  const p0 = scenario.pathogens[0];
  if (!p0 || patient.carriage[p0.id]?.status !== 'S') return;
  if (!rng.bernoulli(er.corridorRisk)) return;
  st.corridorCases++;
  colonize(state, patient, p0.id, `${p0.id}-er-${patient.arrivalIndex}`, 'crowding', tick, events);
}

/** La prueba rápida de la puerta: solo a quien viene de otro centro o de una residencia. */
export function doorTest(state: SimState, scenario: ScenarioDef, patient: Patient, tick: number): void {
  const er = scenario.emergency;
  const st = state.frontdoor;
  if (!er || !st || !st.doorScreening || !patient.transferIn) return;
  if (canAfford(state, er.doorTestCost) !== null) return; // sin dinero ni horas no hay prueba
  charge(state, scenario, er.doorTestCost, 'doorTest');
  st.doorTests++;
  const site = scenario.pathogens[0]?.lab.screening.site ?? 'rectal';
  state.lab.orders.push({
    patientId: patient.id,
    kind: 'screening',
    reason: 'door',
    dueTick: tick,
    site,
    rapid: true,
  });
}

/**
 * La lista de radiología del día. Se hace una vez al día: se elige a quién le toca bajar, se ordena la lista
 * según la política y se pasa a cada uno por la mesa.
 */
export function radiologyDay(
  state: SimState,
  scenario: ScenarioDef,
  streams: RngStreams,
  tick: number,
  events: SimEvent[],
): void {
  const rad = scenario.radiology;
  const st = state.frontdoor;
  if (!rad || !st) return;
  const rng = streams.stream('radiology');
  const patients = Object.values(state.patients);
  if (patients.length === 0) return;

  // A quién le toca: los más graves bajan más (TC de control, drenajes, ictus).
  const list: Patient[] = [];
  for (let i = 0; i < rad.studiesPerDay; i++) {
    const pick = patients[Math.floor(rng.next() * patients.length)];
    if (pick && !list.includes(pick)) list.push(pick);
  }
  // «Los portadores al final» solo puede ordenar por lo que se SABE: el portador no detectado va donde caiga.
  if (st.imaging.order === 'carriersLast') {
    const known = (p: Patient) => {
      const k = state.lab.known[p.id]?.status ?? {};
      return Object.values(k).some((s) => s === 'colonized' || s === 'infected') ? 1 : 0;
    };
    list.sort((a, b) => known(a) - known(b));
  }

  for (const p of list) {
    st.imaging.studies++;
    if (st.imaging.dirty) st.imaging.onDirty++;
    for (const path of scenario.pathogens) {
      const c = p.carriage[path.id];
      if (!c) continue;
      // La mesa sucia se la pasa al susceptible.
      if (c.status === 'S' && st.imaging.dirty && rng.bernoulli(rad.acquireProb)) {
        st.imaging.cases++;
        colonize(state, p, path.id, `${path.id}-ct-${st.imaging.studies}`, 'equipment', tick, events);
        events.push({ type: 'imagingAcquisition', tick, patientId: p.id, bedId: p.bedId });
      }
      // Y el portador la deja sucia para el siguiente.
      if ((c.status === 'C' || c.status === 'I') && rng.bernoulli(rad.carryProb)) st.imaging.dirty = true;
    }
    // Limpiar entre estudios cuesta en cada uno, y si no hay con qué pagarlo, no se limpia.
    if (st.imaging.clean && canAfford(state, rad.cleanCost) === null) {
      charge(state, scenario, rad.cleanCost, 'imagingCleaning');
      st.imaging.dirty = false;
    }
  }
  // Al cerrar la sala se limpia... a veces: de los puntos de alto contacto marcados fuera de las
  // habitaciones solo se limpia un tercio (PMID 34294185).
  if (st.imaging.dirty && rng.bernoulli(rad.dailyCleanProb)) st.imaging.dirty = false;
}

/** Cuenta los positivos que ha encontrado la prueba rápida de la puerta (para el informe y el panel). */
export function recordDoorResults(state: SimState, events: readonly SimEvent[]): void {
  const st = state.frontdoor;
  if (!st) return;
  for (const e of events)
    if (e.type === 'labResult' && e.result.reason === 'door' && e.result.positive) st.doorPositives++;
}

/** Órdenes del jugador sobre la puerta y el sótano. Devuelve el motivo del rechazo, o null si se hizo. */
export function applyFrontDoorAction(state: SimState, action: Action): string | null {
  const st = state.frontdoor;
  if (!st) return 'notAvailable';
  if (action.type === 'setDoorScreening') {
    if (st.doorScreening === action.enabled) return 'noChange';
    st.doorScreening = action.enabled;
    return null;
  }
  if (action.type === 'setImagingOrder') {
    if (st.imaging.order === action.order) return 'noChange';
    st.imaging.order = action.order;
    return null;
  }
  if (action.type === 'setImagingCleaning') {
    if (st.imaging.clean === action.enabled) return 'noChange';
    st.imaging.clean = action.enabled;
    return null;
  }
  return 'notAvailable';
}
