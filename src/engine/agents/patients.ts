// Ingresos, atributos de los pacientes, estancias y altas.
//
// Números aleatorios comunes: los atributos del n-ésimo paciente que llega (gravedad, dispositivos,
// estancia, desenlace, colonización al ingreso) salen de un generador derivado de (semilla, n).
// Así el mismo paciente llega igual en la partida y en su contrafactual, aunque se le desvíe
// o aunque otros subsistemas hayan consumido más números.

import { Rng, type RngStreams } from '../rng';
import { initialLines } from '../lines';
import { daysToTicks, TICKS_PER_DAY } from '../time';
import type {
  BaselineDeathCause,
  DeathCause,
  DepartedPatient,
  Patient,
  PathogenStatus,
  ScenarioDef,
  ServiceDef,
  SimState,
} from '../types';

// Nota: el estado de colonización al ingreso se sortea aquí (verdad); el jugador no lo ve
// hasta que un cultivo o un cribado lo detecta (H3).

export interface Arrival {
  arrivalIndex: number;
  service: ServiceDef;
}

/** Genera los atributos de un paciente. `elapsedTicks` > 0 para los pacientes ya ingresados al empezar. */
export function createPatient(
  scenario: ScenarioDef,
  streams: RngStreams,
  arrival: Arrival,
  bedId: string,
  tick: number,
  initial = false,
  /** Suma a la probabilidad de antibiótico de amplio espectro (presión antibiótica). */
  broadAbxBoost = 0,
): Patient {
  const r: Rng = streams.derive(`patient:${arrival.arrivalIndex}`);
  const s = arrival.service;

  const severity = (r.weighted(s.severityWeights) + 1) as 1 | 2 | 3;
  const losTicks = Math.max(1, daysToTicks(r.lognormal(s.los.medianDays, s.los.sigma)));
  const outcome = r.bernoulli(s.baselineMortality) ? 'death' : 'discharge';
  const transferIn = r.bernoulli(s.transferInProb);
  // Inmunodeprimido: en las plantas sin oncohematología esto es siempre falso y no gasta sorteo.
  const immunosuppressed = s.immunosuppressedProb ? r.bernoulli(s.immunosuppressedProb) : false;
  const devices = {
    cvc: r.bernoulli(s.deviceProb.cvc),
    urinary: r.bernoulli(s.deviceProb.urinary),
    mv: r.bernoulli(s.deviceProb.mv),
  };
  const surgical = r.bernoulli(s.surgicalProb);
  const onAbx = r.bernoulli(s.abxProb);
  const broad = onAbx && r.bernoulli(Math.max(0, Math.min(1, s.broadAbxProb + broadAbxBoost)));

  const carriage: Record<string, PathogenStatus> = {};
  for (const p of scenario.pathogens) {
    const prev = Math.min(1, p.importPrevalence * (transferIn ? p.transferMultiplier : 1));
    const colonized = r.bernoulli(prev);
    carriage[p.id] = colonized
      ? {
          status: 'C',
          strainId: `${p.id}-imp-${arrival.arrivalIndex}`,
          sinceTick: tick,
          acquiredBy: 'import',
          colonizedTick: tick,
          infectedTick: null,
          site: null,
        }
      : {
          status: 'S',
          strainId: null,
          sinceTick: tick,
          acquiredBy: null,
          colonizedTick: null,
          infectedTick: null,
          site: null,
        };
  }

  // Los pacientes presentes al empezar llevan ya parte de su estancia.
  const elapsed = initial ? Math.floor(r.next() * losTicks) : 0;
  const admittedTick = tick - elapsed;

  // Quirófano: los quirúrgicos esperan su intervención (los que ya llevan más de un día, ya están operados).
  const surgery: Patient['surgery'] =
    scenario.surgery && surgical
      ? elapsed >= scenario.surgery.preOpHours + TICKS_PER_DAY
        ? {
            status: 'done',
            orId: null,
            startTick: null,
            endTick: admittedTick + scenario.surgery.preOpHours,
            lotId: null,
          }
        : { status: 'pending', orId: null, startTick: null, endTick: null, lotId: null }
      : null;

  // Causa de la muerte de base: se sortea al final y solo si el paciente va a morir, para no alterar
  // ningún otro sorteo del paciente.
  let deathCause: DeathCause | null = null;
  if (outcome === 'death') {
    const w = scenario.deterioration.baselineCauseWeights;
    const kinds: BaselineDeathCause[] = ['cardiac', 'respiratory', 'postoperative', 'multiOrgan'];
    const weights = kinds.map((k) => (k === 'postoperative' && !surgical ? 0 : w[k]));
    deathCause = { kind: kinds[r.weighted(weights)]! };
  }

  return {
    id: `P${String(arrival.arrivalIndex + 1).padStart(4, '0')}`,
    arrivalIndex: arrival.arrivalIndex,
    service: s.id,
    bedId,
    admittedTick,
    plannedLeaveTick: admittedTick + losTicks,
    outcome,
    attributableDeath: false,
    severity,
    devices,
    surgical,
    abx: { active: onAbx, broad, days: initial ? Math.floor(elapsed / TICKS_PER_DAY) : 0 },
    transferIn,
    immunosuppressed,
    precautions: { contact: false, isolation: false },
    carriage,
    surgery,
    deathCause,
    deterioration: null,
    ...(scenario.lines
      ? { lines: initialLines(scenario.lines, streams, arrival.arrivalIndex, admittedTick, tick) }
      : {}),
  };
}

