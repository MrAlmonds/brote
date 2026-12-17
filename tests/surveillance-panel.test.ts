import { describe, expect, it } from 'vitest';
import { createSim, TICKS_PER_DAY, type Alert, type ScenarioDef, type SimView } from '../src/engine';
import { uciKpc } from '../src/scenarios';
import {
  bedMap,
  caseRows,
  controlSeries,
  dailyBins,
  movingAverage,
  processIndicators,
  reportingLagDays,
  risingRun,
  situation,
  type ControlPoint,
} from '../src/ui/surveillance/derive';

const quiet: ScenarioDef = { ...uciKpc, events: [] };

/** Una unidad con cribado y unos días jugados, para tener resultados reales de laboratorio. */
function played(days = 40, screening = true): SimView {
  const sim = createSim(quiet, 11);
  if (screening) {
    sim.dispatch({ type: 'setAdmissionScreening', enabled: true });
    sim.dispatch({ type: 'setWeeklyScreening', enabled: true });
  }
  sim.run(days * TICKS_PER_DAY);
  return sim.getView();
}

describe('listado de casos', () => {
  const v = played();
  const rows = caseRows(v);

  it('hay una fila por caso conocido y salen del más reciente al más antiguo', () => {
    expect(rows.length).toBe(v.surveillance.cases.length);
    for (let i = 1; i < rows.length; i++)
      expect(rows[i - 1]!.resultTick).toBeGreaterThanOrEqual(rows[i]!.resultTick);
  });

  it('el origen sale de lo conocido: adquirido o importado', () => {
    for (const r of rows) {
      const c = v.surveillance.cases.find((x) => x.patientId === r.patientId && x.kind === r.kind)!;
      expect(r.origin).toBe(c.acquired ? 'acquired' : 'imported');
    }
  });

  it('el clon solo aparece cuando se ha tipado', () => {
    expect(rows.every((r) => r.clone === null)).toBe(true);
  });
});

describe('curva diaria', () => {
  it('reparte cada caso en el día de su muestra y no pierde ninguno dentro de la ventana', () => {
    const v = played();
    const rows = caseRows(v);
    const bins = dailyBins(rows, 0, v.day);
    const total = bins.reduce((s, b) => s + b.acquired + b.imported + b.infections, 0);
    const expected = rows.filter((r) => r.kind === 'carrier' || r.origin === 'acquired').length;
    expect(total).toBe(expected);
  });

  it('la media móvil usa una ventana que crece al principio', () => {
    const bins = [3, 0, 0, 0].map((acquired, i) => ({ day: i, acquired, imported: 0, infections: 0 }));
    expect(movingAverage(bins, 7)).toEqual([3, 1.5, 1, 0.75]);
  });

  it('el retraso del laboratorio es positivo cuando hay resultados', () => {
    const lag = reportingLagDays(played());
    expect(lag).not.toBeNull();
    expect(lag!).toBeGreaterThan(0);
  });
});

describe('gráfico de control', () => {
  const point = (rate: number, partial = false): ControlPoint => ({
    week: 0,
    observed: 1,
    expected: 1,
    patientDays: 80,
    rate,
    upper95: 10,
    upper998: 20,
    lower95: 0,
    zone: 'within',
    partial,
  });

  it('tres semanas completas seguidas por encima de la referencia son una tendencia', () => {
    expect(risingRun([point(5), point(6), point(7)], 4)).toBe(true);
    expect(risingRun([point(5), point(3), point(7)], 4)).toBe(false);
  });

  it('la semana en curso no cuenta para la tendencia', () => {
    expect(risingRun([point(5), point(6), point(7, true)], 4)).toBe(false);
  });

  it('los límites de la serie envuelven la referencia', () => {
    const v = played();
    const ref = v.surveillance.referenceRates.acquisition;
    for (const p of controlSeries(v)) {
      expect(p.upper95).toBeGreaterThanOrEqual(ref);
      expect(p.upper998).toBeGreaterThanOrEqual(p.upper95);
      expect(p.lower95).toBeLessThanOrEqual(ref);
    }
  });
});

describe('situación', () => {
  it('sin cribar nadie, la calma no tranquiliza: avisa de la cobertura y propone cribar', () => {
    const v = played(12, false);
    const s = situation(v, caseRows(v));
    expect(s.reasons.some((r) => r.id === 'lowCoverage')).toBe(true);
    expect(s.level).not.toBe('calm');
    expect(s.suggestions.some((x) => x.id === 'pointScreening')).toBe(true);
  });

  it('una alerta reciente es una señal y sugiere investigar', () => {
    const v = played(30);
    const alert: Alert = {
      id: 'AL001',
      tick: v.tick,
      week: 3,
      metric: 'acquisition',
      method: 'threshold',
      observed: 3,
      expected: 0.4,
      statistic: 0.01,
    };
    const withAlert: SimView = { ...v, surveillance: { ...v.surveillance, alerts: [alert] } };
    const s = situation(withAlert, caseRows(withAlert));
    expect(s.level).toBe('signal');
    expect(s.reasons[0]).toEqual({ id: 'alert', week: 4 });
    expect(s.suggestions.some((x) => x.id === 'investigate')).toBe(true);
  });

  it('con la investigación abierta no se vuelve a ofrecer', () => {
    const v = played(30);
    const alert: Alert = {
      id: 'AL001',
      tick: v.tick,
      week: 3,
      metric: 'acquisition',
      method: 'threshold',
      observed: 3,
      expected: 0.4,
      statistic: 0.01,
    };
    const open: SimView = {
      ...v,
      surveillance: { ...v.surveillance, alerts: [alert] },
      levers: { ...v.levers, investigationTick: v.tick },
    };
    expect(situation(open, caseRows(open)).suggestions.some((x) => x.id === 'investigate')).toBe(false);
  });
});

describe('indicadores de proceso y mapa de casos', () => {
  const v = played();

  it('la cobertura es la fracción de ingresados con algún resultado', () => {
    const p = processIndicators(v);
    expect(p.patients).toBe(v.beds.filter((b) => b.patient).length);
    expect(p.coverage).toBeCloseTo(p.patients > 0 ? p.covered / p.patients : 0);
    expect(p.hoursLeft).toBe(v.meters.pciHours);
  });

  it('el mapa dibuja las camas abiertas y marca las que nadie ha cribado', () => {
    const dots = bedMap(v, caseRows(v));
    expect(dots.length).toBe(v.beds.filter((b) => b.open).length);
    for (const d of dots) {
      if (!d.occupied) expect(d.mark).toBe('empty');
      else expect(d.mark).not.toBe('empty');
    }
  });

  it('el mapa no revela nada que no se conozca: sin cribado, ninguna cama sale negativa', () => {
    const blind = played(12, false);
    const dots = bedMap(blind, caseRows(blind));
    expect(dots.every((d) => d.mark !== 'negative')).toBe(true);
  });
});
