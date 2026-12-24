// Derivación de los datos del panel de vigilancia, como los trabaja un equipo de PCI de verdad:
// listado de casos, curva epidémica diaria, gráfico de control de tasas, indicadores de proceso y mapa de
// casos. Puro y sin textos: solo usa lo que expone la vista (lo conocido), nunca el estado real.

import { funnelLimit, funnelZone, TICKS_PER_DAY, TICKS_PER_WEEK } from '../../engine';
import type { Action, BedId, CleaningPoint, PatientId, SimView } from '../../engine';

/** Una fila del listado de casos (una línea del «line list» de un brote). */
export interface CaseRow {
  key: string;
  patientId: PatientId;
  bedId: BedId;
  takenTick: number;
  resultTick: number;
  kind: 'carrier' | 'infection';
  /** Adquirido en la unidad (muestra ≥ 48 h tras el ingreso) o presente al ingreso (importado). */
  origin: 'acquired' | 'imported';
  /** Clon según el tipado (null si no se ha tipado). */
  clone: string | null;
  /** Sigue ingresado. */
  present: boolean;
  /** Tiene precauciones de contacto ahora mismo. */
  precautions: boolean;
}

export function caseRows(v: SimView): CaseRow[] {
  const cloneOf = new Map<string, string>();
  for (const r of v.lab.typingResults)
    for (const [iso, label] of Object.entries(r.clusters)) cloneOf.set(iso, label);
  const bedOfPatient = new Map<PatientId, (typeof v.beds)[number]>();
  for (const b of v.beds) if (b.patient) bedOfPatient.set(b.patient.id, b);
  const rows: CaseRow[] = [];
  for (const c of v.surveillance.cases) {
    const res = v.lab.results.find(
      (x) => x.positive && x.patientId === c.patientId && x.takenTick === c.takenTick,
    );
    const current = bedOfPatient.get(c.patientId);
    rows.push({
      key: `${c.patientId}|${c.pathogen}|${c.kind}`,
      patientId: c.patientId,
      bedId: res?.bedId ?? current?.id ?? '',
      takenTick: c.takenTick,
      resultTick: c.resultTick,
      kind: c.kind,
      origin: c.acquired ? 'acquired' : 'imported',
      clone: res?.isolateId ? (cloneOf.get(res.isolateId) ?? null) : null,
      present: current !== undefined,
      precautions: current?.patient?.precautions.contact ?? false,
    });
  }
  return rows.sort((a, b) => b.resultTick - a.resultTick || a.key.localeCompare(b.key));
}

// ─── Curva epidémica diaria ───────────────────────────────────────────────────

export interface DayBin {
  day: number;
  acquired: number;
  imported: number;
  /** Infecciones adquiridas (cultivo clínico positivo pedido por infección). */
  infections: number;
}

/** Casos por día de toma de la muestra, de `fromDay` a `toDay` (ambos incluidos). */
export function dailyBins(rows: readonly CaseRow[], fromDay: number, toDay: number): DayBin[] {
  const bins: DayBin[] = [];
  for (let d = fromDay; d <= toDay; d++) bins.push({ day: d, acquired: 0, imported: 0, infections: 0 });
  for (const r of rows) {
    const bin = bins[Math.floor(r.takenTick / TICKS_PER_DAY) - fromDay];
    if (!bin) continue;
    if (r.kind === 'infection') {
      if (r.origin === 'acquired') bin.infections++;
    } else if (r.origin === 'acquired') bin.acquired++;
    else bin.imported++;
  }
  return bins;
}

/** Media móvil de 7 días de los casos adquiridos (la ventana crece al principio de la partida). */
export function movingAverage(bins: readonly DayBin[], window = 7): number[] {
  return bins.map((_, i) => {
    const slice = bins.slice(Math.max(0, i - window + 1), i + 1);
    return slice.reduce((s, b) => s + b.acquired, 0) / slice.length;
  });
}

