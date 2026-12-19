import type { SimView } from '../../engine';
import { locale, t } from '../../app/i18n';
import { formatNumber } from '../format';
import { linePath, linearScale, niceTicks, round } from '../charts/scale';
import { Tip, useTip } from '../charts/Tip';
import { controlSeries, risingRun } from './derive';
import { More } from '../Disclosure';

const W = 340;
const H = 200;
const M = { top: 22, right: 12, bottom: 30, left: 34 };

const ZONE_COLOR = { within: '#3d3b8e', warning: '#c77a00', alarm: '#b4302c', low: '#0f6a52' } as const;

/**
 * Gráfico de control de la tasa semanal de adquisiciones (el «u-chart» de la vigilancia): línea central
 * = tasa de referencia, y límites de Poisson al 95 % y al 99,8 % que cambian cada semana con los
 * pacientes-día. Un punto fuera no demuestra un brote ni uno dentro lo descarta: por eso se avisa también de
 * tres semanas seguidas por encima de la línea central.
 */
export function ControlChart({ view: v }: { view: SimView }) {
  const loc = locale.value;
  const { tip, bind } = useTip();
  const ref = v.surveillance.referenceRates.acquisition;
  const pts = controlSeries(v);
  const rising = risingRun(pts, ref);
  const title = t('ui.surv.control.title');
  const n = (val: number, d = 1) => formatNumber(loc, val, d);
  if (pts.length === 0)
    return (
      <figure class="chart">
        <figcaption class="chart-title">{title}</figcaption>
        <p class="muted small">{t('ui.surv.control.empty')}</p>
      </figure>
    );
  const weeks = Math.max(pts.length, 6);
  // La escala se ajusta a lo observado, no a los límites: con pocos pacientes-día el límite del 99,8 % sale
  // enorme y aplastaría la serie. Los límites que se salgan del recuadro se cortan en el borde.
  const top = Math.max(ref * 3, 1.25 * Math.max(...pts.map((p) => p.rate)));
  const yAxis = niceTicks(top, 4);
  const x = linearScale([-0.5, weeks - 0.5], [M.left, W - M.right]);
  const y = linearScale([0, yAxis.max], [H - M.bottom, M.top]);
  const clampY = (val: number) => y(Math.min(val, yAxis.max));
  const band = (key: 'upper95' | 'upper998') =>
    linePath(pts.map((p) => [x(p.week), clampY(p[key])] as const));
  const lower = linePath(pts.map((p) => [x(p.week), clampY(Math.max(0, p.lower95))] as const));

  return (
    <figure class="chart">
      <figcaption class="chart-title">{title}</figcaption>
      <ul class="legend-row">
        <li>
          <svg width="18" height="8" aria-hidden="true">
            <line x1="1" x2="17" y1="4" y2="4" class="reference" />
          </svg>
          {t('ui.surv.control.centre')}
        </li>
        <li>
          <svg width="18" height="8" aria-hidden="true">
            <line x1="1" x2="17" y1="4" y2="4" class="limit limit-95" />
          </svg>
          {t('ui.surv.control.limit95')}
        </li>
        <li>
          <svg width="18" height="8" aria-hidden="true">
            <line x1="1" x2="17" y1="4" y2="4" class="limit" />
          </svg>
          {t('ui.surv.control.limit998')}
        </li>
      </ul>
      <div class="chart-box">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title} class="chart-svg">
          {yAxis.ticks.map((val) => (
            <g key={val}>
              <line class="grid" x1={M.left} x2={W - M.right} y1={round(y(val))} y2={round(y(val))} />
              <text class="axis-label" x={M.left - 4} y={round(y(val)) + 3} text-anchor="end">
                {val}
              </text>
            </g>
          ))}
          <line class="baseline" x1={M.left} x2={W - M.right} y1={H - M.bottom} y2={H - M.bottom} />
          {pts.map((p) => (
            <text
              key={p.week}
              class="axis-label"
              x={round(x(p.week))}
              y={H - M.bottom + 12}
              text-anchor="middle"
            >
              {p.week + 1}
            </text>
          ))}
          <text class="axis-title" x={(M.left + W - M.right) / 2} y={H - 3} text-anchor="middle">
            {t('ui.surv.control.axisX')}
          </text>
          <text class="axis-title" x={M.left} y={11} text-anchor="start">
            {t('ui.surv.control.axisY')}
          </text>
          <line class="reference" x1={M.left} x2={W - M.right} y1={round(y(ref))} y2={round(y(ref))} />
          <path d={band('upper998')} class="limit" fill="none" />
          <path d={band('upper95')} class="limit limit-95" fill="none" />
          <path d={lower} class="limit limit-95" fill="none" />
          <path
            d={linePath(pts.map((p) => [x(p.week), y(p.rate)] as const))}
            fill="none"
            stroke="#8d88ab"
            stroke-width="1.5"
          />
          {pts.map((p) => {
            const cx = round(x(p.week));
            const cy = round(y(p.rate));
            const lines = [
              t('ui.surv.control.tipWeek', { week: p.week + 1 }),
              t('ui.surv.control.tipCases', { observed: p.observed, expected: n(p.expected) }),
              t('ui.surv.control.tipRate', { value: n(p.rate), pd: n(p.patientDays, 0) }),
              t(`ui.surv.control.zone.${p.zone}`),
              ...(p.partial ? [t('ui.surv.control.tipPartial')] : []),
            ];
            return (
              <g key={p.week} {...bind(cx, cy, lines)}>
                <circle cx={cx} cy={cy} r={12} fill="transparent" />
                <circle
                  cx={cx}
                  cy={cy}
                  r={p.zone === 'within' ? 4 : 5.5}
                  fill={p.partial ? '#fff' : ZONE_COLOR[p.zone]}
                  stroke={ZONE_COLOR[p.zone]}
                  stroke-width="2"
                />
              </g>
            );
          })}
        </svg>
        <Tip tip={tip} width={W} height={H} />
      </div>
      {rising && (
        <p class="note note-yellow">
          <strong>{t('ui.surv.control.risingTitle')}</strong> {t('ui.surv.control.rising')}
        </p>
      )}
      <More label={t('ui.info.howRead')}>
        <p class="chart-caveat">{t('ui.surv.control.caveat')}</p>
      </More>
    </figure>
  );
}
