import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { locale } from '../../app/i18n';
import { formatNumber } from '../format';
import { linePath, linearScale, niceTicks, round, spreadLabels } from './scale';
import { Tip } from './Tip';

export interface LineSeries {
  id: string;
  label: string;
  /** Etiqueta corta para el final de la línea (por defecto, la misma). */
  short?: string;
  /** Color de la serie (validado para fondo claro; ver exporting.ts). */
  color: string;
  values: readonly (number | null)[];
  dashed?: boolean;
}

interface Props {
  title: string;
  series: readonly LineSeries[];
  xLabel: string;
  yLabel: string;
  /** Etiqueta del valor x de cada índice (p. ej. «Día 12»). */
  xName: (i: number) => string;
}

const H = 220;
/** Por debajo de este ancho no caben las etiquetas al final de las líneas: queda la leyenda. */
const END_LABELS_W = 400;

/** Gráfico de líneas de recuentos con un solo eje, leyenda, etiquetas directas y cursor con burbuja por índice. */
export function LineChart({ title, series, xLabel, yLabel, xName }: Props) {
  const loc = locale.value;
  const [hover, setHover] = useState<number | null>(null);
  // El lienzo mide lo mismo que su hueco: así los textos conservan su tamaño también en el móvil.
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(520);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setW(Math.max(240, Math.round(el.clientWidth)));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const endLabels = W >= END_LABELS_W;
  const M = { top: 12, right: endLabels ? 108 : 10, bottom: 34, left: 38 };
  const n = Math.max(0, ...series.map((s) => s.values.length));
  const max = Math.max(1, ...series.flatMap((s) => s.values.filter((v): v is number => v !== null)));
  const yAxis = niceTicks(max, 4, 1);
  const x = linearScale([0, Math.max(1, n - 1)], [M.left, W - M.right]);
  const y = linearScale([0, yAxis.max], [H - M.bottom, M.top]);
  const xTicks = niceTicks(n, 6).ticks.filter((v) => v >= 1 && v <= n);
  const ends = series.map((s) => {
    const last = [...s.values].reverse().find((v) => v !== null) ?? 0;
    return y(last);
  });
  const labelY = spreadLabels(ends, 14);
  const fmt = (v: number) => formatNumber(loc, v, v % 1 ? 1 : 0);

  const onMove = (e: MouseEvent) => {
    const svg = e.currentTarget as SVGSVGElement;
    const r = svg.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    const i = Math.round(((px - M.left) / (W - M.left - M.right)) * (n - 1));
    setHover(i >= 0 && i < n ? i : null);
  };
  const tip =
    hover === null
      ? null
      : {
          x: x(hover),
          y: M.top + 20,
          lines: [
            xName(hover),
            ...series.map((s) => {
              const v = s.values[hover];
              return `${s.label}: ${v === null || v === undefined ? '' : fmt(v)}`;
            }),
          ],
        };

  return (
    <figure class="chart">
      <figcaption class="chart-title">{title}</figcaption>
      {series.length >= 2 && (
        <ul class="legend-row">
          {series.map((s) => (
            <li key={s.id}>
              <svg width="18" height="8" aria-hidden="true">
                <line
                  x1="1"
                  x2="17"
                  y1="4"
                  y2="4"
                  stroke={s.color}
                  stroke-width="2"
                  stroke-dasharray={s.dashed ? '4 3' : undefined}
                />
              </svg>
              {s.label}
            </li>
          ))}
        </ul>
      )}
      <div class="chart-box" ref={box}>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          role="img"
          aria-label={title}
          onMouseMove={onMove}
          onMouseLeave={() => setHover(null)}
        >
          {yAxis.ticks.map((v) => (
            <g key={v}>
              <line class="grid" x1={M.left} x2={W - M.right} y1={round(y(v))} y2={round(y(v))} />
              <text class="axis-label" x={M.left - 4} y={round(y(v)) + 3} text-anchor="end">
                {fmt(v)}
              </text>
            </g>
          ))}
          {xTicks.map((v) => (
            <text key={v} class="axis-label" x={round(x(v - 1))} y={H - M.bottom + 14} text-anchor="middle">
              {v}
            </text>
          ))}
          <text class="axis-title" x={(M.left + W - M.right) / 2} y={H - 3} text-anchor="middle">
            {xLabel}
          </text>
          <text
            class="axis-title"
            transform={`translate(9 ${(M.top + H - M.bottom) / 2}) rotate(-90)`}
            text-anchor="middle"
          >
            {yLabel}
          </text>
          <line class="baseline" x1={M.left} x2={W - M.right} y1={H - M.bottom} y2={H - M.bottom} />
          {hover !== null && (
            <line class="crosshair" x1={x(hover)} x2={x(hover)} y1={M.top} y2={H - M.bottom} />
          )}
          {series.map((s) => (
            <path
              key={s.id}
              d={linePath(s.values.map((v, i) => [x(i), v === null ? NaN : y(v)] as const))}
              fill="none"
              stroke={s.color}
              stroke-width="2.5"
              stroke-linejoin="round"
              stroke-dasharray={s.dashed ? '5 4' : undefined}
            />
          ))}
          {endLabels &&
            series.map((s, i) => (
              <text key={s.id} class="end-label" x={W - M.right + 6} y={round(labelY[i]!) + 3}>
                {s.short ?? s.label}
              </text>
            ))}
        </svg>
        <Tip tip={tip} width={W} height={H} />
      </div>
    </figure>
  );
}
