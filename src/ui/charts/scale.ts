// Geometría de los gráficos SVG: escalas, marcas de eje y trazados. Puro (sin DOM): se testea en Node.

export interface Scale {
  (v: number): number;
  domain: readonly [number, number];
  range: readonly [number, number];
}

export function linearScale(domain: readonly [number, number], range: readonly [number, number]): Scale {
  const [d0, d1] = domain;
  const [r0, r1] = range;
  const k = d1 === d0 ? 0 : (r1 - r0) / (d1 - d0);
  const f = ((v: number) => r0 + (v - d0) * k) as Scale;
  f.domain = domain;
  f.range = range;
  return f;
}

/** Escala logarítmica (base 10). El dominio debe ser positivo. */
export function logScale(domain: readonly [number, number], range: readonly [number, number]): Scale {
  const l0 = Math.log10(domain[0]);
  const l1 = Math.log10(domain[1]);
  const lin = linearScale([l0, l1], range);
  const f = ((v: number) => lin(Math.log10(Math.max(v, domain[0] / 1e6)))) as Scale;
  f.domain = domain;
  f.range = range;
  return f;
}

/** Paso «bonito» (1, 2 o 5 × 10ⁿ) para unas `count` marcas en [0, max]. */
export function niceStep(max: number, count = 4): number {
  if (!(max > 0)) return 1;
  const raw = max / count;
  const p = 10 ** Math.floor(Math.log10(raw));
  const m = raw / p;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p;
}

/** Máximo redondeado hacia arriba al paso bonito, y las marcas desde 0. Los recuentos piden `minStep` 1. */
export function niceTicks(max: number, count = 4, minStep = 0): { max: number; ticks: number[] } {
  const step = Math.max(minStep, niceStep(max, count));
  const top = Math.max(step, Math.ceil(max / step - 1e-9) * step);
  const ticks: number[] = [];
  for (let v = 0; v <= top + step / 2; v += step) ticks.push(Number(v.toPrecision(12)));
  return { max: top, ticks };
}

/** Marcas de una escala logarítmica: 1, 2, 5 × 10ⁿ dentro del dominio. */
export function logTicks(min: number, max: number): number[] {
  const out: number[] = [];
  for (let e = Math.floor(Math.log10(min)); e <= Math.ceil(Math.log10(max)); e++)
    for (const m of [1, 2, 5]) {
      const v = m * 10 ** e;
      if (v >= min * 0.999 && v <= max * 1.001) out.push(Number(v.toPrecision(12)));
    }
  return out;
}

/** Trazado SVG de una polilínea; los puntos no finitos cortan la línea. */
export function linePath(points: readonly (readonly [number, number])[]): string {
  let d = '';
  let pen = false;
  for (const [x, y] of points) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      pen = false;
      continue;
    }
    d += `${pen ? 'L' : 'M'}${round(x)},${round(y)}`;
    pen = true;
  }
  return d;
}

export const round = (v: number): number => Math.round(v * 10) / 10;

/** Color de una celda del mapa de calor: un solo tono, de la superficie al rojo, por fracción [0, 1]. */
export function heatColor(fraction: number): string {
  const f = Math.max(0, Math.min(1, fraction));
  const from = [0xe6, 0xe3, 0xf3];
  const to = [0xf0, 0x78, 0x5f];
  const c = from.map((a, i) => Math.round(a + (to[i]! - a) * f));
  return `#${c.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

/** Separa las etiquetas finales que caerían una encima de otra. */
export function spreadLabels(ys: readonly number[], gap: number): number[] {
  const order = ys.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y);
  const out = [...ys];
  let prev = -Infinity;
  for (const o of order) {
    const y = Math.max(o.y, prev + gap);
    out[o.i] = y;
    prev = y;
  }
  return out;
}
