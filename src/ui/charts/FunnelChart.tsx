import type { FunnelPoint, FunnelView } from '../../engine';
import { locale, t } from '../../app/i18n';
import { formatNumber } from '../format';
import { linePath, linearScale, logScale, logTicks, niceTicks, round } from './scale';
import { Tip, useTip } from './Tip';

const W = 340;
const H = 220;
const M = { top: 14, right: 12, bottom: 32, left: 38 };

/** Funnel plot: SIR de cada hospital de referencia y de la unidad frente a sus casos esperados. */
export function FunnelChart({ funnel }: { funnel: FunnelView }) {
  const loc = locale.value;
  const { tip, bind } = useTip();
  const L = funnel.limits;
  const metricName = t(`ui.alerts.metric.${funnel.metric}`);
  const title = t('ui.surveillance.funnel.title', { metric: metricName, count: funnel.hospitals.length });
  const xMin = L.expected[0]!;
  const xMax = L.expected.at(-1)!;
  const unit = funnel.unit;
  const unitOk = Number.isFinite(unit.ratio) && unit.expected > 0;
  const pts = [...funnel.hospitals, ...(unitOk ? [unit] : [])].filter((p) => Number.isFinite(p.ratio));
  const yTop = Math.min(Math.max(2.5, ...pts.map((p) => p.ratio * 1.1)), 8);
  const yAxis = niceTicks(yTop, 4);
  const x = logScale([xMin, xMax], [M.left, W - M.right]);
  const y = linearScale([0, yAxis.max], [H - M.bottom, M.top]);
  const curve = (vals: number[]) =>
    linePath(L.expected.map((e, i) => [x(e), y(Math.min(vals[i]!, yAxis.max * 1.05))] as const));
  const n = (v: number, d = 2) => formatNumber(loc, v, d);
  const describe = (p: FunnelPoint, name: string) => [
    name,
    t('ui.surveillance.funnel.tip', { expected: n(p.expected, 1), observed: p.observed, ratio: n(p.ratio) }),
    t(`ui.surveillance.funnel.zone.${p.zone}`),
  ];

  return (
    <figure class="chart">
      <figcaption class="chart-title">{title}</figcaption>
      <div class="chart-box">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title}>
          <defs>
            <clipPath id={`clip-funnel-${funnel.metric}`}>
              <rect x={M.left} y={M.top - 4} width={W - M.left - M.right} height={H - M.top - M.bottom + 4} />
            </clipPath>
          </defs>
          {yAxis.ticks.map((v) => (
            <g key={v}>
              <line class="grid" x1={M.left} x2={W - M.right} y1={round(y(v))} y2={round(y(v))} />
              <text class="axis-label" x={M.left - 4} y={round(y(v)) + 3} text-anchor="end">
                {n(v, v % 1 ? 1 : 0)}
              </text>
            </g>
          ))}
          {logTicks(xMin, xMax).map((v) => (
            <text key={v} class="axis-label" x={round(x(v))} y={H - M.bottom + 12} text-anchor="middle">
              {formatNumber(loc, v, v < 1 ? 1 : 0)}
            </text>
          ))}
          <text class="axis-title" x={(M.left + W - M.right) / 2} y={H - 3} text-anchor="middle">
            {t('ui.surveillance.funnel.axisX')}
          </text>
          <text
            class="axis-title"
            transform={`translate(8 ${(M.top + H - M.bottom) / 2}) rotate(-90)`}
            text-anchor="middle"
          >
            {t('ui.surveillance.funnel.axisY')}
          </text>
          <line class="baseline" x1={M.left} x2={W - M.right} y1={H - M.bottom} y2={H - M.bottom} />

          <g clip-path={`url(#clip-funnel-${funnel.metric})`}>
            <line class="reference" x1={M.left} x2={W - M.right} y1={round(y(1))} y2={round(y(1))} />
            <path class="limit limit-95" d={curve(L.upper95)} />
            <path class="limit limit-95" d={curve(L.lower95)} />
            <path class="limit limit-998" d={curve(L.upper998)} />
            <path class="limit limit-998" d={curve(L.lower998)} />
          </g>
          <text class="ref-label" x={W - M.right} y={round(y(L.upper998.at(-1)!)) - 3} text-anchor="end">
            {t('ui.surveillance.funnel.limit998')}
          </text>
          <text class="ref-label" x={W - M.right} y={round(y(L.upper95.at(-1)!)) + 10} text-anchor="end">
            {t('ui.surveillance.funnel.limit95')}
          </text>

          {funnel.hospitals.map((h) => {
            if (!Number.isFinite(h.ratio)) return null;
            const cx = round(x(h.expected));
            const cy = round(y(Math.min(h.ratio, yAxis.max)));
            return (
              <g
                key={h.id}
                class="hit"
                {...bind(cx, cy, describe(h, t('ui.surveillance.funnel.hospital', { id: h.id })))}
              >
                <circle cx={cx} cy={cy} r={8} fill="transparent" />
                <circle class="ref-point" cx={cx} cy={cy} r={3} />
              </g>
            );
          })}
          {unitOk && (
            <g
              class="hit"
              {...bind(
                round(x(unit.expected)),
                round(y(Math.min(unit.ratio, yAxis.max))),
                describe(unit, t('ui.surveillance.funnel.unit')),
              )}
            >
              <circle
                class={`unit-point zone-${unit.zone}`}
                cx={round(x(unit.expected))}
                cy={round(y(Math.min(unit.ratio, yAxis.max)))}
                r={6}
              />
              <text
                class="unit-label"
                x={round(x(unit.expected)) + 9}
                y={round(y(Math.min(unit.ratio, yAxis.max))) - 7}
              >
                {t('ui.surveillance.funnel.unit')}
              </text>
            </g>
          )}
        </svg>
        <Tip tip={tip} width={W} height={H} />
      </div>
      <p class="chart-caveat">
        {unitOk && (
          <strong class={`zone-text zone-${unit.zone}`}>
            {t(`ui.surveillance.funnel.zone.${unit.zone}`)}.{' '}
          </strong>
        )}
        {t('ui.surveillance.funnel.caveat')}
      </p>
    </figure>
  );
}
