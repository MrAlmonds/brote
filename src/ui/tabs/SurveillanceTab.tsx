import { signal } from '@preact/signals';
import type { SimView, SurveillanceMetric } from '../../engine';
import { locale, t } from '../../app/i18n';
import { getSession } from '../../app/store';
import { formatNumber } from '../format';
import { acquisitionGrid, readSir } from '../charts/data';
import { FunnelChart } from '../charts/FunnelChart';
import { HeatMap } from '../charts/HeatMap';
import { ICON } from '../glyphs';
import { BedsideChecks } from '../surveillance/BedsideChecks';
import { CaseList } from '../surveillance/CaseList';
import { CaseMap } from '../surveillance/CaseMap';
import { ControlChart } from '../surveillance/ControlChart';
import { DailyCurve } from '../surveillance/DailyCurve';
import { ProcessTiles } from '../surveillance/ProcessTiles';
import { SituationBanner } from '../surveillance/SituationBanner';
import { caseRows, processIndicators, situation } from '../surveillance/derive';
import { More } from '../Disclosure';
import { WeekHistory } from '../WeekReport';

const METRICS: readonly SurveillanceMetric[] = ['acquisition', 'infection'];
/** Lectura del SIR cuando aún se espera menos de un caso. */
const TOO_FEW = 'tooFew';
/** Indicador elegido para la comparación con otros hospitales: se conserva al cambiar de pestaña. */
const metric = signal<SurveillanceMetric>('acquisition');

/**
 * Panel de vigilancia, como lo trabaja un equipo de PCI: primero la situación y qué hacer, luego la calidad de
 * la propia vigilancia (cobertura, laboratorio), y después las herramientas de análisis (listado de casos, curva
 * epidémica diaria, gráfico de control y mapa de casos). La comparación con otros hospitales queda al final.
 * Solo usa lo que ha informado el laboratorio, nunca el estado real.
 */
export function SurveillanceTab({ view: v }: { view: SimView }) {
  const loc = locale.value;
  const s = v.surveillance;
  const m = metric.value;
  const scenario = getSession().sim.scenario;
  const totalWeeks = Math.ceil(scenario.durationDays / 7);
  const rows = caseRows(v);
  const sit = situation(v, rows);
  const proc = processIndicators(v);
  const grid = acquisitionGrid(
    s.cases,
    v.lab.results,
    v.beds.map((b) => b.id),
    totalWeeks,
  );
  const n = (x: number, d = 2) => formatNumber(loc, x, d);

  return (
    <div class="surveillance-tab">
      <SituationBanner view={v} sit={sit} />
      <ProcessTiles p={proc} />
      <BedsideChecks view={v} />
      <WeekHistory />
      <CaseList rows={rows} />
      <DailyCurve view={v} rows={rows} />
      <ControlChart view={v} />
      <CaseMap view={v} rows={rows} />

      <details class="benchmark">
        <summary>{t('ui.surv.benchmark.title')}</summary>
        <More label={t('ui.info.howRead')}>
          <p class="muted small">{t('ui.surv.benchmark.hint')}</p>
        </More>
        <div class="segmented" role="radiogroup" aria-label={t('ui.surveillance.indicator')}>
          {METRICS.map((id) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={m === id}
              class="seg"
              onClick={() => (metric.value = id)}
            >
              {t(`ui.alerts.metric.${id}`)}
            </button>
          ))}
        </div>
        <div class="tiles">
          {METRICS.map((id) => {
            const r = s.sir[id];
            // Con menos de un caso esperado, un intervalo que incluye el 1 no dice nada todavía; un exceso claro sí.
            const sir = readSir(r.ratio, r.ci.lower, r.ci.upper);
            const reading = r.expected < 1 && sir !== 'above' ? TOO_FEW : sir;
            return (
              <div key={id} class={`tile${id === m ? ' tile-active' : ''}`}>
                <span class="tile-label">
                  {t('ui.surveillance.sirTile.title', { metric: t(`ui.alerts.metric.${id}`) })}
                </span>
                <strong class="tile-value">{Number.isFinite(r.ratio) ? n(r.ratio) : ICON.dash}</strong>
                {Number.isFinite(r.ratio) && (
                  <span class="tile-sub">
                    {t('ui.surveillance.sirTile.ci', { low: n(r.ci.lower), high: n(r.ci.upper) })}
                  </span>
                )}
                <span class="tile-sub">
                  {t('ui.surveillance.sirTile.obsExp', { observed: r.observed, expected: n(r.expected, 1) })}
                </span>
                <span class={`tile-reading reading-${reading}`}>
                  {t(`ui.surveillance.sirTile.${reading}`)}
                </span>
              </div>
            );
          })}
        </div>
        <FunnelChart funnel={s.funnel[m]} />
        <HeatMap grid={grid} />
      </details>
    </div>
  );
}
