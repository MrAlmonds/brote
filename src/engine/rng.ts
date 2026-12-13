// Generador pseudoaleatorio con semilla. TODA la aleatoriedad del motor pasa por aquí.
//
// - sfc32 (Small Fast Counting, de PractRand): 128 bits de estado, periodo ≥ 2^32, rápido y de buena calidad.
// - La semilla se expande con splitmix32 para evitar estados iniciales correlacionados.
// - Flujos independientes por nombre (fork): "admissions", "transmission", "lab"...
//   Así una intervención que consume números en un subsistema no desplaza la secuencia de los demás
//   (números aleatorios comunes entre la partida y su contrafactual).
// - El estado es un array de 4 enteros: serializable para guardar partidas y para el hash de determinismo.

import { lgamma } from './math';

export type RngState = [number, number, number, number];

/** Hash FNV-1a de 32 bits de una cadena. */
export function hashString(s: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

function splitmix32(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x9e3779b9) | 0;
    let z = s;
    z = Math.imul(z ^ (z >>> 16), 0x85ebca6b);
    z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35);
    return (z ^ (z >>> 16)) >>> 0;
  };
}

/** Estado inicial de sfc32 a partir de una semilla y un nombre de flujo. */
export function seedState(seed: number, stream = ''): RngState {
  const sm = splitmix32((seed ^ hashString(stream)) >>> 0);
  const st: RngState = [sm(), sm(), sm(), sm()];
  // Descarta las primeras salidas para mezclar bien el estado.
  const r = new Rng(st);
  for (let i = 0; i < 12; i++) r.nextU32();
  return r.state;
}

export class Rng {
  /** El array se comparte por referencia: si viene del estado de la simulación, avanza dentro de él. */
  constructor(public readonly state: RngState) {}

  static from(seed: number, stream = ''): Rng {
    return new Rng(seedState(seed, stream));
  }

  nextU32(): number {
    const s = this.state;
    let a = s[0] >>> 0,
      b = s[1] >>> 0,
      c = s[2] >>> 0,
      d = s[3] >>> 0;
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) | 0;
    s[0] = a >>> 0;
    s[1] = b >>> 0;
    s[2] = c >>> 0;
    s[3] = d >>> 0;
    return t >>> 0;
  }

  /** Uniforme en [0, 1). */
  next(): number {
    return this.nextU32() / 4294967296;
  }

  /** Entero uniforme en [0, n). */
  int(n: number): number {
    return Math.floor(this.next() * n);
  }

  bernoulli(p: number): boolean {
    return p > 0 && this.next() < p;
  }

  pick<T>(items: readonly T[]): T {
    if (items.length === 0) throw new Error('pick() sobre una lista vacía');
    return items[this.int(items.length)]!;
  }

  /** Elige un índice según pesos no negativos. */
  weighted(weights: readonly number[]): number {
    const total = weights.reduce((s, w) => s + w, 0);
    let u = this.next() * total;
    for (let i = 0; i < weights.length; i++) {
      u -= weights[i]!;
      if (u < 0) return i;
    }
    return weights.length - 1;
  }

  /** Normal estándar (Box-Muller; se usa una de las dos salidas para no guardar estado extra). */
  normal(mean = 0, sd = 1): number {
    let u = 0;
    while (u === 0) u = this.next();
    const v = this.next();
    return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }

  /** Lognormal parametrizada por la mediana y el sigma del logaritmo. */
  lognormal(median: number, sigma: number): number {
    return median * Math.exp(sigma * this.normal());
  }

  /** Gamma(forma, escala) por el método de Marsaglia y Tsang (2000). */
  gamma(shape: number, scale = 1): number {
    if (shape <= 0) throw new Error('gamma: la forma debe ser > 0');
    if (shape < 1) {
      let u = 0;
      while (u === 0) u = this.next();
      return this.gamma(shape + 1, scale) * Math.pow(u, 1 / shape);
    }
    const d = shape - 1 / 3;
    const c = 1 / Math.sqrt(9 * d);
    for (;;) {
      const x = this.normal();
      let v = 1 + c * x;
      if (v <= 0) continue;
      v = v * v * v;
      const u = this.next();
      if (u < 1 - 0.0331 * x ** 4) return d * v * scale;
      if (Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v * scale;
    }
  }

  exponential(rate: number): number {
    let u = 0;
    while (u === 0) u = this.next();
    return -Math.log(u) / rate;
  }

  /** Poisson: Knuth para λ < 30 y PTRS (Hörmann, 1993) para λ ≥ 30. */
  poisson(lambda: number): number {
    if (lambda <= 0) return 0;
    if (lambda < 30) {
      const limit = Math.exp(-lambda);
      let k = 0;
      let p = this.next();
      while (p > limit) {
        k++;
        p *= this.next();
      }
      return k;
    }
    const slam = Math.sqrt(lambda);
    const loglam = Math.log(lambda);
    const b = 0.931 + 2.53 * slam;
    const a = -0.059 + 0.02483 * b;
    const invalpha = 1.1239 + 1.1328 / (b - 3.4);
    const vr = 0.9277 - 3.6224 / (b - 2);
    for (;;) {
      const u = this.next() - 0.5;
      const v = this.next();
      const us = 0.5 - Math.abs(u);
      const k = Math.floor(((2 * a) / us + b) * u + lambda + 0.43);
      if (us >= 0.07 && v <= vr) return k;
      if (k < 0 || (us < 0.013 && v > us)) continue;
      if (
        Math.log(v) + Math.log(invalpha) - Math.log(a / (us * us) + b) <=
        -lambda + k * loglam - lgamma(k + 1)
      )
        return k;
    }
  }
}

/**
 * Colección de flujos con nombre cuyo estado vive dentro del estado serializable de la simulación.
 * `derive` crea un generador efímero para una entidad concreta (p. ej. el paciente que llega en n-ésimo lugar):
 * sus atributos no dependen de lo que hayan consumido otros flujos.
 */
export class RngStreams {
  constructor(
    private readonly seed: number,
    private readonly states: Record<string, RngState>,
    /** Otro azar para lo que pasa dentro de la unidad, con los mismos pacientes (0 = el de la partida). */
    private readonly chance = 0,
  ) {}

  stream(name: string): Rng {
    let st = this.states[name];
    if (!st) {
      st = seedState(this.seed, name);
      this.states[name] = st;
    }
    return new Rng(st);
  }

  derive(name: string): Rng {
    return Rng.from(this.seed, name);
  }

  /** Como `derive`, para contagios, entorno y evolución clínica: lo que cambia al repetir con otro azar. */
  deriveChance(name: string): Rng {
    return Rng.from(this.seed, this.chance === 0 ? name : `${name}~${this.chance}`);
  }
}
