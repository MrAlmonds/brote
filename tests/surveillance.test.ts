import { describe, expect, it } from 'vitest';
import {
  createSim,
  TICKS_PER_DAY,
  TICKS_PER_WEEK,
  type PathogenDef,
  type ScenarioDef,
  type Sim,
} from '../src/engine';
import { evaluateWeek, poissonUpperTail, rateWithCI, standardizedRatio } from '../src/engine/surveillance';
import { uciKpc } from '../src/scenarios';

const base = uciKpc.pathogens[0]!;
const withPathogen = (patch: (p: PathogenDef) => PathogenDef): ScenarioDef => ({
  ...uciKpc,
  pathogens: [patch(structuredClone(base))],
});
const highPrev = withPathogen((p) => ({ ...p, importPrevalence: 0.1 }));

function screenedRun(sc: ScenarioDef, seed: number, days = uciKpc.durationDays): Sim {
  const sim = createSim(sc, seed);
  sim.dispatch({ type: 'setWeeklyScreening', enabled: true });
  sim.run(days * TICKS_PER_DAY);
  return sim;
}

describe('denominadores', () => {
  it('los pacientes-día semanales suman el total', () => {
    const sim = screenedRun(uciKpc, 1);
    const weekly = sim.state.surveillance.weeklyPatientTicks;
    expect(weekly).toHaveLength(12);
    expect(weekly.reduce((a, b) => a + b, 0)).toBe(sim.state.stats.patientTicks);
    const view = sim.getView().surveillance;
    expect(view.weeks.reduce((a, w) => a + w.patientDays, 0)).toBeCloseTo(
      sim.state.stats.patientTicks / 24,
      6,
    );
  });
});

describe('casos de vigilancia', () => {
  it('salen solo de resultados positivos entregados y clasifican "adquirido" a partir de 48 h', () => {
    const sim = screenedRun(highPrev, 2);
    const view = sim.getView().surveillance;
    expect(view.cases.length).toBeGreaterThan(5);
    for (const c of view.cases) {
      const r = sim.state.lab.results.find(
        (x) => x.patientId === c.patientId && x.positive && x.takenTick === c.takenTick,
      );
      expect(r).toBeDefined();
      const admitted = sim.state.lab.known[c.patientId]!.admittedTick;
      expect(c.acquired).toBe(c.takenTick - admitted >= 48);
    }
    // Un portador por paciente y microorganismo.
    const carriers = view.cases.filter((c) => c.kind === 'carrier').map((c) => c.patientId);
    expect(new Set(carriers).size).toBe(carriers.length);
  });

  it('la incidencia semanal es casos / pacientes-día × 1.000 con IC exacto', () => {
    const sim = screenedRun(highPrev, 3);
    const view = sim.getView().surveillance;
    for (const w of view.weeks) {
      const expected = rateWithCI(w.acquisition.count, w.patientDays);
      expect(w.acquisition.rate).toBeCloseTo(expected.rate, 10);
      expect(w.acquisition.ci.upper).toBeCloseTo(expected.ci.upper, 10);
      expect(w.acquisition.count).toBeLessThanOrEqual(w.carriers.count);
    }
    const total = view.weeks.reduce((a, w) => a + w.acquisition.count, 0);
    expect(total).toBe(view.cases.filter((c) => c.acquired && c.kind === 'carrier').length);
  });

  it('la semana en curso se marca como parcial', () => {
    const sim = screenedRun(uciKpc, 4, 10);
    const weeks = sim.getView().surveillance.weeks;
    expect(weeks.map((w) => w.partial)).toEqual([false, true]);
  });
});

describe('SIR', () => {
  it('O/E con esperados = tasa de referencia × pacientes-día / 1.000', () => {
    const sim = screenedRun(highPrev, 5);
    const view = sim.getView().surveillance;
    const pd = sim.state.stats.patientTicks / 24;
    for (const m of ['acquisition', 'infection'] as const) {
      const E = (uciKpc.surveillance.referenceRates[m] * pd) / 1000;
      const O = view.cases.filter(
        (c) => c.acquired && c.kind === (m === 'acquisition' ? 'carrier' : 'infection'),
      ).length;
      const s = view.sir[m];
      expect(s.expected).toBeCloseTo(E, 10);
      expect(s.observed).toBe(O);
      expect(s.ci).toEqual(standardizedRatio(O, E).ci);
    }
  });
});