/**
 * Retraso medio del laboratorio, en días, entre tomar una muestra y tener el resultado (últimos 14 días).
 * Sirve para saber cuántos días de la curva siguen incompletos: los casos de los últimos días todavía no han
 * llegado, y eso se parece mucho a un brote que remite.
 */
export function reportingLagDays(v: SimView): number | null {
  const since = v.tick - 14 * TICKS_PER_DAY;
  const recent = v.lab.results.filter((r) => r.resultTick >= since);
  if (recent.length === 0) return null;
  const mean = recent.reduce((s, r) => s + (r.resultTick - r.takenTick), 0) / recent.length / TICKS_PER_DAY;
  return Math.round(mean * 10) / 10;
}

// ─── Gráfico de control (u-chart) de la tasa semanal ─────────────────────────

export interface ControlPoint {
  week: number;
  observed: number;
  expected: number;
  patientDays: number;
  /** Adquisiciones por 1.000 pacientes-día. */
  rate: number;
  upper95: number;
  upper998: number;
  lower95: number;
  zone: ReturnType<typeof funnelZone>;
  partial: boolean;
}

export function controlSeries(v: SimView): ControlPoint[] {
  const ref = v.surveillance.referenceRates.acquisition;
  const out: ControlPoint[] = [];
  for (const w of v.surveillance.weeks) {
    if (w.patientDays <= 0) continue;
    const expected = (ref * w.patientDays) / 1000;
    const observed = w.acquisition.count;
    out.push({
      week: w.week,
      observed,
      expected,
      patientDays: w.patientDays,
      rate: (observed / w.patientDays) * 1000,
      upper95: ref * funnelLimit(expected, 0.975),
      upper998: ref * funnelLimit(expected, 0.999),
      lower95: ref * funnelLimit(expected, 0.025),
      zone: funnelZone(observed, expected),
      partial: w.partial,
    });
  }
  return out;
}

/** Tres semanas completas seguidas por encima de la línea central: una tendencia aunque ninguna sea «significativa». */
export function risingRun(points: readonly ControlPoint[], ref: number, length = 3): boolean {
  const done = points.filter((p) => !p.partial);
  if (done.length < length) return false;
  return done.slice(-length).every((p) => p.rate > ref);
}

// ─── Indicadores de proceso ───────────────────────────────────────────────────

export interface ProcessIndicators {
  patients: number;
  /** Pacientes con un resultado (positivo o negativo) conocido. */
  covered: number;
  coverage: number;
  /** Retraso medio del laboratorio (días) o null si aún no hay resultados. */
  lagDays: number | null;
  pending: number;
  held: number;
  outage: boolean;
  hoursLeft: number;
}

export function processIndicators(v: SimView): ProcessIndicators {
  const patients = v.beds.flatMap((b) => (b.patient ? [b.patient] : []));
  const covered = patients.filter((p) => Object.values(p.known).some((k) => k !== 'unknown')).length;
  return {
    patients: patients.length,
    covered,
    coverage: patients.length > 0 ? covered / patients.length : 0,
    lagDays: reportingLagDays(v),
    pending: v.lab.pendingSamples,
    held: v.lab.heldSamples.weekend + v.lab.heldSamples.capacity,
    outage: v.activeEffects.some((e) => e.kind === 'labDelay'),
    hoursLeft: v.meters.pciHours,
  };
}

// ─── A pie de cama ────────────────────────────────────────────────────────────

export interface CleaningCheckPoint {
  tick: number;
  bedId: BedId;
  /** Parte de los puntos que estaban limpios (0–1). */
  share: number;
  /** Media de las últimas comprobaciones, esta incluida. */
  mean: number;
}

