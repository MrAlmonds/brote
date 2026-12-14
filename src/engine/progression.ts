// Evolución clínica: colonizado → infectado, mortalidad atribuible, pérdida de colonización,
// retirada de dispositivos y días de antibiótico.
//
// Los sorteos usan generadores derivados de (semilla, paciente, tick): el mismo paciente colonizado
// en el mismo momento tiene el mismo destino clínico en la partida y en su contrafactual.

import { clamp, perDayToPerTick } from './math';
import type { RngStreams } from './rng';
import { TICKS_PER_DAY, daysToTicks, dayOf } from './time';
import type {
  BundleId,
  InfectionSite,
  Modifiers,
  Patient,
  PathogenDef,
  ScenarioDef,
  SimEvent,
  SimState,
} from './types';

/** Riesgo diario de infección de un paciente colonizado. */
export function infectionHazardPerDay(patient: Patient, p: PathogenDef, m?: Modifiers): number {
  const rr = p.progression.relativeRisk;
  // Un bundle reduce el exceso de riesgo asociado al dispositivo: RR' = 1 + (RR − 1)·factor.
  const adj = (r: number, b: BundleId) => 1 + (r - 1) * (m?.bundleRisk[b] ?? 1);
  let h = 1;
  if (patient.devices.cvc) h *= adj(rr.cvc, 'cvc');
  if (patient.devices.mv) h *= adj(rr.mv, 'mv');
  if (patient.devices.urinary) h *= adj(rr.urinary, 'urinary');
  if (patient.abx.active && patient.abx.broad) h *= rr.broadAbx;
  // Con quirófanos, la herida existe desde la intervención (antes de operar no hay riesgo de ISQ).
  if (patient.surgical && (!patient.surgery || patient.surgery.status === 'done'))
    h *= adj(rr.surgical, 'ssi');
  h *= rr.severity[patient.severity - 1]!;
  return clamp(p.progression.infectionPerDay * Math.min(h, p.progression.maxRelativeRisk), 0, 0.99);
}

function infectionSite(patient: Patient, u: number): InfectionSite {
  const options: [InfectionSite, number][] = [['other', 0.5]];
  if (patient.devices.cvc) options.push(['bloodstream', 1]);
  if (patient.devices.mv) options.push(['pneumonia', 1.2]);
  if (patient.devices.urinary) options.push(['urinary', 0.8]);
  if (patient.surgical && (!patient.surgery || patient.surgery.status === 'done'))
    options.push(['surgicalSite', 0.8]);
  const total = options.reduce((s, [, w]) => s + w, 0);
  let x = u * total;
  for (const [site, w] of options) {
    x -= w;
    if (x < 0) return site;
  }
  return 'other';
}

export function progressionHour(
  state: SimState,
  scenario: ScenarioDef,
  streams: RngStreams,
  tick: number,
  events: SimEvent[],
): void {
  for (const id of Object.keys(state.patients).sort()) {
    const patient = state.patients[id]!;
    for (const p of scenario.pathogens) {
      const ps = patient.carriage[p.id];
      if (!ps || ps.status !== 'C') continue;
      const r = streams.deriveChance(`prog:${patient.arrivalIndex}:${p.id}:${tick}`);

      if (r.bernoulli(perDayToPerTick(infectionHazardPerDay(patient, p, state.modifiers), TICKS_PER_DAY))) {
        ps.status = 'I';
        ps.sinceTick = tick;
        ps.infectedTick = tick;
        ps.site = infectionSite(patient, r.next());
        state.stats.infections++;
        events.push({ type: 'infection', tick, patientId: patient.id, pathogen: p.id, site: ps.site });
        // La infección prolonga la estancia y puede causar la muerte.
        patient.plannedLeaveTick += Math.max(
          TICKS_PER_DAY,
          daysToTicks(r.lognormal(p.progression.extraLos.medianDays, p.progression.extraLos.sigma)),
        );
        if (patient.outcome !== 'death' && r.bernoulli(p.progression.attributableMortality)) {
          patient.outcome = 'death';
          patient.attributableDeath = true;
          patient.deathCause = { kind: 'infection', site: ps.site, pathogen: p.id };
        }
      } else if (r.bernoulli(perDayToPerTick(p.progression.clearancePerDay, TICKS_PER_DAY))) {
        ps.status = 'S';
        ps.strainId = null;
        ps.sinceTick = tick;
      }
    }
  }
}

/** Actualizaciones diarias (a medianoche): días de antibiótico y retirada de dispositivos. */
export function dailyClinicalUpdate(
  state: SimState,
  scenario: ScenarioDef,
  streams: RngStreams,
  tick: number,
): void {
  const day = dayOf(tick);
  for (const id of Object.keys(state.patients).sort()) {
    const patient = state.patients[id]!;
    const svc = scenario.services.find((s) => s.id === patient.service);
    if (patient.abx.active) patient.abx.days++;
    if (!svc) continue;
    const r = streams.derive(`clin:${patient.arrivalIndex}:${day}`);
    const removal = svc.deviceRemovalPerDay;
    const mult = state.modifiers.bundleRemoval;
    // Se sortean siempre los cuatro para que el consumo de números no dependa del estado.
    const [uc, uu, um, ua] = [r.next(), r.next(), r.next(), r.next()];
    if (patient.devices.cvc && uc < removal.cvc * mult.cvc) patient.devices.cvc = false;
    if (patient.devices.urinary && uu < removal.urinary * mult.urinary) patient.devices.urinary = false;
    if (patient.devices.mv && um < removal.mv * mult.mv) patient.devices.mv = false;
    // PROA: desescalada del tratamiento de amplio espectro.
    if (
      state.modifiers.stewardship &&
      patient.abx.broad &&
      ua < scenario.interventions.stewardship.deescalationPerDay
    )
      patient.abx.broad = false;
  }
}
