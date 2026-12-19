import { t } from '../../app/i18n';
import { selectedBed } from '../../app/store';
import type { SimView } from '../../engine';
import { round } from '../charts/scale';
import { bedMap, type BedMark, type CaseRow } from './derive';
import { More } from '../Disclosure';

const W = 340;
const PAD = 16;
const CELL = 22;

const FILL: Record<BedMark, string> = {
  empty: '#f7f5fd',
  acquired: '#d9541e',
  imported: '#c9a227',
  negative: '#2f9d74',
  unscreened: '#ffffff',
};
const MARKS: readonly BedMark[] = ['acquired', 'imported', 'negative', 'unscreened'];

/**
 * Mapa de casos de la planta (el «spot map» de un estudio de brote): cada cama coloreada por lo que se sabe
 * de quien la ocupa. Las camas sin cribar (blancas con borde discontinuo) son lo que no se está mirando; el
 * número es cuántos casos conocidos ha habido en esa cama en 28 días, ocupantes anteriores incluidos.
 */
export function CaseMap({ view: v, rows }: { view: SimView; rows: readonly CaseRow[] }) {
  const dots = bedMap(v, rows);
  if (dots.length === 0) return null;
  // Horizontal proporcional al plano (se ve qué camas son vecinas); vertical por filas (el plano deja huecos
  // enormes entre pasillos que aquí no aportan nada).
  const minX = Math.min(...dots.map((d) => d.x));
  const maxX = Math.max(...dots.map((d) => d.x));
  const ys = [...new Set(dots.map((d) => d.y))].sort((a, b) => a - b);
  const unit = maxX > minX ? (W - 2 * PAD - CELL) / (maxX - minX) : 0;
  const stepY = CELL * 1.45;
  const H = PAD * 2 + ys.length * stepY;
  const title = t('ui.surv.map.title');
  const pos = (d: (typeof dots)[number]) => ({
    cx: PAD + CELL / 2 + (d.x - minX) * unit,
    cy: PAD + ys.indexOf(d.y) * stepY + stepY / 2,
  });
  const rooms = [...new Set(dots.map((d) => d.roomId))].map((id) => {
    const ps = dots.filter((d) => d.roomId === id).map(pos);
    return {
      id,
      x0: Math.min(...ps.map((p) => p.cx)) - CELL / 2,
      x1: Math.max(...ps.map((p) => p.cx)) + CELL / 2,
      y0: Math.min(...ps.map((p) => p.cy)) - CELL / 2,
      y1: Math.max(...ps.map((p) => p.cy)) + CELL / 2,
    };
  });
  const counts = Object.fromEntries(MARKS.map((m) => [m, dots.filter((d) => d.mark === m).length])) as Record<
    BedMark,
    number
  >;
  return (
    <figure class="chart">
      <figcaption class="chart-title">{title}</figcaption>
      <ul class="legend-row">
        {MARKS.map((m) => (
          <li key={m}>
            <svg width="14" height="14" aria-hidden="true">
              <rect
                x="1"
                y="1"
                width="12"
                height="12"
                rx="3"
                fill={FILL[m]}
                stroke={m === 'unscreened' ? '#8d88ab' : 'none'}
                stroke-dasharray={m === 'unscreened' ? '3 2' : undefined}
              />
            </svg>
            {t(`ui.surv.map.mark.${m}`, { count: counts[m] })}
          </li>
        ))}
      </ul>
      <div class="chart-box">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={title} class="chart-svg">
          {rooms.map((r) => (
            <rect
              key={r.id}
              x={round(r.x0 - 6)}
              y={round(r.y0 - 6)}
              width={round(r.x1 - r.x0 + 12)}
              height={round(r.y1 - r.y0 + 12)}
              rx={10}
              fill="#efecf9"
              stroke="#d5d1e8"
              stroke-width="1.2"
            />
          ))}
          {dots.map((d) => {
            const { cx, cy } = pos(d);
            const label = t(`ui.surv.map.tip.${d.mark}`, { bed: d.id });
            return (
              <g
                key={d.id}
                class="hit"
                role="button"
                tabIndex={0}
                aria-label={label}
                onClick={() => d.occupied && (selectedBed.value = d.id)}
                onKeyDown={(e: KeyboardEvent) => {
                  if ((e.key === 'Enter' || e.key === ' ') && d.occupied) selectedBed.value = d.id;
                }}
              >
                <title>{label}</title>
                <rect
                  x={round(cx - CELL / 2)}
                  y={round(cy - CELL / 2)}
                  width={CELL}
                  height={CELL}
                  rx={6}
                  fill={FILL[d.mark]}
                  stroke={d.mark === 'unscreened' ? '#8d88ab' : d.mark === 'empty' ? '#d5d1e8' : 'none'}
                  stroke-width="1.6"
                  stroke-dasharray={d.mark === 'unscreened' ? '4 3' : undefined}
                />
                {d.cases > 0 && (
                  <text
                    x={cx}
                    y={cy + 4}
                    text-anchor="middle"
                    font-size="11"
                    font-weight="800"
                    fill={d.mark === 'acquired' || d.mark === 'imported' ? '#fff' : '#2e2b45'}
                  >
                    {d.cases}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
      <More label={t('ui.info.howRead')}>
        <p class="chart-caveat">{t('ui.surv.map.caveat')}</p>
      </More>
    </figure>
  );
}