/** Comprobaciones con la linterna, en orden, con la media de las seis últimas (sus puntos juntos). */
export function cleaningChecks(v: SimView, window = 6): CleaningCheckPoint[] {
  const { checks } = v.bedside;
  return checks.map((c, i) => {
    const near = checks.slice(Math.max(0, i - window + 1), i + 1);
    const of = near.reduce((n, x) => n + x.of, 0);
    const missed = near.reduce((n, x) => n + x.missed.length, 0);
    return { tick: c.tick, bedId: c.bedId, share: 1 - c.missed.length / c.of, mean: 1 - missed / of };
  });
}

/** Puntos que más se han encontrado sin limpiar (los que nunca han fallado no salen). */
export function forgottenPoints(v: SimView, top = 5): { point: CleaningPoint; missed: number; of: number }[] {
  const { checks } = v.bedside;
  const count = new Map<CleaningPoint, number>();
  for (const c of checks) for (const p of c.missed) count.set(p, (count.get(p) ?? 0) + 1);
  return [...count]
    .map(([point, missed]) => ({ point, missed, of: checks.length }))
    .sort((a, b) => b.missed - a.missed || a.point.localeCompare(b.point))
    .slice(0, top);
}

// ─── Situación: qué se ve y qué se puede hacer ───────────────────────────────

export type Level = 'calm' | 'watch' | 'signal';

export type Reason =
  | { id: 'alert'; week: number }
  | { id: 'clusterTyped'; clone: string; count: number }
  | { id: 'clusterSuspected'; count: number; days: number }
  | { id: 'rising' }
  | { id: 'lowCoverage'; percent: number }
  | { id: 'labDelay'; days: number }
  | { id: 'calm' };

export type SuggestionId = 'investigate' | 'typing' | 'pointScreening' | 'weeklyScreening' | 'recallLot';

export interface Suggestion {
  id: SuggestionId;
  action: Action;
}

export interface Situation {
  level: Level;
  reasons: Reason[];
  suggestions: Suggestion[];
}

/** Ventana (días) para considerar que dos casos adquiridos forman un posible agregado. */
export const CLUSTER_DAYS = 14;
/** Por debajo de esta cobertura de cribado, la ausencia de casos no tranquiliza. */
export const MIN_COVERAGE = 0.4;

