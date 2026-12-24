// Laboratorio y detección: la "niebla de guerra" (SPEC §3.4).
//
// - Cultivo clínico: se pide (con probabilidad < 1) cuando un paciente desarrolla una infección,
//   y también por otros motivos (fiebre, controles), con baja sensibilidad para los solo colonizados.
// - Cribado: solo si el jugador lo activa (al ingreso, semanal, puntual o de un paciente).
// - El resultado de cada muestra se decide en el momento de la toma (según el estado REAL del paciente
//   en ese momento) pero solo se ve cuando llega, 48–72 h después.
// - Tipado molecular: revela qué aislados pertenecen al mismo clon. Las etiquetas son globales
//   ("A" significa el mismo clon en todos los informes).
// - El jugador solo conoce lo que el laboratorio le ha dicho: lab.known.
// - Organización del laboratorio: el cribado por cultivo tiene un cupo diario (lo que pasa del cupo se
//   siembra al día siguiente) y no se lee en fin de semana (sale el lunes). La PCR es más rápida y más
//   cara, y no depende ni del cupo ni del fin de semana. Los cultivos clínicos se procesan todos los días.

import type { Rng } from './rng';
import type {
  Action,
  HoursRange,
  Isolate,
  KnownCarriage,
  LabOrder,
  LabResult,
  LabSample,
  LabState,
  Patient,
  PatientId,
  ScenarioDef,
  ScreeningMethod,
  SimEvent,
  SimState,
  TypingResult,
} from './types';
import { pay } from './accounting';
import { dayOf, TICKS_PER_DAY } from './time';

/** Hora del día a la que se toman los cribados semanales (el día 0 de cada semana). */
export const WEEKLY_SCREENING_HOUR = 8;

export function createLabState(): LabState {
  return {
    orders: [],
    samples: [],
    results: [],
    isolates: {},
    typingPending: [],
    typingResults: [],
    screening: { onAdmission: false, weekly: false, method: 'culture' },
    cultureDay: { day: -1, count: 0 },
    known: {},
    nextSampleId: 1,
    nextTypingId: 1,
  };
}

/** Etiqueta de clon a partir de un índice: 0 → A, 25 → Z, 26 → AA... */
export const cloneLabel = (n: number): string => {
  let s = '';
  let k = n;
  do {
    s = String.fromCharCode(65 + (k % 26)) + s;
    k = Math.floor(k / 26) - 1;
  } while (k >= 0);
  return s;
};

const between = (rng: Rng, r: HoursRange): number => r.min + Math.round(rng.next() * (r.max - r.min));

export function registerKnown(
  state: SimState,
  scenario: ScenarioDef,
  patientId: PatientId,
  admittedTick: number,
): void {
  if (state.lab.known[patientId]) return;
  state.lab.known[patientId] = {
    admittedTick,
    status: Object.fromEntries(scenario.pathogens.map((p) => [p.id, 'unknown' as KnownCarriage])),
    lastResultTick: Object.fromEntries(scenario.pathogens.map((p) => [p.id, null])),
    negativeTakenTick: Object.fromEntries(scenario.pathogens.map((p) => [p.id, null])),
    negativesSincePositive: Object.fromEntries(scenario.pathogens.map((p) => [p.id, 0])),
  };
}

export function orderScreening(
  state: SimState,
  scenario: ScenarioDef,
  patient: Patient,
  reason: LabOrder['reason'],
  tick: number,
): void {
  // No se duplican cribados ya pedidos y pendientes de tomar para el mismo paciente.
  if (state.lab.orders.some((o) => o.patientId === patient.id && o.kind === 'screening')) return;
  // Un único lugar de cribado por escenario (el del primer microorganismo).
  const site = scenario.pathogens[0]?.lab.screening.site ?? 'rectal';
  state.lab.orders.push({ patientId: patient.id, kind: 'screening', reason, dueTick: tick, site });
}

