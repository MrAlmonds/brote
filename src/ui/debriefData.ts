// Datos derivados del informe final. Puro (sin DOM): se testea en Node.

import type { Action, Debrief } from '../engine';

export const CARD_IDS = [
  'handHygiene',
  'audit',
  'contactPrecautions',
  'isolation',
  'screening',
  'environment',
  'stewardship',
  'bundles',
  'lines',
  'bacteremia',
  'admissions',
  'investigation',
  'decolonization',
  'communication',
  'sterilization',
  'building',
  'frontdoor',
] as const;
export type CardId = (typeof CARD_IDS)[number];

const CARD_OF: Partial<Record<Action['type'], CardId>> = {
  hygieneCampaign: 'handHygiene',
  setAudit: 'audit',
  setSoapWater: 'handHygiene',
  setFollowUp: 'screening',
  setContactPrecautions: 'contactPrecautions',
  setIsolation: 'isolation',
  setCohort: 'isolation',
  movePatient: 'isolation',
  setAdmissionScreening: 'screening',
  setWeeklyScreening: 'screening',
  pointPrevalenceScreening: 'screening',
  screenPatient: 'screening',
  setReinforcedCleaning: 'environment',
  terminalClean: 'environment',
  uvDisinfection: 'environment',
  drainDisinfection: 'environment',
  deepCleanOr: 'environment',
  setOrTurnover: 'environment',
  setStewardship: 'stewardship',
  setBundle: 'bundles',
  setAdmissionsOpen: 'admissions',
  startInvestigation: 'investigation',
  requestTyping: 'investigation',
  decolonize: 'decolonization',
  communicate: 'communication',
  setLineCare: 'lines',
  removeLine: 'lines',
  inspectLine: 'lines',
  bloodCultures: 'bacteremia',
  startTherapy: 'bacteremia',
  orderImaging: 'bacteremia',
  coachStaff: 'audit',
  checkCleaning: 'environment',
  swab: 'environment',
  setSterilizationRelease: 'sterilization',
  recallLot: 'sterilization',
  sealWorks: 'building',
  upgradeFilters: 'building',
  flushWater: 'building',
  setDoorScreening: 'frontdoor',
  setImagingOrder: 'frontdoor',
  setImagingCleaning: 'frontdoor',
};

/** Medidas que el jugador llegó a aplicar (decisiones aceptadas por el motor). */
export function usedCards(decisions: Debrief['decisions']): Set<CardId> {
  const out = new Set<CardId>();
  for (const d of decisions) {
    if (d.rejected) continue;
    const card = CARD_OF[d.action.type];
    if (card) out.add(card);
  }
  return out;
}

export type Lesson =
  | {
      key: 'falsePositive';
      week: number;
      zone: Debrief['alerts'][number]['funnelZone'];
      cases: { real: number; imported: number; false: number };
    }
  | { key: 'truePositive'; week: number; zone: Debrief['alerts'][number]['funnelZone'] }
  | { key: 'detectionBias' }
  | { key: 'hidden'; never: number }
  | { key: 'silent'; real: number }
  | { key: 'smallNumbers'; pd: number; step: number }
  | {
      key: 'floors';
      transfers: number;
      unflagged: number;
      readmissions: number;
      equipment: number;
      reached: number;
    };

/** Cómo saltó el brote entre plantas: entradas por cada vía y cuántos portadores llegaron sin aviso. */
export function floorCrossings(h: NonNullable<Debrief['hospital']>) {
  const by = (r: string) => h.crossings.filter((c) => c.route === r);
  const transfers = by('transfer');
  return {
    transfers: transfers.length,
    unflagged: transfers.filter((c) => !c.flagged).length,
    readmissions: by('readmission').length,
    equipment: by('equipment').length,
  };
}

/**
 * Lecciones estadísticas elegidas según lo que pasó: la primera alerta falsa y la primera verdadera,
 * los portadores nunca detectados, la transmisión sin alerta y el problema de los números pequeños.
 */
export function pickLessons(d: Debrief, weeklyPatientDays: number): Lesson[] {
  const out: Lesson[] = [];
  const firstFalse = d.alerts.find((a) => a.verdict === 'falsePositive');
  const firstTrue = d.alerts.find((a) => a.verdict === 'truePositive');
  if (firstFalse)
    out.push({
      key: 'falsePositive',
      week: firstFalse.alert.week + 1,
      zone: firstFalse.funnelZone,
      cases: {
        real: firstFalse.realCasesInAlert,
        imported: firstFalse.importedCasesInAlert,
        false: firstFalse.falseCasesInAlert,
      },
    });
  if (firstTrue)
    out.push({ key: 'truePositive', week: firstTrue.alert.week + 1, zone: firstTrue.funnelZone });
  const screened = d.decisions.some(
    (x) =>
      !x.rejected &&
      (x.action.type === 'setAdmissionScreening' || x.action.type === 'setWeeklyScreening') &&
      x.action.enabled,
  );
  if (screened && d.alerts.length > 0) out.push({ key: 'detectionBias' });
  if (d.detection.neverDetected > 0) out.push({ key: 'hidden', never: d.detection.neverDetected });
  if (d.alerts.length === 0 && d.result.player.acquired >= 2)
    out.push({ key: 'silent', real: d.result.player.acquired });
  if (d.hospital && d.hospital.crossings.length > 0)
    out.push({ key: 'floors', ...floorCrossings(d.hospital), reached: d.hospital.reachedFloors.length });
  if (weeklyPatientDays > 0) {
    const pd = Math.round(weeklyPatientDays);
    out.push({ key: 'smallNumbers', pd, step: Math.floor(1000 / pd) });
  }
  return out;
}

/** Versión del formato del resumen exportado (cambia si cambian sus campos). */
export const EXPORT_VERSION = '2';

export interface ExportMeta {
  scenario: string;
  seed: number;
  locale: string;
  version: string;
}

/** Resumen exportable para clase: sin datos personales (todo es sintético) y con la semilla para repetirla. */
export function exportSummary(d: Debrief, meta: ExportMeta) {
  const last = d.timeline.at(-1);
  return {
    game: 'NOSO',
    ...meta,
    outcome: d.result.outcome,
    score: Math.round(d.result.score),
    stars: d.result.stars,
    objectives: d.result.objectives,
    scoreItems: d.result.items,
    you: d.result.player,
    noIntervention: d.result.counterfactual,
    expert: d.expert,
    usual: d.usual,
    detection: d.detection,
    hospital: d.hospital && {
      units: d.hospital.units,
      crossings: floorCrossings(d.hospital),
      reachedFloors: d.hospital.reachedFloors,
    },
    finalMeters: last?.meters ?? null,
    alerts: d.alerts.map((a) => ({
      week: a.alert.week + 1,
      metric: a.alert.metric,
      method: a.alert.method,
      verdict: a.verdict,
      funnelZone: a.funnelZone,
      cases: a.casesInAlert,
      realCases: a.realCasesInAlert,
    })),
    events: d.events.map((e) => ({ event: e.eventId, option: e.option, auto: e.auto, tick: e.resolvedTick })),
    decisions: d.decisions.map((x) => ({ tick: x.tick, action: x.action, rejected: x.rejected })),
    timeline: d.timeline.map((t) => ({
      day: t.day,
      realCarriers: t.real.colonized + t.real.infected,
      knownPositive: t.knownPositive,
      cumAcquired: t.real.cumAcquired,
      cumAcquiredNoIntervention: t.counterfactual?.cumAcquired ?? null,
      cumAcquiredExpert: t.expert?.cumAcquired ?? null,
    })),
  };
}
