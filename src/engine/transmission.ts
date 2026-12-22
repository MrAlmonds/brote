// Transmisión por contacto (manos), entorno de la cama y desagües de los lavabos.
//
// Modelo por contacto personal–paciente (SPEC §3.3):
//   1. Higiene de manos ANTES (momentos OMS 1–2) con probabilidad = cumplimiento.
//   2. Guantes y bata si el paciente tiene precauciones de contacto (cumplimiento propio).
//   3. Manos → paciente: si las manos llevan una cepa y el paciente es susceptible.
//   4. Paciente → manos: si el paciente está colonizado o infectado.
//   5. Entorno de la cama → manos, proporcional al nivel de contaminación.
//   6. Higiene de manos DESPUÉS (momentos OMS 3–5).
// La presión de colonización no se impone: emerge de cuántos colonizados hay y de cómo se mueven las manos.

import { coachBoost } from './coaching';
import { clamp, perDayToPerTick } from './math';
import type { RngStreams } from './rng';
import { TICKS_PER_DAY, TICKS_PER_WEEK } from './time';
import type {
  AcquisitionRoute,
  ClinicalRole,
  Contamination,
  PathogenDef,
  Patient,
  ScenarioDef,
  SimEvent,
  SimState,
  HygieneWeek,
  Staff,
  Transmission,
} from './types';
import type { Contact } from './agents/staff';

const EPS = 1e-3;

const isCarrier = (p: Patient, pathogen: string): boolean => {
  const s = p.carriage[pathogen]?.status;
  return s === 'C' || s === 'I';
};
/** Con antibiótico de amplio espectro, la flora protectora cae y es más fácil colonizarse. */
const susceptibility = (p: Patient, d: PathogenDef): number =>
  p.abx.active && p.abx.broad ? d.transmission.broadAbxSusceptibility : 1;
const isSusceptible = (p: Patient, pathogen: string): boolean => {
  const s = p.carriage[pathogen]?.status;
  return s === 'S' || s === 'D';
};

/** Cumplimiento efectivo de higiene de manos para un estamento y momento. */
export function handHygieneCompliance(
  state: SimState,
  scenario: ScenarioDef,
  role: ClinicalRole,
  moment: 'before' | 'after',
): number {
  const st = scenario.staffing;
  const census = Object.keys(state.patients).length;
  const nurses = state.staff.filter((s) => s.onDuty && s.role === 'nurse').length;
  const perNurse = census / Math.max(1, nurses);
  const workload = 1 - st.workloadPenalty * Math.max(0, perNurse - st.workloadReference);
  const fatigue = 1 - (st.fatiguePenalty * state.modifiers.fatigue) / 100;
  const base = st.compliance[moment][role];
  const m = state.modifiers;
  return clamp(base * Math.max(0, workload) * fatigue + m.hygieneBoost + m.roleHygiene[role], 0, 0.98);
}

/**
 * Cumplimiento de una persona: el de su estamento, su rasgo propio y su cansancio. Los rasgos están
 * centrados en cero y la fatiga es casi nula con la plantilla completa, así que de media no cambia.
 */
export function personalCompliance(roleCompliance: number, staff: Staff, scenario: ScenarioDef): number {
  const tired = 1 - (scenario.staffing.fatiguePenalty * staff.fatigue) / 100;
  return clamp(roleCompliance * tired + staff.traits.hygiene, 0, 0.98);
}

/** Semana de higiene de manos en curso (lo observado y lo real). */
function hygieneWeek(state: SimState, tick: number): HygieneWeek {
  const week = Math.floor(tick / TICKS_PER_WEEK);
  let w = state.hygieneWeeks.at(-1);
  if (!w || w.week !== week) {
    w = { week, observed: { opportunities: 0, actions: 0 }, real: { opportunities: 0, actions: 0 } };
    state.hygieneWeeks.push(w);
  }
  return w;
}

export function ppeCompliance(state: SimState, scenario: ScenarioDef): number {
  const fatigue = 1 - (scenario.staffing.fatiguePenalty * state.modifiers.fatigue) / 100;
  return clamp(scenario.staffing.ppeCompliance * fatigue + state.modifiers.ppeBoost, 0, 0.98);
}