/** Programa cultivos clínicos (por infección y por otros motivos) y cribados semanales. */
export function scheduleOrders(
  state: SimState,
  scenario: ScenarioDef,
  rng: Rng,
  tick: number,
  hour: number,
  events: readonly SimEvent[],
): void {
  for (const e of events) {
    if (e.type !== 'infection') continue;
    const p = scenario.pathogens.find((x) => x.id === e.pathogen);
    if (!p || !rng.bernoulli(p.lab.clinical.requestProbOnInfection)) continue;
    state.lab.orders.push({
      patientId: e.patientId,
      kind: 'clinical',
      reason: 'infection',
      dueTick: tick + between(rng, p.lab.clinical.collectionDelay),
      site: e.site,
    });
  }

  const bg = Math.max(...scenario.pathogens.map((p) => p.lab.clinical.backgroundPerPatientDay), 0);
  for (const id of Object.keys(state.patients).sort()) {
    if (rng.bernoulli(bg / TICKS_PER_DAY)) {
      state.lab.orders.push({
        patientId: id,
        kind: 'clinical',
        reason: 'background',
        dueTick: tick,
        site: 'other',
      });
    }
  }

  if (state.lab.screening.weekly && dayOf(tick) % 7 === 0 && hour === WEEKLY_SCREENING_HOUR) {
    for (const id of Object.keys(state.patients).sort())
      orderScreening(state, scenario, state.patients[id]!, 'weekly', tick);
  }
}

function decideOutcome(
  scenario: ScenarioDef,
  patient: Patient,
  order: LabOrder,
  method: ScreeningMethod | null,
  rng: Rng,
): Record<string, string | null> {
  const outcome: Record<string, string | null> = {};
  for (const p of scenario.pathogens) {
    const c = patient.carriage[p.id]!;
    const carrier = c.status === 'C' || c.status === 'I';
    let positive: boolean;
    if (order.kind === 'clinical') {
      const sens =
        c.status === 'I' ? p.lab.clinical.sensitivity : p.lab.clinical.backgroundSensitivityColonized;
      positive = carrier && rng.bernoulli(sens);
      outcome[p.id] = positive ? c.strainId : null;
    } else {
      const test = method === 'pcr' ? p.lab.screening.pcr : p.lab.screening;
      const sens = c.status === 'I' ? test.sensitivity.infected : test.sensitivity.colonized;
      if (carrier) {
        positive = rng.bernoulli(sens);
        outcome[p.id] = positive ? c.strainId : null;
      } else {
        positive = rng.bernoulli(1 - test.specificity);
        outcome[p.id] = positive ? 'fp' : null; // falso positivo
      }
    }
  }
  return outcome;
}

const isWeekend = (day: number): boolean => day % 7 >= 5;

/** Retraso (en horas) que añade una avería del laboratorio a lo que se envía ahora. */
export function labDelayTicks(state: SimState, tick: number): number {
  let d = 0;
  for (const e of state.dialogs.effects)
    if (e.kind === 'labDelay' && e.untilTick > tick && (e.fromTick ?? 0) <= tick) d = Math.max(d, e.amount);
  return Math.round(d * TICKS_PER_DAY);
}

/**
 * Cupo y fin de semana del cribado por cultivo. Cada día se siembran como mucho `cultureCapacityPerDay`
 * frotis de la planta: los demás esperan al día siguiente (o al otro). Lo que tocaría leer en sábado o
 * domingo sale el lunes a la hora de la tanda.
 */
function cultureSchedule(
  state: SimState,
  scenario: ScenarioDef,
  tick: number,
  resultTick: number,
): { resultTick: number; delay: LabSample['delay'] } {
  const ops = scenario.labOps;
  const day = dayOf(tick);
  const cd = state.lab.cultureDay;
  if (cd.day !== day) {
    cd.day = day;
    cd.count = 0;
  }
  const waitDays = Math.floor(cd.count / Math.max(1, ops.cultureCapacityPerDay));
  cd.count++;
  let delay: LabSample['delay'] = waitDays > 0 ? 'capacity' : null;
  let out = resultTick + waitDays * TICKS_PER_DAY;
  const outDay = dayOf(out);
  if (ops.weekendCultureReading && isWeekend(outDay)) {
    const monday = outDay + (7 - (outDay % 7));
    out = monday * TICKS_PER_DAY + ops.mondayReleaseHour;
    delay ??= 'weekend';
  }
  return { resultTick: out, delay };
}