describe('funnel plot', () => {
  it('40 hospitales de referencia, deterministas por semilla e iguales con o sin intervenciones', () => {
    const a = createSim(uciKpc, 6);
    const b = createSim(uciKpc, 6);
    b.dispatch({ type: 'setAdmissionsOpen', open: false });
    b.run(20 * TICKS_PER_DAY);
    const c = createSim(uciKpc, 7);
    expect(a.state.surveillance.referenceHospitals).toHaveLength(40);
    expect(b.state.surveillance.referenceHospitals).toEqual(a.state.surveillance.referenceHospitals);
    expect(c.state.surveillance.referenceHospitals).not.toEqual(a.state.surveillance.referenceHospitals);
  });

  it('con heterogeneidad entre hospitales, algunos caen fuera del 95% pero la mayoría dentro', () => {
    let outside = 0,
      total = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const view = createSim(uciKpc, seed).getView().surveillance;
      for (const h of view.funnel.acquisition.hospitals) {
        total++;
        if (h.zone !== 'within') outside++;
      }
    }
    expect(outside / total).toBeGreaterThan(0.03);
    expect(outside / total).toBeLessThan(0.35);
  });

  it('las curvas de control rodean a la unidad y a los hospitales', () => {
    const view = screenedRun(highPrev, 8).getView().surveillance;
    const f = view.funnel.acquisition;
    const es = [f.unit.expected, ...f.hospitals.map((h) => h.expected)];
    expect(f.limits.expected[0]!).toBeLessThanOrEqual(Math.min(...es));
    expect(f.limits.expected.at(-1)!).toBeGreaterThanOrEqual(Math.max(...es));
    f.limits.expected.forEach((_, i) => {
      expect(f.limits.upper998[i]!).toBeGreaterThanOrEqual(f.limits.upper95[i]!);
      expect(f.limits.lower998[i]!).toBeLessThanOrEqual(f.limits.lower95[i]!);
    });
  });
});

describe('alertas', () => {
  it('umbral: con basal 0,12 casos/semana, 2 casos alertan y 1 no', () => {
    const rule = { method: 'threshold', metric: 'acquisition', alpha: 0.05, minCases: 2 } as const;
    expect(evaluateWeek(rule, 1, 0.12, 0).alert).toBe(false);
    const two = evaluateWeek(rule, 2, 0.12, 0);
    expect(two.alert).toBe(true);
    expect(two.statistic).toBeCloseTo(poissonUpperTail(2, 0.12), 12);
  });

  it('CUSUM: acumula, alerta al superar h y se reinicia', () => {
    const rule = { method: 'cusum', metric: 'acquisition', shiftRatio: 2, h: 1.5 } as const;
    const w1 = evaluateWeek(rule, 1, 0.12, 0);
    expect(w1.alert).toBe(false);
    expect(w1.cusum).toBeGreaterThan(0.7);
    const w2 = evaluateWeek(rule, 1, 0.12, w1.cusum);
    expect(w2.alert).toBe(true);
    expect(w2.cusum).toBe(0);
    // Semanas sin casos hacen bajar el acumulado hasta 0.
    let s = 1;
    for (let i = 0; i < 20; i++) s = evaluateWeek(rule, 0, 0.12, s).cusum;
    expect(s).toBe(0);
  });

  it('solo se evalúan al cerrar la semana y cuentan los casos informados esa semana', () => {
    for (const seed of [1, 2, 3, 4]) {
      const sim = createSim(highPrev, seed);
      sim.dispatch({ type: 'setWeeklyScreening', enabled: true });
      while (sim.state.status === 'running') {
        sim.step();
        for (const e of sim.state.events) {
          if (e.type !== 'alert') continue;
          expect((e.tick + 1) % TICKS_PER_WEEK).toBe(0);
          const from = e.alert.week * TICKS_PER_WEEK;
          const reported = sim
            .getView()
            .surveillance.cases.filter(
              (c) =>
                c.acquired &&
                c.kind === 'carrier' &&
                c.resultTick >= from &&
                c.resultTick < from + TICKS_PER_WEEK,
            ).length;
          expect(e.alert.observed).toBe(reported);
        }
      }
    }
  });

  it('hay falsas alarmas: semanas que alertan sin ninguna transmisión real en la unidad', () => {
    // Importados detectados tarde (> 48 h) y falsos positivos del cribado bastan para alertar.
    const noTransmission = withPathogen((p) => ({
      ...p,
      importPrevalence: 0.06,
      transmission: {
        ...p.transmission,
        handsToPatient: 0,
        environmentToPatientPerDay: 0,
        sinkToPatientPerDay: 0,
      },
    }));
    let falseAlerts = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const sim = createSim(noTransmission, seed);
      sim.dispatch({ type: 'setWeeklyScreening', enabled: true });
      sim.runToEnd();
      const a = sim.state.stats.acquisitions;
      expect(a.hands + a.environment + a.sink).toBe(0);
      falseAlerts += sim.state.surveillance.alerts.length;
    }
    expect(falseAlerts).toBeGreaterThan(0);
  });

  it('una regla inválida se rechaza y la válida reinicia el CUSUM', () => {
    const sim = createSim(uciKpc, 9);
    sim.dispatch({
      type: 'setAlertRule',
      rule: { method: 'cusum', metric: 'acquisition', shiftRatio: 0.5, h: 1 },
    });
    sim.step();
    expect(sim.state.events.some((e) => e.type === 'actionRejected')).toBe(true);
    expect(sim.state.surveillance.alertRule.method).toBe('threshold');
    sim.dispatch({
      type: 'setAlertRule',
      rule: { method: 'cusum', metric: 'infection', shiftRatio: 2, h: 2 },
    });
    sim.step();
    expect(sim.state.surveillance.alertRule).toEqual({
      method: 'cusum',
      metric: 'infection',
      shiftRatio: 2,
      h: 2,
    });
    expect(sim.state.surveillance.cusum).toBe(0);
  });

  it('la vista de vigilancia no filtra la verdad', () => {
    const view = screenedRun(highPrev, 10).getView();
    expect(JSON.stringify(view.surveillance)).not.toMatch(/strain|carriage|kpc-imp|"hands"/);
  });
});