export function situation(v: SimView, rows: readonly CaseRow[]): Situation {
  const reasons: Reason[] = [];
  let level: Level = 'calm';
  const raise = (l: Level) => {
    if (l === 'signal' || (l === 'watch' && level === 'calm')) level = l;
  };
  const recentAlert = v.surveillance.alerts.filter((a) => a.tick >= v.tick - 7 * TICKS_PER_DAY).at(-1);
  if (recentAlert) {
    reasons.push({ id: 'alert', week: recentAlert.week + 1 });
    raise('signal');
  }

  const since = v.tick - CLUSTER_DAYS * TICKS_PER_DAY;
  const recent = rows.filter((r) => r.takenTick >= since && r.kind === 'carrier');
  // Un clon con ≥2 pacientes distintos entre los casos recientes: confirmado por tipado.
  const byClone = new Map<string, Set<PatientId>>();
  for (const r of recent) {
    if (!r.clone) continue;
    const set = byClone.get(r.clone) ?? new Set<PatientId>();
    set.add(r.patientId);
    byClone.set(r.clone, set);
  }
  const typed = [...byClone.entries()]
    .filter(([, s]) => s.size >= 2)
    .sort((a, b) => b[1].size - a[1].size)[0];
  const acquiredRecent = new Set(recent.filter((r) => r.origin === 'acquired').map((r) => r.patientId));
  if (typed) {
    reasons.push({ id: 'clusterTyped', clone: typed[0], count: typed[1].size });
    raise('signal');
  } else if (acquiredRecent.size >= 2) {
    reasons.push({ id: 'clusterSuspected', count: acquiredRecent.size, days: CLUSTER_DAYS });
    raise('signal');
  }

  if (risingRun(controlSeries(v), v.surveillance.referenceRates.acquisition)) {
    reasons.push({ id: 'rising' });
    raise('watch');
  }

  const p = processIndicators(v);
  if (p.patients >= 3 && p.coverage < MIN_COVERAGE) {
    reasons.push({ id: 'lowCoverage', percent: Math.round(p.coverage * 100) });
    raise('watch');
  }
  if (p.outage || (p.lagDays !== null && p.lagDays >= 3)) {
    reasons.push({ id: 'labDelay', days: p.lagDays ?? 0 });
    raise('watch');
  }
  if (reasons.length === 0) reasons.push({ id: 'calm' });

  const suggestions: Suggestion[] = [];
  const typedIds = new Set(v.lab.typingResults.flatMap((r) => r.isolateIds));
  for (const t of v.lab.typingPending) for (const id of t.isolateIds) typedIds.add(id);
  const untyped = v.lab.isolates.filter((i) => !typedIds.has(i.id)).map((i) => i.id);
  const hasCluster = reasons.some(
    (r) => r.id === 'clusterSuspected' || r.id === 'clusterTyped' || r.id === 'alert',
  );
  const blind = reasons.some((r) => r.id === 'lowCoverage');
  if (hasCluster && untyped.length >= 2)
    suggestions.push({ id: 'typing', action: { type: 'requestTyping', isolateIds: untyped } });
  if (hasCluster && v.levers.investigationTick === null)
    suggestions.push({ id: 'investigate', action: { type: 'startInvestigation' } });
  if (hasCluster || blind)
    suggestions.push({ id: 'pointScreening', action: { type: 'pointPrevalenceScreening' } });
  if (blind && !v.lab.screening.weekly)
    suggestions.push({ id: 'weeklyScreening', action: { type: 'setWeeklyScreening', enabled: true } });
  // Un control biológico positivo con pacientes ya operados no espera: hay que trazar el lote.
  const badLot = v.sterilization?.lots.find((l) => l.state === 'failed' && (l.exposed ?? 0) > 0);
  if (badLot) suggestions.push({ id: 'recallLot', action: { type: 'recallLot', lotId: badLot.id } });
  return { level, reasons, suggestions };
}

// ─── Mapa de casos ────────────────────────────────────────────────────────────

export type BedMark = 'empty' | 'acquired' | 'imported' | 'negative' | 'unscreened';

export interface BedDot {
  id: BedId;
  roomId: string;
  x: number;
  y: number;
  mark: BedMark;
  /** Casos conocidos con muestra en esta cama en los últimos 28 días (de cualquier ocupante). */
  cases: number;
  occupied: boolean;
}

export function bedMap(v: SimView, rows: readonly CaseRow[]): BedDot[] {
  const since = v.tick - 28 * TICKS_PER_DAY;
  const perBed = new Map<BedId, number>();
  for (const r of rows)
    if (r.takenTick >= since && r.bedId) perBed.set(r.bedId, (perBed.get(r.bedId) ?? 0) + 1);
  const caseOf = new Map<PatientId, CaseRow>();
  for (const r of rows) {
    const prev = caseOf.get(r.patientId);
    // Si hay un caso adquirido y uno importado del mismo paciente, manda el adquirido.
    if (!prev || (prev.origin === 'imported' && r.origin === 'acquired')) caseOf.set(r.patientId, r);
  }
  return v.beds
    .filter((b) => b.open)
    .map((b) => {
      const p = b.patient;
      let mark: BedMark = 'empty';
      if (p) {
        const c = caseOf.get(p.id);
        if (c) mark = c.origin;
        else if (Object.values(p.known).some((k) => k === 'negative')) mark = 'negative';
        else mark = 'unscreened';
      }
      return {
        id: b.id,
        roomId: b.roomId,
        x: b.x,
        y: b.y,
        mark,
        cases: perBed.get(b.id) ?? 0,
        occupied: p !== null,
      };
    });
}

/** Semana (de juego) en la que estamos, para etiquetar los gráficos. */
export const weekNow = (v: SimView): number => Math.floor(v.tick / TICKS_PER_WEEK);