/** Camas abiertas y libres, en orden estable. */
export function freeBeds(state: SimState): string[] {
  return state.beds.filter((b) => b.open && b.patientId === null && b.hold === null).map((b) => b.id);
}

export function admit(state: SimState, patient: Patient): void {
  const bed = state.beds.find((b) => b.id === patient.bedId);
  if (!bed || bed.patientId !== null || bed.hold !== null || !bed.open)
    throw new Error(`Cama ${patient.bedId} no disponible`);
  bed.patientId = patient.id;
  state.patients[patient.id] = patient;
  openStay(state, patient, state.tick);
}

/** Rastro para el informe final: quién ha estado en cada cama y cuándo. */
export function openStay(state: SimState, patient: Patient, tick: number): void {
  closeStay(state, patient, tick);
  state.trace.stays.push({ patientId: patient.id, bedId: patient.bedId, from: tick, to: null });
}

function closeStay(state: SimState, patient: Patient, tick: number): void {
  const open = state.trace.stays.findLast((s) => s.patientId === patient.id);
  if (open?.to === null) open.to = tick;
}

export function release(
  state: SimState,
  patient: Patient,
  tick: number,
  /** Horas que el cuerpo se queda en la cama (solo si fallece). */
  bodyHours = 0,
): DepartedPatient {
  const bed = state.beds.find((b) => b.id === patient.bedId);
  if (bed) {
    bed.patientId = null;
    if (patient.outcome === 'death' && bodyHours > 0)
      bed.hold = { untilTick: tick + bodyHours, patientId: patient.id };
  }
  delete state.patients[patient.id];
  closeStay(state, patient, tick);
  const departed: DepartedPatient = {
    id: patient.id,
    arrivalIndex: patient.arrivalIndex,
    bedId: patient.bedId,
    admittedTick: patient.admittedTick,
    leftTick: tick,
    outcome: patient.outcome,
    attributableDeath: patient.attributableDeath,
    carriage: structuredClone(patient.carriage),
    deathCause: patient.outcome === 'death' ? patient.deathCause : null,
    orId: patient.surgery?.orId ?? null,
    ...(patient.lines ? { lines: structuredClone(patient.lines) } : {}),
  };
  state.departed.push(departed);
  return departed;
}
