// Casos de vigilancia a partir de lo que ha informado el laboratorio (nunca del estado real).
//
// Definiciones de caso:
//   - Portador detectado: primer resultado positivo de un paciente para un microorganismo.
//   - Infección: primer cultivo clínico positivo pedido por infección.
//   - Adquirido en la unidad: muestra tomada ≥ acquiredAfterHours (48 h) tras el ingreso.
//     Un colonizado al ingreso que no se cribó y se detecta al 4.º día cuenta como adquirido:
//     es una fuente realista de falsas alarmas.

import type { PathogenId, PatientId, ScenarioDef, SimState } from '../types';

export interface DetectedCase {
  patientId: PatientId;
  pathogen: PathogenId;
  kind: 'carrier' | 'infection';
  acquired: boolean;
  takenTick: number;
  resultTick: number;
}

export function detectedCases(state: SimState, scenario: ScenarioDef): DetectedCase[] {
  const cases: DetectedCase[] = [];
  const seen = new Set<string>();
  const threshold = scenario.surveillance.acquiredAfterHours;
  for (const r of state.lab.results) {
    if (!r.positive) continue;
    const admitted = state.lab.known[r.patientId]?.admittedTick ?? r.takenTick;
    const acquired = r.takenTick - admitted >= threshold;
    const carrierKey = `${r.patientId}|${r.pathogen}|carrier`;
    if (!seen.has(carrierKey)) {
      seen.add(carrierKey);
      cases.push({
        patientId: r.patientId,
        pathogen: r.pathogen,
        kind: 'carrier',
        acquired,
        takenTick: r.takenTick,
        resultTick: r.resultTick,
      });
    }
    if (r.kind === 'clinical' && r.reason === 'infection') {
      const infKey = `${r.patientId}|${r.pathogen}|infection`;
      if (!seen.has(infKey)) {
        seen.add(infKey);
        cases.push({
          patientId: r.patientId,
          pathogen: r.pathogen,
          kind: 'infection',
          acquired,
          takenTick: r.takenTick,
          resultTick: r.resultTick,
        });
      }
    }
  }
  return cases;
}

/** ¿Cuenta este caso para el indicador? (acquisition = portadores adquiridos; infection = infecciones adquiridas) */
export function countsFor(c: DetectedCase, metric: 'acquisition' | 'infection'): boolean {
  return c.acquired && (metric === 'acquisition' ? c.kind === 'carrier' : c.kind === 'infection');
}