export function colonize(
  state: SimState,
  patient: Patient,
  pathogen: string,
  strainId: string,
  route: AcquisitionRoute,
  tick: number,
  events: SimEvent[],
  /** De qué paciente venía y en qué manos (verdad: solo para el informe final). */
  source: Partial<Pick<Transmission, 'from' | 'staffId'>> = {},
): void {
  const ps = patient.carriage[pathogen];
  if (!ps) return;
  ps.status = 'C';
  ps.strainId = strainId;
  ps.sinceTick = tick;
  ps.colonizedTick = tick;
  ps.acquiredBy = route;
  state.stats.acquisitions[route]++;
  if (route !== 'import') {
    state.stats.transmittedStrains[strainId] = (state.stats.transmittedStrains[strainId] ?? 0) + 1;
    state.stats.outbreakStartTick ??= tick;
  }
  state.trace.transmissions.push({
    tick,
    patientId: patient.id,
    bedId: patient.bedId,
    pathogen,
    route,
    strainId,
    from: source.from ?? null,
    staffId: source.staffId ?? null,
  });
  events.push({ type: 'acquisition', tick, patientId: patient.id, pathogen, route, strainId });
}

/** Higiene de manos: elimina la contaminación con la eficacia del producto (un sorteo fijo por microorganismo). */
function cleanHands(
  staff: Staff,
  pathogens: readonly PathogenDef[],
  rub: boolean,
  u: ArrayLike<number>,
): void {
  pathogens.forEach((p, k) => {
    const eff = rub ? p.handHygieneEfficacy.alcoholRub : p.handHygieneEfficacy.soapAndWater;
    if (staff.hands[p.id] && u[k]! < eff) {
      staff.hands[p.id] = null;
      staff.handsFrom[p.id] = null;
    }
  });
}

/**
 * Procesa los contactos de una hora en orden.
 *
 * Números aleatorios comunes: cada contacto usa un generador derivado de (hora, cama, n.º de contacto en
 * esa cama) y consume siempre el mismo número de sorteos, se usen o no. Así una decisión del jugador solo
 * cambia lo que de verdad cambia, y la diferencia con el contrafactual no es ruido de otro sorteo.
 */
