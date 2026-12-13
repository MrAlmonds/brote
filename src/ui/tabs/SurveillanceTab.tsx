import { signal } from '@preact/signals';
import type { SimView, SurveillanceMetric } from '../../engine';
import { locale, t } from '../../app/i18n';
import { getSession } from '../../app/store';
import { formatNumber } from '../format';
import { acquisitionGrid, readSir } from '../charts/data';
import { FunnelChart } from '../charts/FunnelChart';
import { HeatMap } from '../charts/HeatMap';
import { WeeklyChart } from '../charts/WeeklyChart';
import { EpiCurve } from '../charts/EpiCurve';
import { ICON } from '../glyphs';

const METRICS: readonly SurveillanceMetric[] = ['acquisition', 'infection'];
/** Lectura del SIR cuando aún se espera menos de un caso. */
const TOO_FEW = 'tooFew';
/** Indicador elegido: se conserva al cambiar de pestaña. */
const metric = signal<SurveillanceMetric>('acquisition');

/** Panel de vigilancia: solo lo que ha informado el laboratorio, nunca el estado real. */
export function SurveillanceTab({ view: v }: { view: SimView }) {
  const loc = locale.value;
  const s = v.surveillance;
  const m = metric.value;
  const scenario = getSession().sim.scenario;
  const totalWeeks = Math.ceil(scenario.durationDays / 7);
  const patients = v.beds.flatMap((b) => (b.patient ? [b.patient] : []));
  // Con cribado vigente: un frotis negativo de los últimos días o un positivo conocido.
  const screened = patients.filter(
    (p) =>
      Object.values(p.negativeTakenTick).some((x) => x !== null) ||
      Object.values(p.known).some((k) => k === 'colonized' || k === 'infected'),
  ).length;
  const positives = patients.filter((p) =>
    Object.values(p.known).some((k) => k === 'colonized' || k === 'infected'),
  ).length;
  const grid = acquisitionGrid(
    s.cases,
    v.lab.results,
    v.beds.map((b) => b.id),
    totalWeeks,
  );
  const n = (x: number, d = 2) => formatNumber(loc, x, d);

  return (
    <div class="surveillance-tab">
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
              <span class={`tile-reading reading-${reading}`}>{t(`ui.surveillance.sirTile.${reading}`)}</span>
            </div>
          );
        })}
        <div class="tile">
          <span class="tile-label">{t('ui.surveillance.tiles.positives')}</span>
          <strong class="tile-value">{positives}</strong>
        </div>
        <div class="tile">
          <span class="tile-label">{t('ui.surveillance.tiles.screened')}</span>
          <strong class="tile-value">{`${screened}/${patients.length}`}</strong>
        </div>
      </div>

      <EpiCurve
        cases={s.cases}
        weeks={s.weeks}
        totalWeeks={totalWeeks}
        metric={m}
        reference={s.referenceRates[m]}
      />
      <WeeklyChart
        weeks={s.weeks}
        totalWeeks={totalWeeks}
        metric={m}
        reference={s.referenceRates[m]}
        alerts={s.alerts}
      />
      <FunnelChart funnel={s.funnel[m]} />
      <HeatMap grid={grid} />
    </div>
  );
}
