import { useState } from 'preact/hooks';

export interface TipState {
  /** Posición en unidades del viewBox. */
  x: number;
  y: number;
  lines: string[];
}

/** Estado de la burbuja de un gráfico: se abre con el ratón o con el foco del teclado. */
export function useTip() {
  const [tip, setTip] = useState<TipState | null>(null);
  const bind = (x: number, y: number, lines: string[]) => ({
    tabIndex: 0,
    'aria-label': lines.join('. '),
    onMouseEnter: () => setTip({ x, y, lines }),
    onMouseLeave: () => setTip(null),
    onFocus: () => setTip({ x, y, lines }),
    onBlur: () => setTip(null),
  });
  return { tip, bind };
}

/** Burbuja HTML sobre el SVG, colocada en porcentaje del viewBox para que siga al escalado. */
export function Tip({ tip, width, height }: { tip: TipState | null; width: number; height: number }) {
  if (!tip) return null;
  const left = (tip.x / width) * 100;
  const top = (tip.y / height) * 100;
  // La burbuja se abre hacia el lado con más sitio y nunca es más ancha que ese hueco (en el móvil
  // un gráfico mide poco más de 300 px).
  const flip = left > 50;
  const room = flip ? left : 100 - left;
  return (
    <div
      class="chart-tip"
      role="status"
      style={{
        top: `${top}%`,
        left: flip ? undefined : `calc(${left}% + 10px)`,
        right: flip ? `calc(${100 - left}% + 10px)` : undefined,
        maxWidth: `min(13.5rem, calc(${room}% - 14px))`,
      }}
    >
      {tip.lines.map((l, i) => (
        <div key={i} class={i === 0 ? 'chart-tip-head' : ''}>
          {l}
        </div>
      ))}
    </div>
  );
}