export function processContacts(
  state: SimState,
  scenario: ScenarioDef,
  contacts: readonly Contact[],
  streams: RngStreams,
  tick: number,
  events: SimEvent[],
): void {
  const staffById = new Map(state.staff.map((s) => [s.id, s]));
  const bedById = new Map(state.beds.map((b) => [b.id, b]));
  const ppeP = ppeCompliance(state, scenario);
  const compliance = new Map<string, number>();
  const comp = (role: ClinicalRole, moment: 'before' | 'after') => {
    const key = `${role}:${moment}`;
    let c = compliance.get(key);
    if (c === undefined) {
      c = handHygieneCompliance(state, scenario, role, moment);
      compliance.set(key, c);
    }
    return c;
  };
  // A quien se está acompañando se le ve cada contacto, y cumple más porque lo sabe.
  const accompanied = state.bedside.watch;
  const perBed = new Map<string, number>();
  const np = scenario.pathogens.length;
  const uBeforeEff = new Float64Array(np);
  const uAfterEff = new Float64Array(np);
  const uPath = new Float64Array(np * 3);

  contacts.forEach((c, order) => {
    const staff = staffById.get(c.staffId);
    const bed = bedById.get(c.bedId);
    const patient = bed?.patientId ? state.patients[bed.patientId] : undefined;
    if (!staff || !bed || !patient || staff.role === 'cleaner') return;
    const k = perBed.get(bed.id) ?? 0;
    perBed.set(bed.id, k + 1);
    const rng = streams.deriveChance(`tx:${tick}:${bed.id}:${k}`);
    // Sorteos fijos: antes, eficacia antes (×np), EPI, 3 por microorganismo, después, eficacia después (×np).
    // (Mismo orden de sorteos de siempre, en búferes reutilizados para no crear arrays en cada contacto.)
    const uBefore = rng.next();
    for (let i = 0; i < np; i++) uBeforeEff[i] = rng.next();
    const uPpe = rng.next();
    for (let i = 0; i < np * 3; i++) uPath[i] = rng.next();
    const uAfter = rng.next();
    for (let i = 0; i < np; i++) uAfterEff[i] = rng.next();
    // Sorteo nuevo al final: no cambia ninguno de los anteriores.
    const uObserved = rng.next();

    const role = staff.role;
    // Entrar en una habitación de aislamiento recuerda la higiene de manos.
    const iso = patient.precautions.isolation ? scenario.interventions.isolationHygieneBoost : 0;
    // Con el protocolo de agua y jabón, las habitaciones con precauciones de contacto no usan solución hidroalcohólica.
    const rub = state.modifiers.rubAvailable && !(state.levers.soapWater && patient.precautions.contact);
    state.stats.contacts++;
    events.push({ type: 'contact', tick, staffId: staff.id, bedId: bed.id, order });
    // Efecto Hawthorne: con la auditoría en marcha, algunos contactos los ve el auditor y se cumple más.
    const hw = scenario.staffing.people.hawthorne;
    const observed = state.levers.audit.active && uObserved < hw.observedShare;
    const beside =
      accompanied?.staffId === staff.id &&
      accompanied.contacts.length < scenario.bedside.coaching.maxContacts;
    // Lo que se suma por saberse observado y lo que queda de las veces que se le ha acompañado.
    const extra = (observed || beside ? hw.boost : 0) + coachBoost(staff, scenario, tick);
    const week = hygieneWeek(state, tick);
    const record = (done: boolean) => {
      week.real.opportunities++;
      if (done) week.real.actions++;
      if (observed) {
        week.observed.opportunities++;
        if (done) week.observed.actions++;
      }
    };

    // 1. Antes del contacto.
    state.stats.hygieneOpportunities++;
    const before =
      uBefore < clamp(personalCompliance(comp(role, 'before'), staff, scenario) + iso + extra, 0, 0.98);
    record(before);
    if (before) {
      state.stats.hygieneActions++;
      cleanHands(staff, scenario.pathogens, rub, uBeforeEff);
      events.push({ type: 'handHygiene', tick, staffId: staff.id, bedId: bed.id, moment: 'before' });
    }

    // 2. Guantes y bata.
    const ppe = patient.precautions.contact && uPpe < ppeP;

    scenario.pathogens.forEach((p, pi) => {
      const uHP = uPath[pi * 3]!;
      const uPH = uPath[pi * 3 + 1]!;
      const uEH = uPath[pi * 3 + 2]!;
      const tr = p.transmission;
      const barrier = ppe ? 1 - p.ppeEfficacy : 1;
      // Quien no se cambia los guantes entre pacientes lleva al siguiente lo que tocó en el anterior.
      const inbound = ppe && !staff.traits.gloveReuse ? barrier : 1;
      const carried = staff.hands[p.id] ?? null;

      // 3. Manos → paciente.
      if (
        carried &&
        isSusceptible(patient, p.id) &&
        uHP < tr.handsToPatient * inbound * susceptibility(patient, p)
      ) {
        colonize(state, patient, p.id, carried, 'hands', tick, events, {
          from: staff.handsFrom[p.id],
          staffId: staff.id,
        });
      }
      // 4. Paciente → manos.
      if (isCarrier(patient, p.id)) {
        const mult = patient.carriage[p.id]!.status === 'I' ? tr.infectedMultiplier : 1;
        if (uPH < clamp(tr.patientToHands * mult * barrier, 0, 1)) {
          staff.hands[p.id] = patient.carriage[p.id]!.strainId;
          staff.handsFrom[p.id] = patient.id;
        }
      }
      // 5. Entorno → manos.
      const surface = state.environment.surfaces[bed.id]?.[p.id];
      if (surface && surface.strainId && surface.level > 0) {
        if (uEH < tr.environmentToHands * surface.level * barrier) {
          staff.hands[p.id] = surface.strainId;
          staff.handsFrom[p.id] = surface.from ?? null;
        }
      }
    });

    // 6. Después del contacto.
    state.stats.hygieneOpportunities++;
    const after =
      uAfter < clamp(personalCompliance(comp(role, 'after'), staff, scenario) + iso + extra, 0, 0.98);
    record(after);
    if (after) {
      state.stats.hygieneActions++;
      cleanHands(staff, scenario.pathogens, rub, uAfterEff);
      events.push({ type: 'handHygiene', tick, staffId: staff.id, bedId: bed.id, moment: 'after' });
    }
    if (beside) accompanied.contacts.push({ tick, bedId: bed.id, before, after });
  });
}

