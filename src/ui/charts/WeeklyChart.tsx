import type { Alert, SurveillanceMetric, WeekPoint } from '../../engine';
import { locale, t } from '../../app/i18n';
import { formatNumber } from '../format';
import { linearScale, niceTicks, round } from './scale';
import { Tip, useTip } from './Tip';

const W = 340;
const H = 190;
const M = { top: 14, right: 12, bottom: 30, left: 40 };
const MIN_PD_FOR_SCALE = 20;

interface Props {
  weeks: readonly WeekPoint[];
  totalWeeks: number;
  metric: SurveillanceMetric;
  reference: number;
  alerts: readonly Alert[];
}

/** Incidencia semanal (por 1.000 pacientes-día) con IC 95% exacto y la tasa de referencia. */
export function WeeklyChart({ weeks, totalWeeks, metric, reference, alerts }: Props) {
  const loc = locale.value;
  const { tip, bind } = useTip();
  const data = weeks.filter((w) => w.patientDays > 0);
  const metricName = t(`ui.alerts.metric.${metric}`);
  const title = t('ui.surveillance.weekly.title', { metric: metricName });
  // Con pocos pacientes-día (semana recién empezada) la tasa y su IC se disparan: el eje se ajusta a las
  // semanas con exposición suficiente y lo que se sale se recorta con una flecha.
  const stable = data.filter((w) => w.patientDays >= MIN_PD_FOR_SCALE).map((w) => w[metric].rate);
  const top = Math.max(reference * 6, ...stable.map((r) => r * 1.25), 1);
  const yAxis = niceTicks(top, 4);
  const x = linearScale([-0.5, totalWeeks - 0.5], [M.left, W - M.right]);
  const y = linearScale([0, yAxis.max], [H - M.bottom, M.top]);
  const alertWeeks = new Set(alerts.filter((a) => a.metric === metric).map((a) => a.week));
  const n = (v: number, d = 1) => formatNumber(loc, v, d);

  return (
    <figure class="chart">
      <figcaption class="chart-title">{title}</figcaption>
      <div class="chart-box">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title}>
          {yAxis.ticks.map((v) => (
            <g key={v}>
              <line class="grid" x1={M.left} x2={W - M.right} y1={round(y(v))} y2={round(y(v))} />
              <text class="axis-label" x={M.left - 4} y={round(y(v)) + 3} text-anchor="end">
                {n(v, v % 1 ? 1 : 0)}
              </text>
            </g>
          ))}
          {Array.from({ length: totalWeeks }, (_, w) => (
            <text key={w} class="axis-label" x={round(x(w))} y={H - M.bottom + 12} text-anchor="middle">
              {w + 1}
            </text>
          ))}
          <text class="axis-title" x={(M.left + W - M.right) / 2} y={H - 3} text-anchor="middle">
            {t('ui.surveillance.weekly.axisX')}
          </text>
          <text
            class="axis-title"
            transform={`translate(8 ${(M.top + H - M.bottom) / 2}) rotate(-90)`}
            text-anchor="middle"
          >
            {t('ui.surveillance.weekly.axisY')}
          </text>
          <line class="baseline" x1={M.left} x2={W - M.right} y1={H - M.bottom} y2={H - M.bottom} />

          <line
            class="reference"
            x1={M.left}
            x2={W - M.right}
            y1={round(y(reference))}
            y2={round(y(reference))}
          />
          <text class="ref-label" x={W - M.right} y={round(y(reference)) - 4} text-anchor="end">
            {t('ui.surveillance.weekly.reference')}
          </text>

          {[...alertWeeks].map((w) => (
            <path
              key={`a${w}`}
              class="alert-mark"
              d={`M${round(x(w))},${M.top - 2}l-4,-7h8z`}
              aria-hidden="true"
            />
          ))}

          {data.map((w) => {
            const r = w[metric];
            const cx = round(x(w.week));
            const cy = round(y(Math.min(r.rate, yAxis.max)));
            const clipped = r.ci.upper > yAxis.max;
            const lines = [
              t('ui.surveillance.weekly.tipWeek', { week: w.week + 1 }),
              t('ui.surveillance.weekly.tipCases', { count: r.count }),
              t('ui.surveillance.weekly.tipPd', { value: n(w.patientDays, 0) }),
              t('ui.surveillance.weekly.tipRate', {
                value: n(r.rate),
                low: n(r.ci.lower),
                high: n(r.ci.upper),
              }),
              ...(alertWeeks.has(w.week) ? [t('ui.surveillance.weekly.alert')] : []),
              ...(w.partial ? [t('ui.surveillance.weekly.tipPartial')] : []),
            ];
            return (
              <g key={w.week} class="hit" {...bind(cx, cy, lines)}>
                <rect x={cx - 11} y={M.top} width={22} height={H - M.top - M.bottom} fill="transparent" />
                <line
                  class="ci"
                  x1={cx}
                  x2={cx}
                  y1={round(y(Math.min(r.ci.upper, yAxis.max)))}
                  y2={round(y(r.ci.lower))}
                />
                {clipped && <path class="ci-clip" d={`M${cx - 4},${M.top + 4}l4,-5l4,5`} />}
                <circle class={`point${w.partial ? ' partial' : ''}`} cx={cx} cy={cy} r={4.5} />
              </g>
            );
          })}
        </svg>
        <Tip tip={tip} width={W} height={H} />
      </div>
      <p class="chart-caveat">
        {data.length === 0 ? t('ui.surveillance.weekly.empty') : t('ui.surveillance.weekly.caveat')}
      </p>
      {data.length > 0 && (
        <details class="chart-table">
          <summary>{t('ui.surveillance.table.show')}</summary>
          <table>
            <thead>
              <tr>
                <th scope="col">{t('ui.surveillance.table.week')}</th>
                <th scope="col">{t('ui.surveillance.table.cases')}</th>
                <th scope="col">{t('ui.surveillance.table.patientDays')}</th>
                <th scope="col">{t('ui.surveillance.table.rate')}</th>
                <th scope="col">{t('ui.surveillance.table.ci')}</th>
              </tr>
            </thead>
            <tbody>
              {data.map((w) => (
                <tr key={w.week}>
                  <td>{w.week + 1}</td>
                  <td>{w[metric].count}</td>
                  <td>{n(w.patientDays, 0)}</td>
                  <td>{n(w[metric].rate)}</td>
                  <td>{`${n(w[metric].ci.lower)}–${n(w[metric].ci.upper)}`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
    </figure>
  );
}