/** Toma las muestras cuyo momento ha llegado (si el paciente sigue ingresado). */
export function collectSamples(
  state: SimState,
  scenario: ScenarioDef,
  rng: Rng,
  tick: number,
  events: SimEvent[],
): void {
  const remaining: LabOrder[] = [];
  for (const order of state.lab.orders) {
    if (order.dueTick > tick) {
      remaining.push(order);
      continue;
    }
    const patient = state.patients[order.patientId];
    if (!patient) continue; // se fue antes de la toma
    const p0 = scenario.pathogens[0]!;
    // La prueba rápida de la puerta va siempre por PCR, sea cual sea la política de cribado de la planta.
    const method: ScreeningMethod | null =
      order.kind === 'screening' ? (order.rapid ? 'pcr' : state.lab.screening.method) : null;
    const turnaround =
      order.kind === 'clinical'
        ? p0.lab.clinical.turnaround
        : method === 'pcr'
          ? p0.lab.screening.pcr.turnaround
          : p0.lab.screening.turnaround;
    const outcome = decideOutcome(scenario, patient, order, method, rng);
    let resultTick = tick + between(rng, turnaround) + labDelayTicks(state, tick);
    let delay: LabSample['delay'] = null;
    if (method === 'culture') ({ resultTick, delay } = cultureSchedule(state, scenario, tick, resultTick));
    if (labDelayTicks(state, tick) > 0) delay = 'outage';
    const sample: LabSample = {
      id: `S${String(state.lab.nextSampleId++).padStart(4, '0')}`,
      patientId: patient.id,
      bedId: patient.bedId,
      kind: order.kind,
      reason: order.reason,
      site: order.site,
      takenTick: tick,
      resultTick,
      method,
      delay,
      outcome,
    };
    state.lab.samples.push(sample);
    state.stats.samples[order.kind]++;
    events.push({ type: 'sampleTaken', tick, sampleId: sample.id, patientId: patient.id, kind: order.kind });
  }
  state.lab.orders = remaining;
}

function updateKnown(state: SimState, scenario: ScenarioDef, r: LabResult): void {
  // Todo paciente con muestra se registró al ingresar; esto solo protege frente a estados antiguos.
  registerKnown(state, scenario, r.patientId, r.takenTick);
  const k = state.lab.known[r.patientId]!;
  const prev = k.status[r.pathogen] ?? 'unknown';
  if (r.positive) {
    const next: KnownCarriage = r.kind === 'clinical' && r.reason === 'infection' ? 'infected' : 'colonized';
    k.status[r.pathogen] = prev === 'infected' ? 'infected' : next;
    k.negativeTakenTick[r.pathogen] = null;
    k.negativesSincePositive[r.pathogen] = 0;
  } else if (r.kind === 'screening') {
    // Solo un frotis descarta (por un tiempo) la colonización: un hemocultivo o un urocultivo
    // negativos no dicen nada del intestino. A un portador conocido no se le retira la etiqueta.
    if (prev === 'unknown' || prev === 'negative') {
      k.status[r.pathogen] = 'negative';
      k.negativeTakenTick[r.pathogen] = Math.max(r.takenTick, k.negativeTakenTick[r.pathogen] ?? 0);
    } else k.negativesSincePositive[r.pathogen] = (k.negativesSincePositive[r.pathogen] ?? 0) + 1;
  }
  k.lastResultTick[r.pathogen] = r.resultTick;
}

/** Un frotis negativo caduca: pasado su plazo, el paciente vuelve a «sin cribar». */
export function expireNegatives(state: SimState, scenario: ScenarioDef, tick: number): void {
  const ttl = scenario.surveillance.negativeValidDays * TICKS_PER_DAY;
  for (const id of Object.keys(state.patients)) {
    const k = state.lab.known[id];
    if (!k) continue;
    for (const p of scenario.pathogens) {
      const taken = k.negativeTakenTick[p.id] ?? null;
      if (k.status[p.id] !== 'negative' || taken === null || tick - taken <= ttl) continue;
      k.status[p.id] = 'unknown';
      k.negativeTakenTick[p.id] = null;
    }
  }
}

/** Entrega los resultados cuya hora ha llegado. */
export function deliverResults(
  state: SimState,
  scenario: ScenarioDef,
  tick: number,
  events: SimEvent[],
): void {
  const pending: LabSample[] = [];
  for (const s of state.lab.samples) {
    if (s.resultTick > tick) {
      pending.push(s);
      continue;
    }
    for (const p of scenario.pathogens) {
      const strain = s.outcome[p.id] ?? null;
      let isolateId: string | null = null;
      if (strain !== null) {
        isolateId = `${s.id}-${p.id}`;
        const iso: Isolate = {
          id: isolateId,
          pathogen: p.id,
          patientId: s.patientId,
          takenTick: s.takenTick,
          strainId: strain === 'fp' ? null : strain,
        };
        state.lab.isolates[isolateId] = iso;
      }
      const result: LabResult = {
        sampleId: s.id,
        patientId: s.patientId,
        bedId: s.bedId,
        kind: s.kind,
        reason: s.reason,
        site: s.site,
        takenTick: s.takenTick,
        resultTick: tick,
        pathogen: p.id,
        positive: strain !== null,
        isolateId,
        method: s.method,
        delay: s.delay,
      };
      state.lab.results.push(result);
      updateKnown(state, scenario, result);
      events.push({ type: 'labResult', tick, result: structuredClone(result) });
    }
  }
  state.lab.samples = pending;
}

