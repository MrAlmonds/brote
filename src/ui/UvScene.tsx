import type { CleaningPoint } from '../engine';

/** Dónde está cada punto marcado en el dibujo (400 × 190). */
const AT: Record<CleaningPoint, readonly [number, number]> = {
  tap: [30, 83],
  pole: [66, 74],
  phone: [96, 99],
  locker: [94, 126],
  call: [131, 84],
  rail: [178, 107],
  table: [236, 87],
  chair: [292, 119],
  switch: [328, 78],
  door: [351, 104],
};

/** Mancha de gel: contorno irregular, distinto en cada punto pero siempre el mismo. */
function splat(seed: number): string {
  const n = 9;
  const points = Array.from({ length: n }, (_, i) => {
    const r = 5.2 + 2.6 * Math.sin(seed * 12.9 + i * 4.1) * Math.sin(seed * 3.3 + i);
    const a = (i / n) * Math.PI * 2;
    return [Math.cos(a) * r, Math.sin(a) * r * 0.86] as const;
  });
  const mid = (i: number) => {
    const [a, b] = [points[i % n]!, points[(i + 1) % n]!];
    return `${((a[0] + b[0]) / 2).toFixed(1)} ${((a[1] + b[1]) / 2).toFixed(1)}`;
  };
  return `M${mid(n - 1)}${points
    .map((p, i) => `Q${p[0].toFixed(1)} ${p[1].toFixed(1)} ${mid(i)}`)
    .join('')}Z`;
}

/**
 * La cama y lo que la rodea, a oscuras y bajo la linterna: brilla lo que nadie ha limpiado. Es un dibujo de apoyo:
 * lo que dice va siempre también en texto.
 */
export function UvScene({ missed }: { missed: readonly CleaningPoint[] }) {
  return (
    <svg class="uv-scene" viewBox="0 0 400 190" aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="uv-room" cx="50%" cy="42%" r="75%">
          <stop offset="0" class="uv-near" />
          <stop offset="1" class="uv-far" />
        </radialGradient>
        <radialGradient id="uv-beam">
          <stop offset="0" class="uv-hot" stop-opacity="0.75" />
          <stop offset="0.55" class="uv-hot" stop-opacity="0.26" />
          <stop offset="1" class="uv-hot" stop-opacity="0" />
        </radialGradient>
        <radialGradient id="uv-halo">
          <stop offset="0" class="uv-gel" stop-opacity="0.85" />
          <stop offset="1" class="uv-gel" stop-opacity="0" />
        </radialGradient>
      </defs>
      <rect width="400" height="190" rx="14" fill="url(#uv-room)" />
      <path class="uv-floor" d="M0 156h400v20a14 14 0 0 1-14 14H14a14 14 0 0 1-14-14z" />
      <circle class="uv-beam" cx="200" cy="96" r="105" fill="url(#uv-beam)" />
      <g class="uv-things">
        {/* Lavabo y grifo */}
        <path d="M12 96h38l-5 15a6 6 0 0 1-6 4H23a6 6 0 0 1-6-4zM30 115v41M30 96V84h9v5" />
        {/* Palo de gotero */}
        <path d="M66 46v106M56 156h20M58 46h16M59 46v11h7V46M63 74h6v14h-6z" />
        {/* Mesilla con el teléfono */}
        <path d="M78 110h32v44H78zM78 132h32M91 121h6M86 104h20v6H86zM88 99c0-4 16-4 16 0" />
        {/* Cama: cabecero, colchón, almohada, barandilla y ruedas */}
        <path d="M120 88v62M120 92h-6M120 120h136v13H120zM256 104v46M126 113c0-6 24-6 24 0v7h-24z" />
        <path d="M156 103h44M156 111h44M156 103v17M178 103v17M200 103v17" />
        <path d="M126 150v.01M250 150v.01" class="uv-wheel" />
        {/* Timbre colgando del panel */}
        <path d="M114 66h60M131 66v13M128 79h6v11h-6z" />
        {/* Mesa de comer */}
        <path d="M206 90h62M262 90v62M240 154h28M222 83h8v7h-8z" />
        {/* Sillón */}
        <path d="M280 104c0-10 24-10 24 0v22h-24zM274 124h36v16h-36zM278 140v14M306 140v14" />
        {/* Interruptor y puerta */}
        <path d="M323 72h10v13h-10zM328 76v5M342 50h42v106h-42zM347 96h7v16h-7z" />
      </g>
      {(Object.keys(AT) as CleaningPoint[]).map((p, i) => {
        const [x, y] = AT[p];
        if (!missed.includes(p)) return <path key={p} class="uv-done" d={`M${x - 4} ${y}l3 3.4 5.6-6.6`} />;
        return (
          <g key={p} class="uv-mark" style={{ animationDelay: `${0.25 + (x / 400) * 0.9}s` }}>
            <circle cx={x} cy={y} r="19" fill="url(#uv-halo)" />
            <path class="uv-gel" d={splat(i + 1)} transform={`translate(${x} ${y})`} />
          </g>
        );
      })}
    </svg>
  );
}