/** Por debajo de un mínimo, ahí ya no queda nada. */
function settle(c: Contamination): void {
  if (c.level >= EPS) return;
  c.level = 0;
  c.strainId = null;
  c.from = null;
}

export function decay(c: Contamination, halfLifeDays: number): void {
  c.level *= Math.pow(0.5, 1 / (halfLifeDays * TICKS_PER_DAY));
  settle(c);
}

export function reduceContamination(c: Contamination, efficacy: number): void {
  c.level *= 1 - efficacy;
  settle(c);
}

/** Una hora de dinámica ambiental: excreción, persistencia, desagües y adquisición desde el entorno. */
export function environmentHour(
  state: SimState,
  scenario: ScenarioDef,
  streams: RngStreams,
  tick: number,
  hour: number,
  events: SimEvent[],
): void {
  const env = state.environment;
  for (const p of scenario.pathogens) {
    const tr = p.transmission;

    for (const bed of state.beds) {
      const surface = env.surfaces[bed.id]![p.id]!;
      decay(surface, tr.surfaceHalfLifeDays);
      const patient = bed.patientId ? state.patients[bed.patientId] : undefined;
      if (!patient) continue;
      const ps = patient.carriage[p.id]!;
      // Números comunes: tres sorteos fijos por (hora, cama, microorganismo).
      const rng = streams.deriveChance(`env:${tick}:${bed.id}:${p.id}`);
      const [uSeed, uEnv, uSink] = [rng.next(), rng.next(), rng.next()];

      if (isCarrier(patient, p.id)) {
        // Excreción al entorno de la cama.
        const mult = ps.status === 'I' ? tr.infectedMultiplier : 1;
        surface.level = Math.min(1, surface.level + (tr.sheddingPerDay * mult) / TICKS_PER_DAY);
        surface.strainId = ps.strainId;
        surface.from = patient.id;
        // Siembra del desagüe del lavabo de la habitación.
        const sink = env.sinks[bed.roomId]?.[p.id];
        if (sink && uSeed < perDayToPerTick(tr.sinkSeedingPerDay, TICKS_PER_DAY)) {
          sink.level = Math.min(1, sink.level + 0.25);
          sink.strainId ??= ps.strainId;
          sink.from ??= patient.id;
        }
      } else if (isSusceptible(patient, p.id)) {
        // Entorno de la cama → paciente.
        if (surface.strainId && surface.level > 0) {
          const pr = perDayToPerTick(
            Math.min(0.99, tr.environmentToPatientPerDay * surface.level * susceptibility(patient, p)),
            TICKS_PER_DAY,
          );
          if (uEnv < pr)
            colonize(state, patient, p.id, surface.strainId, 'environment', tick, events, {
              from: surface.from,
            });
        }
        // Desagüe → paciente (salpicaduras al usar el lavabo).
        const sink = env.sinks[bed.roomId]?.[p.id];
        if (patient.carriage[p.id]!.status !== 'C' && sink?.strainId && sink.level > 0) {
          const pr = perDayToPerTick(
            Math.min(0.99, tr.sinkToPatientPerDay * sink.level * susceptibility(patient, p)),
            TICKS_PER_DAY,
          );
          if (uSink < pr)
            colonize(state, patient, p.id, sink.strainId, 'sink', tick, events, { from: sink.from });
        }
      }
    }

    for (const sinks of Object.values(env.sinks)) {
      const sink = sinks[p.id];
      if (sink) decay(sink, tr.sinkHalfLifeDays);
    }
  }

  // Limpieza diaria de las superficies de todas las camas.
  if (hour === scenario.staffing.routineCleaningHour) {
    for (const bed of state.beds) {
      for (const p of scenario.pathogens) {
        reduceContamination(env.surfaces[bed.id]![p.id]!, p.cleaningEfficacy[state.modifiers.cleaning]);
      }
      events.push({ type: 'cleaning', tick, bedId: bed.id, kind: 'routine' });
    }
  }
}