/** Valida y registra una petición de tipado. Devuelve el motivo del rechazo o null si se acepta. */
export function requestTyping(
  state: SimState,
  scenario: ScenarioDef,
  isolateIds: readonly string[],
  rng: Rng,
  tick: number,
): string | null {
  const ids = [...new Set(isolateIds)];
  if (ids.length === 0) return 'noIsolates';
  if (ids.some((id) => !state.lab.isolates[id])) return 'unknownIsolate';
  const p = scenario.pathogens.find((x) => x.id === state.lab.isolates[ids[0]!]!.pathogen)!;
  state.lab.typingPending.push({
    id: `T${String(state.lab.nextTypingId++).padStart(3, '0')}`,
    isolateIds: ids,
    requestedTick: tick,
    resultTick: tick + between(rng, p.lab.typing.turnaround) + labDelayTicks(state, tick),
  });
  return null;
}

/** Etiquetas de clon globales: misma cepa → misma letra; cada falso positivo es un clon distinto. */
function labelFor(iso: Isolate, labels: Map<string, string>): string {
  const key = iso.strainId ?? `fp:${iso.id}`;
  const existing = labels.get(key);
  if (existing) return existing;
  const label = cloneLabel(labels.size);
  labels.set(key, label);
  return label;
}

export function deliverTyping(state: SimState, tick: number, events: SimEvent[]): void {
  if (!state.lab.typingPending.some((t) => t.resultTick <= tick)) return;
  // Reconstruye el mapa global de etiquetas a partir de los informes ya emitidos,
  // para que una letra signifique el mismo clon en todos los informes.
  const labels = new Map<string, string>();
  for (const tr of state.lab.typingResults) {
    for (const [isoId, label] of Object.entries(tr.clusters)) {
      const iso = state.lab.isolates[isoId]!;
      labels.set(iso.strainId ?? `fp:${iso.id}`, label);
    }
  }
  const pending = [];
  for (const t of state.lab.typingPending) {
    if (t.resultTick > tick) {
      pending.push(t);
      continue;
    }
    const clusters: Record<string, string> = {};
    for (const id of t.isolateIds) clusters[id] = labelFor(state.lab.isolates[id]!, labels);
    const result: TypingResult = { ...t, resultTick: tick, clusters };
    state.lab.typingResults.push(result);
    events.push({ type: 'typingResult', tick, result: structuredClone(result) });
  }
  state.lab.typingPending = pending;
}

/** Acciones de laboratorio. Devuelve el motivo de rechazo o null. */
export function applyLabAction(
  state: SimState,
  scenario: ScenarioDef,
  action: Action,
  rng: Rng,
  tick: number,
): string | null {
  switch (action.type) {
    case 'setAdmissionScreening': {
      if (action.enabled === state.lab.screening.onAdmission) return 'noChange';
      if (action.enabled) {
        const why = pay(
          state,
          scenario,
          scenario.economy.costs.admissionScreeningReviewPerWeek,
          'admissionScreening',
        );
        if (why) return why;
      }
      state.lab.screening.onAdmission = action.enabled;
      return null;
    }
    case 'setWeeklyScreening': {
      if (action.enabled === state.lab.screening.weekly) return 'noChange';
      if (action.enabled) {
        const why = pay(
          state,
          scenario,
          scenario.economy.costs.weeklyScreeningReviewPerWeek,
          'weeklyScreening',
        );
        if (why) return why;
      }
      state.lab.screening.weekly = action.enabled;
      return null;
    }
    case 'setScreeningMethod':
      state.lab.screening.method = action.method;
      return null;
    case 'pointPrevalenceScreening':
      for (const id of Object.keys(state.patients).sort())
        orderScreening(state, scenario, state.patients[id]!, 'point', tick);
      return null;
    case 'screenPatient': {
      const p = state.patients[action.patientId];
      if (!p) return 'unknownPatient';
      orderScreening(state, scenario, p, 'manual', tick);
      return null;
    }
    case 'requestTyping':
      return requestTyping(state, scenario, action.isolateIds, rng, tick);
    default:
      return 'notLabAction';
  }
}
