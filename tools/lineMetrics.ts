// Mide la cadena de las vías (vía → flebitis → bacteriemia → complicaciones) sobre la verdad del motor.
// Devuelve recuentos, no proporciones: los sucesos son raros y hay que sumarlos entre partidas antes de dividir.

import { createSim } from '../src/engine/sim';
import { TICKS_PER_DAY } from '../src/engine/time';
import type { ScenarioDef } from '../src/engine/types';

export interface LineCounts {
  patientDays: number;
  /** Vías puestas un día cualquiera a mediodía, y cuántas de ellas tienen flebitis. */
  lineDays: number;
  signDays: number;
  cvcDays: number;
  lines: number;
  phlebitis: number;
  pvcBacteremias: number;
  cvcBacteremias: number;
  /** Bacteriemias por vía periférica con la vía puesta más de 72 h. */
  late72: number;
  resistant: number;
  endocarditis: number;
  metastatic: number;
  /** Muertes por cualquier causa en los 30 días siguientes a la bacteriemia (en el hospital). */
  deaths30: number;
}

export const emptyCounts = (): LineCounts => ({
  patientDays: 0,
  lineDays: 0,
  signDays: 0,
  cvcDays: 0,
  lines: 0,
  phlebitis: 0,
  pvcBacteremias: 0,
  cvcBacteremias: 0,
  late72: 0,
  resistant: 0,
  endocarditis: 0,
  metastatic: 0,
  deaths30: 0,
});

export function addCounts(a: LineCounts, b: LineCounts): LineCounts {
  const out = { ...a };
  for (const k of Object.keys(b) as (keyof LineCounts)[]) out[k] += b[k];
  return out;
}

/** Una partida sin más intervención que la revisión sistemática de las vías, si se pide. */
export function countLines(scenario: ScenarioDef, seed: number, care: boolean): LineCounts {
  const n = emptyCounts();
  const sim = createSim(scenario, seed, { ignoreGameOver: true });
  if (care) sim.dispatch({ type: 'setLineCare', enabled: true });
  const total = scenario.durationDays * TICKS_PER_DAY;
  for (let t = 0; t < total; t++) {
    sim.step();
    if (t % TICKS_PER_DAY !== TICKS_PER_DAY / 2) continue;
    for (const p of Object.values(sim.state.patients)) {
      n.patientDays++;
      if (p.devices.cvc) n.cvcDays++;
      if (!p.lines?.pvc) continue;
      n.lineDays++;
      if (p.lines.pvc.phlebitis) n.signDays++;
    }
  }
  for (const p of [...sim.state.departed, ...Object.values(sim.state.patients)]) {
    const l = p.lines;
    if (!l) continue;
    n.lines += l.chain.filter((c) => c.kind === 'lineInserted').length;
    n.phlebitis += l.chain.filter((c) => c.kind === 'phlebitis').length;
    const bc = l.bacteremia;
    if (!bc) continue;
    if (bc.source === 'cvc') n.cvcBacteremias++;
    else {
      n.pvcBacteremias++;
      const put = [...l.chain].reverse().find((c) => c.kind === 'lineInserted' && c.tick <= bc.onsetTick);
      if (put && bc.onsetTick - put.tick > 3 * TICKS_PER_DAY) n.late72++;
    }
    if (bc.resistant) n.resistant++;
    if (bc.stage === 'endocarditis') n.endocarditis++;
    if (bc.stage === 'metastatic') n.metastatic++;
    const left = 'leftTick' in p ? p.leftTick : null;
    if (p.outcome === 'death' && left !== null && left - bc.onsetTick <= 30 * TICKS_PER_DAY) n.deaths30++;
  }
  return n;
}
