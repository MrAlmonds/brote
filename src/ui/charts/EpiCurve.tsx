import type { DetectedCase, SurveillanceMetric, WeekPoint } from '../../engine';
import { locale, t } from '../../app/i18n';
import { formatNumber } from '../format';
import { linearScale, niceTicks, round } from './scale';
import { Tip, useTip } from './Tip';

const W = 340;
const H = 180;
const M = { top: 12, right: 12, bottom: 30, left: 30 };
const TICKS_PER_WEEK = 24 * 7;
/** Adquiridos: naranja de «colonizado» en la planta. Importados: lavanda apagada. */
const COLOR = { acquired: '#d9541e', imported: '#8d88ab' } as const;

interface Props {
  cases: readonly DetectedCase[];
  weeks: readonly WeekPoint[];
  totalWeeks: number;
  metric: SurveillanceMetric;
  reference: number;
}

/**
 * Curva epidémica: casos conocidos por semana de toma de la muestra, adquiridos en la unidad e
 * importados (positivos en las primeras 48 h), con los adquiridos esperados por la tasa de referencia.
 */
export function EpiCurve({ cases, weeks, totalWeeks, metric, reference }: Props) {
  const loc = locale.value;
  const { tip, bind } = useTip();
  const kind = metric === 'infection' ? 'infection' : 'carrier';
  const rows = Array.from({ length: totalWeeks }, (_, w) => {
    const inWeek = cases.filter((c) => c.kind === kind && Math.floor(c.takenTick / TICKS_PER_WEEK) === w);
    const pd = weeks.find((x) => x.week === w)?.patientDays ?? 0;
    return {
      week: w,
      acquired: inWeek.filter((c) => c.acquired).length,
      imported: inWeek.filter((c) => !c.acquired).length,
      expected: (reference * pd) / 1000,
      shown: weeks.some((x) => x.week === w),
    };
  });
  const yAxis = niceTicks(
    Math.max(2, ...rows.map((r) => Math.max(r.acquired + r.imported, r.expected))),
    4,
    1,
  );
  const x = linearScale([-0.5, totalWeeks - 0.5], [M.left, W - M.right]);
  const y = linearScale([0, yAxis.max], [H - M.bottom, M.top]);
  const bw = Math.max(6, ((W - M.left - M.right) / totalWeeks) * 0.7);
  const title = t('ui.surveillance.epi.title', { metric: t(`ui.alerts.metric.${metric}`) });
  const n = (v: number, d = 1) => formatNumber(loc, v, d);
  const exp = rows.filter((r) => r.shown);

  return (
    <figure class="chart">
      <figcaption class="chart-title">{title}</figcaption>
      <ul class="legend-row">
        <li>
          <svg width="18" height="8" aria-hidden="true">
            <rect x="1" y="0" width="16" height="8" rx="2" fill={COLOR.acquired} />
          </svg>
          {t('ui.surveillance.epi.acquired')}
        </li>
        {kind === 'carrier' && (
          <li>
            <svg width="18" height="8" aria-hidden="true">
              <rect x="1" y="0" width="16" height="8" rx="2" fill={COLOR.imported} />
            </svg>
            {t('ui.surveillance.epi.imported')}
          </li>
        )}
        <li>
          <svg width="18" height="8" aria-hidden="true">
            <line x1="1" x2="17" y1="4" y2="4" class="epi-expected" />
          </svg>
          {t('ui.surveillance.epi.expected')}
        </li>
      </ul>
      <div class="chart-box">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title} class="chart-svg">
          {yAxis.ticks.map((v) => (
            <g key={v}>
              <line class="grid" x1={M.left} x2={W - M.right} y1={round(y(v))} y2={round(y(v))} />
              <text class="axis-label" x={M.left - 4} y={round(y(v)) + 3} text-anchor="end">
                {v}
              </text>
            </g>
          ))}
          {rows.map((r) => (
            <text
              key={r.week}
              class="axis-label"
              x={round(x(r.week))}
              y={H - M.bottom + 12}
              text-anchor="middle"
            >
              {r.week + 1}
            </text>
          ))}
          <text class="axis-title" x={(M.left + W - M.right) / 2} y={H - 3} text-anchor="middle">
            {t('ui.surveillance.weekly.axisX')}
          </text>
          <line class="baseline" x1={M.left} x2={W - M.right} y1={H - M.bottom} y2={H - M.bottom} />
          {rows.map((r) => {
            const cx = round(x(r.week));
            const y0 = y(0);
            const ya = y(r.acquired);
            const yi = y(r.acquired + (kind === 'carrier' ? r.imported : 0));
            const lines = [
              t('ui.surveillance.weekly.tipWeek', { week: r.week + 1 }),
              t('ui.surveillance.epi.tipAcquired', { count: r.acquired }),
              ...(kind === 'carrier' ? [t('ui.surveillance.epi.tipImported', { count: r.imported })] : []),
              t('ui.surveillance.epi.tipExpected', { value: n(r.expected) }),
            ];
            return (
              <g key={r.week} class="hit" {...(r.shown ? bind(cx, Math.min(yi, y0 - 10), lines) : {})}>
                <rect x={cx - 11} y={M.top} width={22} height={H - M.top - M.bottom} fill="transparent" />
                {r.acquired > 0 && (
                  <rect
                    x={cx - bw / 2}
                    y={round(ya)}
                    width={bw}
                    height={round(y0 - ya)}
                    rx={2}
                    fill={COLOR.acquired}
                  />
                )}
                {kind === 'carrier' && r.imported > 0 && (
                  <rect
                    x={cx - bw / 2}
                    y={round(yi)}
                    width={bw}
                    height={Math.max(0, round(ya - yi - 2))}
                    rx={2}
                    fill={COLOR.imported}
                  />
                )}
              </g>
            );
          })}
          {exp.map((r) => (
            <line
              key={`e${r.week}`}
              class="epi-expected"
              x1={round(x(r.week) - bw / 2 - 2)}
              x2={round(x(r.week) + bw / 2 + 2)}
              y1={round(y(r.expected))}
              y2={round(y(r.expected))}
            />
          ))}
        </svg>
        <Tip tip={tip} width={W} height={H} />
      </div>
      <p class="chart-caveat">{t('ui.surveillance.epi.caveat')}</p>
    </figure>
  );
}
