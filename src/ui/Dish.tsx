/** Colonias de la placa: posición, tamaño y a partir de qué parte de la carga asoman. */
const COLONIES = [
  [38, 40, 8.5],
  [62, 52, 6.5],
  [44, 66, 5.5],
  [58, 33, 3.5],
  [28, 56, 3.5],
  [66, 68, 4],
  [50, 50, 2.5],
  [71, 40, 2.5],
] as const;

/**
 * La placa de cultivo del logotipo como indicador de espera: las colonias crecen según avanza la carga y el borde marca
 * cuánto falta. Decorativa: el porcentaje va en texto al lado.
 */
export function Dish({ share, busy = false, size = 112 }: { share: number; busy?: boolean; size?: number }) {
  const length = 2 * Math.PI * 45;
  return (
    <svg
      class={`dish${busy ? ' is-busy' : ''}`}
      viewBox="0 0 100 104"
      width={size}
      height={size * 1.04}
      aria-hidden="true"
    >
      <circle class="dish-edge" cx="50" cy="54" r="49" />
      <circle class="dish-glass" cx="50" cy="50" r="49" />
      <circle class="dish-agar" cx="50" cy="50" r="38" />
      <circle
        class="dish-rim"
        cx="50"
        cy="50"
        r="45"
        stroke-dasharray={`${length * share} ${length}`}
        transform="rotate(-90 50 50)"
      />
      {COLONIES.map(([x, y, r], i) => (
        <circle
          key={i}
          class={`dish-colony${share > i / COLONIES.length ? ' is-grown' : ''}`}
          cx={x}
          cy={y}
          r={r}
          style={{ animationDelay: `${i * 0.12}s` }}
        />
      ))}
    </svg>
  );
}
