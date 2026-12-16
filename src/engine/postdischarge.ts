// Infecciones posteriores al alta (p. ej. de sitio quirúrgico): el paciente se va colonizado, la infección
// aparece en casa y solo entra en la vigilancia si alguien la detecta (reingreso, consulta, seguimiento).
//
// Los sorteos usan generadores derivados de (semilla, paciente): mismo paciente, mismo destino en la partida
// y en su contrafactual. Nada de esto toca el estado conocido hasta que el resultado «llega» al laboratorio.

import { infectionHazardPerDay } from './progression';
import type { RngStreams } from './rng';
import { TICKS_PER_DAY } from './time';
import type { Patient, ScenarioDef, SimState } from './types';

/** Al dar el alta: ¿se infectará en casa? Solo pacientes quirúrgicos colonizados (el resto no se modela). */
export function scheduleLate(
  state: SimState,
  scenario: ScenarioDef,
  streams: RngStreams,
  patient: Patient,
  tick: number,
): void {
  const pd = scenario.postDischarge;
  if (!pd || !patient.surgical) return;
  for (const p of scenario.pathogens) {
    const ps = patient.carriage[p.id];
    if (!ps || ps.status !== 'C') continue;
    const r = streams.deriveChance(`late:${patient.arrivalIndex}:${p.id}`);
    const daily = Math.min(0.99, infectionHazardPerDay(patient, p, state.modifiers) * pd.hazardFactor);
    const total = 1 - Math.pow(1 - daily, pd.windowDays);
    // Se sortean siempre los dos números para que el consumo no dependa del resultado.
    const [u, v] = [r.next(), r.next()];
    if (u >= total) continue;
    state.lateCases.push({
      patientId: patient.id,
      bedId: patient.bedId,
      pathogen: p.id,
      strainId: ps.strainId,
      onsetTick: tick + Math.max(1, Math.ceil(v * pd.windowDays)) * TICKS_PER_DAY,
      detectTick: null,
      onset: false,
    });
  }
}

/** Cada hora: inicio de las infecciones en casa y llegada de las que se detectan. */
export function lateHour(state: SimState, scenario: ScenarioDef, streams: RngStreams, tick: number): void {
  const pd = scenario.postDischarge;
  if (!pd || state.lateCases.length === 0) return;
  const keep = [];
  for (const c of state.lateCases) {
    if (!c.onset && tick >= c.onsetTick) {
      c.onset = true;
      state.stats.infections++;
      state.stats.lateInfections++;
      const gone = state.departed.find((d) => d.id === c.patientId);
      const ps = gone?.carriage[c.pathogen];
      if (ps) {
        ps.status = 'I';
        ps.infectedTick = c.onsetTick;
        ps.site = 'surgicalSite';
      }
      const route = state.levers.followUp ? pd.followUp : pd.passive;
      const r = streams.deriveChance(`lateDetect:${c.patientId}:${c.pathogen}`);
      const [u, v] = [r.next(), r.next()];
      if (u >= route.prob) continue; // pasa inadvertida: no entra en la vigilancia
      const d = route.delayDays;
      c.detectTick = tick + Math.round(d.min + v * (d.max - d.min)) * TICKS_PER_DAY;
    }
    if (c.onset && c.detectTick !== null && tick >= c.detectTick) {
      state.lab.samples.push({
        id: `S${String(state.lab.nextSampleId++).padStart(4, '0')}`,
        patientId: c.patientId,
        bedId: c.bedId,
        kind: 'clinical',
        reason: 'infection',
        site: 'surgicalSite',
        takenTick: tick,
        method: null,
        delay: null,
        resultTick: tick,
        outcome: { [c.pathogen]: c.strainId },
      });
      continue;
    }
    keep.push(c);
  }
  state.lateCases = keep.filter((c) => !(c.onset && c.detectTick === null));
}
