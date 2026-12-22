// Cierre de cada semana para la reunión del lunes: qué ha cambiado, cuánto ha costado y qué se nota de lo que se
// ha hecho. Puro y sin textos. Solo usa la vista observable: lo que nadie ha medido sale como «sin medir».

import { TICKS_PER_WEEK, weekOf, type SimView } from '../../engine';

export type SpendGroup =
  'lab' | 'precautions' | 'environment' | 'hands' | 'devices' | 'care' | 'outbreak' | 'other';

/** Partidas de gasto del motor agrupadas como las piensa el jugador (sin lo que va tras los dos puntos). */
const GROUP_OF: Record<string, SpendGroup> = {
  screening: 'lab',
  pointPrevalence: 'lab',
  typing: 'lab',
  swab: 'lab',
  contactPrecautions: 'precautions',
  isolation: 'precautions',
  cohort: 'precautions',
  movePatient: 'precautions',
  terminalClean: 'environment',
  uvDisinfection: 'environment',
  drainDisinfection: 'environment',
  reinforcedCleaning: 'environment',
  reinforcedCleaningReview: 'environment',
  checkCleaning: 'environment',
  orDeepClean: 'environment',
  orTurnover: 'environment',
  equipment: 'environment',
  hygieneCampaign: 'hands',
  audit: 'hands',
  coachStaff: 'hands',
  soapWater: 'hands',
  stewardship: 'devices',
  bundle: 'devices',
  lineCare: 'devices',
  removeLine: 'devices',
  inspectLine: 'devices',
  bloodCultures: 'care',
  therapy: 'care',
  imaging: 'care',
  decolonization: 'care',
  escalateCare: 'care',
  followUp: 'care',
  investigation: 'outbreak',
  communicate: 'outbreak',
};

export type PracticeId = 'hands' | 'coverage' | 'precautions' | 'broadAbx' | 'cleaning' | 'morale';
export type MeasureId =
  | 'campaign'
  | 'audit'
  | 'meeting'
  | 'admissionScreening'
  | 'weeklyScreening'
  | 'pointPrevalence'
  | 'stewardship'
  | 'reinforcedCleaning'
  | 'lamp';

/** Una práctica que se puede observar, antes y ahora, y lo que se ha hecho esta semana para cambiarla. */
export interface PracticeRow {
  id: PracticeId;
  /** Proporción de 0 a 1 (en la moral, puntos sobre 100). Null: nadie la ha medido. */
  before: number | null;
  now: number | null;
  verdict: 'better' | 'same' | 'worse' | 'first' | 'unmeasured';
  by: MeasureId[];
}

export type Trend = 'first' | 'none' | 'fewer' | 'fewerBlind' | 'same' | 'more' | 'moreSeen';

export interface WeekReport {
  dialogId: string;
  /** Semana que se cierra, contando desde 1. */
  week: number;
  cases: number;
  before: number;
  /** De los casos nuevos, los adquiridos en la planta. */
  acquired: number;
  trend: Trend;
  /** Fallecidos en la planta esta semana, por cualquier causa. */
  deaths: number;
  spent: number;
  hours: number;
  spending: { group: SpendGroup; euros: number }[];
  meters: { trust: number; morale: number; reputation: number };
  practices: PracticeRow[];
}

interface Snapshot {
  tick: number;
  spent: number;
  hours: number;
  byItem: Record<string, number>;
  died: number;
  meters: WeekReport['meters'];
  practices: Record<PracticeId, number | null>;
}

/**
 * Cambio mínimo para decir que algo ha mejorado o empeorado (diseño de juego). La higiene de manos se mide en
 * muchas oportunidades; lo demás, en unas pocas camas, donde un solo paciente ya mueve varios puntos.
 */
const MIN_CHANGE: Record<PracticeId, number> = {
  hands: 0.04,
  coverage: 0.1,
  precautions: 0.1,
  broadAbx: 0.1,
  cleaning: 0.1,
  morale: 2,
};
/** Cambio de la cobertura de cribado que explica por sí solo ver más o menos positivos (diseño de juego). */
const COVERAGE_SHIFT = 0.1;

const ratio = (n: number, of: number): number | null => (of > 0 ? n / of : null);

function practicesOf(v: SimView, since: number): Snapshot['practices'] {
  const patients = v.beds.flatMap((b) => (b.patient ? [b.patient] : []));
  const is = (p: (typeof patients)[number], ...states: string[]) =>
    Object.values(p.known).some((k) => states.includes(k));
  const positives = patients.filter((p) => is(p, 'colonized', 'infected'));
  const checks = v.bedside.checks.filter((c) => c.tick > since);
  const points = checks.reduce((n, c) => n + c.of, 0);
  const audit = v.audits.find((a) => a.week === weekOf(v.tick) - 1);
  return {
    hands: audit?.compliance ?? null,
    coverage: ratio(
      patients.filter((p) => is(p, 'colonized', 'infected', 'negative')).length,
      patients.length,
    ),
    precautions: ratio(
      positives.filter((p) => p.precautions.contact || p.precautions.isolation).length,
      positives.length,
    ),
    broadAbx: ratio(patients.filter((p) => p.abx.active && p.abx.broad).length, patients.length),
    cleaning: ratio(points - checks.reduce((n, c) => n + c.missed.length, 0), points),
    morale: v.meters.morale,
  };
}

function snapshot(v: SimView, since: number): Snapshot {
  const { trust, morale, reputation } = v.meters;
  return {
    tick: v.tick,
    spent: v.ledger.spent,
    hours: v.ledger.hoursUsed,
    byItem: { ...v.ledger.byItem },
    died: v.stats.died,
    meters: { trust, morale, reputation },
    practices: practicesOf(v, since),
  };
}

