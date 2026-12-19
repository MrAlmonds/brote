import type { SimView } from '../../engine';
import { TICKS_PER_DAY } from '../../engine';
import { locale, t } from '../../app/i18n';
import { formatNumber } from '../format';
import { linePath, linearScale, niceTicks, round } from '../charts/scale';
import { Tip, useTip } from '../charts/Tip';
import { dailyBins, movingAverage, reportingLagDays, type CaseRow } from './derive';
import { More } from '../Disclosure';

const W = 340;
const H = 190;
const M = { top: 14, right: 10, bottom: 30, left: 28 };
const DAYS = 42;
const COLOR = { acquired: '#d9541e', imported: '#8d88ab', average: '#2e2b45' } as const;

/**
 * Curva epidémica diaria de los últimos 42 días: casos por día de toma de la muestra, adquiridos frente a
 * importados, con la media móvil de 7 días y las alertas. Los últimos días se dibujan rayados: los
 * resultados todavía no han llegado y la curva parece bajar aunque no lo haga («retraso de notificación»).
 */
export function DailyCurve({ view: v, rows }: { view: SimView; rows: readonly CaseRow[] }) {
  const loc = locale.value;
  const { tip, bind } = useTip();
  const toDay = v.day;
  const fromDay = Math.max(0, toDay - DAYS + 1);
  const bins = dailyBins(rows, fromDay, toDay);
  const avg = movingAverage(bins);
  const lag = reportingLagDays(v);
  const incomplete = lag === null ? 0 : Math.min(bins.length, Math.ceil(lag));
  const top = Math.max(...bins.map((b) => b.acquired + b.imported + b.infections), 2);
  const yAxis = niceTicks(top, 4, 1);
  const x = linearScale([fromDay - 0.5, toDay + 0.5], [M.left, W - M.right]);
  const y = linearScale([0, yAxis.max], [H - M.bottom, M.top]);
  const bw = Math.max(2.5, ((W - M.left - M.right) / bins.length) * 0.78);
  const alerts = v.surveillance.alerts.filter((a) => Math.floor(a.tick / TICKS_PER_DAY) >= fromDay);
  const title = t('ui.surv.curve.title');
  const xTicks = bins.filter((b) => (b.day - fromDay) % 7 === (bins.length - 1) % 7 || b.day === toDay);

  return (
    <figure class="chart">
      <figcaption class="chart-title">{title}</figcaption>
      <ul class="legend-row">
        <li>
          <svg width="18" height="8" aria-hidden="true">
            <rect x="1" y="0" width="16" height="8" rx="2" fill={COLOR.acquired} />
          </svg>
          {t('ui.surv.curve.acquired')}
        </li>
        <li>
          <svg width="18" height="8" aria-hidden="true">
            <rect x="1" y="0" width="16" height="8" rx="2" fill={COLOR.imported} />
          </svg>
          {t('ui.surv.curve.imported')}
        </li>
        <li>
          <svg width="18" height="8" aria-hidden="true">
            <line x1="1" x2="17" y1="4" y2="4" stroke={COLOR.average} stroke-width="2" />
          </svg>
          {t('ui.surv.curve.average')}
        </li>
      </ul>
      <div class="chart-box">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title} class="chart-svg">
          <defs>
            <pattern
              id="lagHatch"
              width="5"
              height="5"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <rect width="5" height="5" fill="#ece9f7" />
              <line x1="0" y1="0" x2="0" y2="5" stroke="#b9b4d6" stroke-width="2" />
            </pattern>
          </defs>
          {yAxis.ticks.map((val) => (
            <g key={val}>
              <line class="grid" x1={M.left} x2={W - M.right} y1={round(y(val))} y2={round(y(val))} />
              <text class="axis-label" x={M.left - 4} y={round(y(val)) + 3} text-anchor="end">
                {val}
              </text>
            </g>
          ))}
          {incomplete > 0 && (
            <g>
              <rect
                x={round(x(toDay - incomplete + 0.5))}
                y={M.top}
                width={round(x(toDay + 0.5) - x(toDay - incomplete + 0.5))}
                height={H - M.top - M.bottom}
                fill="url(#lagHatch)"
                opacity="0.9"
              />
              <text class="axis-label" x={round(x(toDay + 0.5)) - 3} y={M.top + 9} text-anchor="end">
                {t('ui.surv.curve.incomplete')}
              </text>
            </g>
          )}
          <line class="baseline" x1={M.left} x2={W - M.right} y1={H - M.bottom} y2={H - M.bottom} />
          {xTicks.map((b) => (
            <text
              key={b.day}
              class="axis-label"
              x={round(x(b.day))}
              y={H - M.bottom + 12}
              text-anchor="middle"
            >
              {b.day + 1}
            </text>
          ))}
          <text class="axis-title" x={(M.left + W - M.right) / 2} y={H - 3} text-anchor="middle">
            {t('ui.surv.curve.axisX')}
          </text>
          {bins.map((b) => {
            const cx = round(x(b.day));
            const y0 = y(0);
            const ya = y(b.acquired);
            const yi = y(b.acquired + b.imported);
            const lines = [
              t('ui.surv.curve.tipDay', { day: b.day + 1 }),
              t('ui.surv.curve.tipAcquired', { count: b.acquired }),
              t('ui.surv.curve.tipImported', { count: b.imported }),
              ...(b.infections > 0 ? [t('ui.surv.curve.tipInfections', { count: b.infections })] : []),
            ];
            return (
              <g key={b.day} class="hit" {...bind(cx, Math.min(yi, y0 - 10), lines)}>
                <rect x={cx - bw} y={M.top} width={bw * 2} height={H - M.top - M.bottom} fill="transparent" />
                {b.acquired > 0 && (
                  <rect
                    x={cx - bw / 2}
                    y={round(ya)}
                    width={bw}
                    height={round(y0 - ya)}
                    rx={1.5}
                    fill={COLOR.acquired}
                  />
                )}
                {b.imported > 0 && (
                  <rect
                    x={cx - bw / 2}
                    y={round(yi)}
                    width={bw}
                    height={Math.max(0, round(ya - yi - 1))}
                    rx={1.5}
                    fill={COLOR.imported}
                  />
                )}
                {b.infections > 0 && (
                  <path
                    d={`M${cx - 3.5},${round(yi - 4)}h7l-3.5,-6z`}
                    fill="none"
                    stroke={COLOR.acquired}
                    stroke-width="1.6"
                  />
                )}
              </g>
            );
          })}
          <path
            d={linePath(bins.map((b, i) => [x(b.day), y(avg[i]!)] as const))}
            fill="none"
            stroke={COLOR.average}
            stroke-width="2"
            stroke-linejoin="round"
          />
          {alerts.map((a) => {
            const ax = round(x(Math.floor(a.tick / TICKS_PER_DAY)));
            return (
              <g key={a.id}>
                <line class="alert-mark" x1={ax} x2={ax} y1={M.top} y2={H - M.bottom} />
                <text class="axis-label" x={ax} y={M.top - 3} text-anchor="middle">
                  ⚠
                </text>
              </g>
            );
          })}
        </svg>
        <Tip tip={tip} width={W} height={H} />
      </div>
      <More label={t('ui.info.howRead')}>
        <p class="chart-caveat">
          {lag === null
            ? t('ui.surv.curve.caveatNoLag')
            : t('ui.surv.curve.caveat', { days: formatNumber(loc, lag, 1) })}
        </p>
      </More>
    </figure>
  );
}
