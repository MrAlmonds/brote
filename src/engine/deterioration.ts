// Deterioro clínico: los signos previos a una muerte y la escalada de cuidados.
//
// Antes de morir, un paciente empeora de forma visible (constantes, diuresis, nivel de conciencia). Es la
// ventana en la que el jugador puede escalar los cuidados: cultivos, antibiótico, valoración médica. Si la
// causa es una infección, escalar a tiempo puede evitar la muerte; si es una enfermedad de base, casi nunca.
// Algunos infectados que sobreviven también empeoran (sustos): el jugador no puede saber quién morirá.
//
// El sorteo del rescate sale de un generador derivado del paciente (igual en la partida y su contrafactual).

import { clamp } from './math';
import { linesEscalation, linesRescued } from './lines';
import type { RngStreams } from './rng';
import { TICKS_PER_DAY } from './time';
import type { Patient, ScenarioDef, SimEvent, SimState } from './types';

/** Hora a hora: empieza el deterioro de quien va a morir y de los sustos, y termina los sustos. */
export function deteriorationHour(
  state: SimState,
  scenario: ScenarioDef,
  streams: RngStreams,
  tick: number,
  events: SimEvent[],
): void {
  const cfg = scenario.deterioration;
  for (const id of Object.keys(state.patients).sort()) {
    const p = state.patients[id]!;
    const d = p.deterioration;
    if (d) {
      if (!d.fatal && d.untilTick !== null && tick >= d.untilTick) p.deterioration = null;
      continue;
    }
    if (p.outcome === 'death') {
      if (p.plannedLeaveTick - tick <= cfg.warningHours) {
        p.deterioration = { sinceTick: tick, fatal: true, escalated: false, untilTick: null };
        events.push({ type: 'deterioration', tick, patientId: p.id, bedId: p.bedId });
      }
      continue;
    }
    // Susto: a las 24 h de una infección, algunos supervivientes empeoran unas horas.
    const infected = Object.values(p.carriage).find((c) => c.status === 'I' && c.infectedTick !== null);
    if (infected && tick - infected.infectedTick! === TICKS_PER_DAY) {
      if (streams.deriveChance(`scare:${p.arrivalIndex}`).next() < cfg.scareProb) {
        p.deterioration = {
          sinceTick: tick,
          fatal: false,
          escalated: false,
          untilTick: tick + cfg.scareHours,
        };
        events.push({ type: 'deterioration', tick, patientId: p.id, bedId: p.bedId });
      }
    }
  }
}

/**
 * Probabilidad de que escalar los cuidados evite la muerte: depende de la causa y de lo pronto que se actúe
 * (entre el 40 % y el 100 % del valor base, según las horas que quedan).
 */
export function rescueProbability(scenario: ScenarioDef, p: Patient, tick: number): number {
  const cfg = scenario.deterioration;
  const base = p.deathCause?.kind === 'infection' ? cfg.rescueInfection : cfg.rescueBaseline;
  const timeliness = clamp((p.plannedLeaveTick - tick) / cfg.warningHours, 0, 1);
  return base * (0.4 + 0.6 * timeliness);
}

/** Aplica la escalada de cuidados (el coste y las comprobaciones, en levers.ts). */
export function applyEscalation(
  state: SimState,
  scenario: ScenarioDef,
  streams: RngStreams,
  p: Patient,
  tick: number,
  events: SimEvent[],
): void {
  const cfg = scenario.deterioration;
  const d = p.deterioration!;
  d.escalated = true;
  state.stats.escalations++;
  // Cultivos: si hay infección, el cultivo la detecta (con la sensibilidad habitual del laboratorio).
  const c = Object.values(p.carriage).find((x) => x.status === 'I');
  state.lab.orders.push({
    patientId: p.id,
    kind: 'clinical',
    reason: c ? 'infection' : 'manual',
    dueTick: tick + 1,
    site: c?.site ?? 'other',
  });
  // Vías: la escalada pide hemocultivos y, si no había tratamiento, empieza uno empírico.
  linesEscalation(state, scenario, streams, p, tick);
  let result: 'stabilised' | 'noResponse' = 'stabilised';
  if (d.fatal) {
    const saved =
      streams.deriveChance(`rescue:${p.arrivalIndex}`).next() < rescueProbability(scenario, p, tick);
    if (saved) {
      p.outcome = 'discharge';
      p.attributableDeath = false;
      p.deathCause = null;
      p.plannedLeaveTick = Math.max(p.plannedLeaveTick, tick + cfg.rescuedExtraDays * TICKS_PER_DAY);
      d.fatal = false;
      d.untilTick = tick + cfg.scareHours;
      state.stats.rescued++;
      linesRescued(p);
    } else result = 'noResponse';
  }
  events.push({ type: 'careEscalated', tick, patientId: p.id, bedId: p.bedId, result });
}
