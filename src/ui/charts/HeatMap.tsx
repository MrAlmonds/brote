import { t } from '../../app/i18n';
import type { HeatGrid } from './data';
import { heatColor } from './scale';
import { Tip, useTip } from './Tip';

const CELL = 22;
const LEFT = 34;
const TOP = 4;

/** Adquisiciones detectadas por cama (filas) y semana (columnas). Un solo tono: más oscuro = 0. */
export function HeatMap({ grid }: { grid: HeatGrid }) {
  const { tip, bind } = useTip();
  const W = LEFT + grid.weeks * CELL + 4;
  const H = TOP + grid.beds.length * CELL + 18;
  const title = t('ui.surveillance.heat.title');
  return (
    <figure class="chart">
      <figcaption class="chart-title">{title}</figcaption>
      <div class="chart-box">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title}>
          {grid.beds.map((bed, r) => (
            <g key={bed}>
              <text class="axis-label" x={LEFT - 4} y={TOP + r * CELL + CELL / 2 + 3} text-anchor="end">
                {bed}
              </text>
              {grid.counts[r]!.map((count, w) => {
                const x = LEFT + w * CELL;
                const y = TOP + r * CELL;
                const label = t('ui.surveillance.heat.cell', { bed, week: w + 1, count });
                return (
                  <g key={w} class="hit" {...bind(x + CELL / 2, y + CELL / 2, [label])}>
                    <rect
                      x={x + 1}
                      y={y + 1}
                      width={CELL - 2}
                      height={CELL - 2}
                      rx={2}
                      fill={heatColor(grid.max > 0 ? count / grid.max : 0)}
                    />
                    {count > 0 && (
                      <text class="cell-label" x={x + CELL / 2} y={y + CELL / 2 + 3.5} text-anchor="middle">
                        {count}
                      </text>
                    )}
                  </g>
                );
              })}
            </g>
          ))}
          {Array.from({ length: grid.weeks }, (_, w) => (
            <text
              key={w}
              class="axis-label"
              x={LEFT + w * CELL + CELL / 2}
              y={TOP + grid.beds.length * CELL + 12}
              text-anchor="middle"
            >
              {w + 1}
            </text>
          ))}
        </svg>
        <Tip tip={tip} width={W} height={H} />
      </div>
      <p class="chart-caveat">
        {grid.max === 0 ? `${t('ui.surveillance.heat.none')} ` : ''}
        {t('ui.surveillance.heat.caveat')}
      </p>
    </figure>
  );
}
