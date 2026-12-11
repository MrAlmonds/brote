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

import { clamp, perDayToPerTick } from './math';
import type { Rng } from './rng';
import { TICKS_PER_DAY } from './time';
import type {
  AcquisitionRoute,
  ClinicalRole,
  Contamination,
  PathogenDef,
  Patient,
  ScenarioDef,
  SimEvent,
  SimState,
  Staff,
} from './types';
import type { Contact } from './agents/staff';

const EPS = 1e-3;

const isCarrier = (p: Patient, pathogen: string): boolean => {
  const s = p.carriage[pathogen]?.status;
  return s === 'C' || s === 'I';
};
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
): void {
  const ps = patient.carriage[pathogen];
  if (!ps) return;
  ps.status = 'C';
  ps.strainId = strainId;
  ps.sinceTick = tick;
  ps.colonizedTick = tick;
  ps.acquiredBy = route;
  state.stats.acquisitions[route]++;
  if (route !== 'import')
    state.stats.transmittedStrains[strainId] = (state.stats.transmittedStrains[strainId] ?? 0) + 1;
  events.push({ type: 'acquisition', tick, patientId: patient.id, pathogen, route, strainId });
}

function cleanHands(staff: Staff, pathogens: readonly PathogenDef[], rub: boolean, rng: Rng): void {
  for (const p of pathogens) {
    const eff = rub ? p.handHygieneEfficacy.alcoholRub : p.handHygieneEfficacy.soapAndWater;
    if (staff.hands[p.id] && rng.bernoulli(eff)) staff.hands[p.id] = null;
  }
}

/** Procesa los contactos de una hora en orden. */
export function processContacts(
  state: SimState,
  scenario: ScenarioDef,
  contacts: readonly Contact[],
  rng: Rng,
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

  contacts.forEach((c, order) => {
    const staff = staffById.get(c.staffId);
    const bed = bedById.get(c.bedId);
    const patient = bed?.patientId ? state.patients[bed.patientId] : undefined;
    if (!staff || !bed || !patient || staff.role === 'cleaner') return;
    const role = staff.role;
    // Entrar en una habitación de aislamiento recuerda la higiene de manos.
    const iso = patient.precautions.isolation ? scenario.interventions.isolationHygieneBoost : 0;
    const rub = state.modifiers.rubAvailable;
    state.stats.contacts++;
    events.push({ type: 'contact', tick, staffId: staff.id, bedId: bed.id, order });

    // 1. Antes del contacto.
    state.stats.hygieneOpportunities++;
    if (rng.bernoulli(clamp(comp(role, 'before') + iso, 0, 0.98))) {
      state.stats.hygieneActions++;
      cleanHands(staff, scenario.pathogens, rub, rng);
      events.push({ type: 'handHygiene', tick, staffId: staff.id, bedId: bed.id, moment: 'before' });
    }

    // 2. Guantes y bata.
    const ppe = patient.precautions.contact && rng.bernoulli(ppeP);

    for (const p of scenario.pathogens) {
      const tr = p.transmission;
      const barrier = ppe ? 1 - p.ppeEfficacy : 1;
      const carried = staff.hands[p.id] ?? null;

      // 3. Manos → paciente.
      if (carried && isSusceptible(patient, p.id) && rng.bernoulli(tr.handsToPatient * barrier)) {
        colonize(state, patient, p.id, carried, 'hands', tick, events);
      }
      // 4. Paciente → manos.
      if (isCarrier(patient, p.id)) {
        const mult = patient.carriage[p.id]!.status === 'I' ? tr.infectedMultiplier : 1;
        if (rng.bernoulli(clamp(tr.patientToHands * mult * barrier, 0, 1))) {
          staff.hands[p.id] = patient.carriage[p.id]!.strainId;
        }
      }
      // 5. Entorno → manos.
      const surface = state.environment.surfaces[bed.id]?.[p.id];
      if (surface && surface.strainId && surface.level > 0) {
        if (rng.bernoulli(tr.environmentToHands * surface.level * barrier))
          staff.hands[p.id] = surface.strainId;
      }
    }

    // 6. Después del contacto.
    state.stats.hygieneOpportunities++;
    if (rng.bernoulli(clamp(comp(role, 'after') + iso, 0, 0.98))) {
      state.stats.hygieneActions++;
      cleanHands(staff, scenario.pathogens, rub, rng);
      events.push({ type: 'handHygiene', tick, staffId: staff.id, bedId: bed.id, moment: 'after' });
    }
  });
}

function decay(c: Contamination, halfLifeDays: number): void {
  c.level *= Math.pow(0.5, 1 / (halfLifeDays * TICKS_PER_DAY));
  if (c.level < EPS) {
    c.level = 0;
    c.strainId = null;
  }
}

export function reduceContamination(c: Contamination, efficacy: number): void {
  c.level *= 1 - efficacy;
  if (c.level < EPS) {
    c.level = 0;
    c.strainId = null;
  }
}

/** Una hora de dinámica ambiental: excreción, persistencia, desagües y adquisición desde el entorno. */
export function environmentHour(
  state: SimState,
  scenario: ScenarioDef,
  rng: Rng,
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

      if (isCarrier(patient, p.id)) {
        // Excreción al entorno de la cama.
        const mult = ps.status === 'I' ? tr.infectedMultiplier : 1;
        surface.level = Math.min(1, surface.level + (tr.sheddingPerDay * mult) / TICKS_PER_DAY);
        surface.strainId = ps.strainId;
        // Siembra del desagüe del lavabo de la habitación.
        const sink = env.sinks[bed.roomId]?.[p.id];
        if (sink && rng.bernoulli(perDayToPerTick(tr.sinkSeedingPerDay, TICKS_PER_DAY))) {
          sink.level = Math.min(1, sink.level + 0.25);
          sink.strainId ??= ps.strainId;
        }
      } else if (isSusceptible(patient, p.id)) {
        // Entorno de la cama → paciente.
        if (surface.strainId && surface.level > 0) {
          const pr = perDayToPerTick(tr.environmentToPatientPerDay * surface.level, TICKS_PER_DAY);
          if (rng.bernoulli(pr))
            colonize(state, patient, p.id, surface.strainId, 'environment', tick, events);
        }
        // Desagüe → paciente (salpicaduras al usar el lavabo).
        const sink = env.sinks[bed.roomId]?.[p.id];
        if (patient.carriage[p.id]!.status !== 'C' && sink?.strainId && sink.level > 0) {
          const pr = perDayToPerTick(tr.sinkToPatientPerDay * sink.level, TICKS_PER_DAY);
          if (rng.bernoulli(pr)) colonize(state, patient, p.id, sink.strainId, 'sink', tick, events);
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

/** Limpieza terminal tras el alta (con cumplimiento < 1: a veces se queda en limpieza rutinaria). */
export function terminalCleaning(
  state: SimState,
  scenario: ScenarioDef,
  bedId: string,
  rng: Rng,
  tick: number,
  events: SimEvent[],
): void {
  const done = rng.bernoulli(scenario.staffing.terminalCleaningCompliance);
  for (const p of scenario.pathogens) {
    const surface = state.environment.surfaces[bedId]?.[p.id];
    if (surface)
      reduceContamination(surface, done ? p.cleaningEfficacy.terminal : p.cleaningEfficacy.routine);
  }
  events.push({ type: 'cleaning', tick, bedId, kind: 'terminal' });
}