function verdictOf(id: PracticeId, before: number | null, now: number | null): PracticeRow['verdict'] {
  if (now === null) return 'unmeasured';
  if (before === null) return 'first';
  const change = (now - before) * (id === 'broadAbx' ? -1 : 1);
  const min = MIN_CHANGE[id];
  return change >= min ? 'better' : change <= -min ? 'worse' : 'same';
}

/** Ver menos positivos cribando menos no es mejorar, y ver más cribando más no es empeorar. */
function trendOf(week: number, cases: number, before: number, coverage: number): Trend {
  if (week <= 1) return 'first';
  if (cases === 0 && before === 0) return 'none';
  if (cases > before) return coverage >= COVERAGE_SHIFT ? 'moreSeen' : 'more';
  if (cases === before) return 'same';
  return coverage <= -COVERAGE_SHIFT ? 'fewerBlind' : 'fewer';
}

/** Pacientes con su primer positivo en la ventana (la misma cuenta que hace el motor para la reunión). */
function newPatients(v: SimView, from: number, to: number): Set<string> {
  const first = new Map<string, number>();
  for (const r of v.lab.results)
    if (r.positive) first.set(r.patientId, Math.min(first.get(r.patientId) ?? Infinity, r.resultTick));
  return new Set([...first].filter(([, at]) => at >= from && at < to).map(([id]) => id));
}

export class WeekLog {
  readonly reports: WeekReport[] = [];
  private last: Snapshot | null = null;
  private pointScreening = false;

  /** Anota una hora de juego. Hay que llamarlo una vez por tick, con la vista de la planta de la misión. */
  record(v: SimView): void {
    this.last ??= snapshot(v, v.tick);
    for (const e of v.events) {
      if (e.type === 'action' && e.action.type === 'pointPrevalenceScreening') this.pointScreening = true;
      if (e.type === 'dialogOpened' && e.dialog.eventId === 'weeklyMeeting')
        this.close(v, e.dialog.id, e.dialog.openedTick);
    }
  }

  of(dialogId: string): WeekReport | undefined {
    return this.reports.find((r) => r.dialogId === dialogId);
  }

  private close(v: SimView, dialogId: string, tick: number): void {
    const prev = this.last!;
    const now = snapshot(v, prev.tick);
    const cases = newPatients(v, tick - TICKS_PER_WEEK, tick + 1);
    const before = newPatients(v, tick - 2 * TICKS_PER_WEEK, tick - TICKS_PER_WEEK).size;
    const acquired = new Set(
      v.surveillance.cases.filter((c) => c.acquired && cases.has(c.patientId)).map((c) => c.patientId),
    ).size;

    const by = this.measures(v, prev.tick);
    const ids: PracticeId[] = ['hands', 'precautions', 'coverage', 'broadAbx', 'cleaning', 'morale'];
    const practices = ids
      .map((id): PracticeRow => {
        const [a, b] = [prev.practices[id], now.practices[id]];
        return { id, before: a, now: b, verdict: verdictOf(id, a, b), by: by[id] };
      })
      // Sin una medida detrás, el cambio es azar. Las precauciones se ponen a mano, paciente a paciente.
      .filter((r) => r.by.length > 0 || (r.id === 'precautions' && ['better', 'worse'].includes(r.verdict)));

    const groups = new Map<SpendGroup, number>();
    for (const [item, euros] of Object.entries(now.byItem)) {
      const spent = euros - (prev.byItem[item] ?? 0);
      const group = GROUP_OF[item.split(':')[0]!] ?? 'other';
      if (spent > 0) groups.set(group, (groups.get(group) ?? 0) + spent);
    }

    const shift = (now.practices.coverage ?? 0) - (prev.practices.coverage ?? 0);
    const n = cases.size;
    this.reports.push({
      dialogId,
      week: weekOf(tick),
      cases: n,
      before,
      acquired,
      trend: trendOf(weekOf(tick), n, before, shift),
      deaths: now.died - prev.died,
      spent: now.spent - prev.spent,
      hours: now.hours - prev.hours,
      spending: [...groups]
        .map(([group, euros]) => ({ group, euros }))
        .sort((a, b) => b.euros - a.euros || a.group.localeCompare(b.group)),
      meters: {
        trust: now.meters.trust - prev.meters.trust,
        morale: now.meters.morale - prev.meters.morale,
        reputation: now.meters.reputation - prev.meters.reputation,
      },
      practices,
    });
    this.last = now;
    this.pointScreening = false;
  }

  /** Lo que ha estado en marcha esta semana para cada práctica. */
  private measures(v: SimView, since: number): Record<PracticeId, MeasureId[]> {
    const L = v.levers;
    const { screening } = v.lab;
    const focus = v.dialogs.resolved.findLast(
      (d) => d.eventId === 'weeklyMeeting' && d.resolvedTick >= since,
    );
    const list = (...all: [MeasureId, boolean][]) => all.filter(([, on]) => on).map(([id]) => id);
    return {
      hands: list(
        ['campaign', L.campaigns.some((c) => c.tick >= since)],
        ['audit', L.audit.active],
        ['meeting', focus?.option === 'handHygiene'],
      ),
      coverage: list(
        ['admissionScreening', screening.onAdmission],
        ['weeklyScreening', screening.weekly],
        ['pointPrevalence', this.pointScreening],
      ),
      precautions: [],
      broadAbx: list(['stewardship', L.stewardship.active], ['meeting', focus?.option === 'antibiotics']),
      cleaning: list(
        ['reinforcedCleaning', L.reinforcedCleaning],
        ['lamp', v.bedside.checks.some((c) => c.tick > since)],
      ),
      morale: list(['meeting', focus?.option === 'team']),
    };
  }
}
