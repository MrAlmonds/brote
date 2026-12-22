// Regresión de Poisson con enlace logarítmico y varianza robusta (sándwich). Sin dependencias: la usa el análisis de
// sensibilidad. Con recuentos sobredispersos los coeficientes siguen siendo consistentes; el error estándar sale de
// las influencias de cada observación, no de suponer que la varianza es igual a la media.

export interface Fit {
  beta: number[];
  /** Influencia de cada observación en cada coeficiente: su suma de cuadrados es la varianza robusta. */
  influence: number[][];
  se: (j: number) => number;
  iterations: number;
}

/** Resuelve A·X = B con A simétrica definida positiva (Cholesky). B tiene una columna por incógnita. */
function choleskySolve(A: readonly (readonly number[])[], B: readonly (readonly number[])[]): number[][] {
  const n = A.length;
  const L = Array.from({ length: n }, () => new Array<number>(n).fill(0));
  for (let i = 0; i < n; i++)
    for (let j = 0; j <= i; j++) {
      let s = A[i]![j]!;
      for (let k = 0; k < j; k++) s -= L[i]![k]! * L[j]![k]!;
      if (i === j) {
        if (s <= 0) throw new Error('matriz singular: hay columnas repetidas o constantes');
        L[i]![i] = Math.sqrt(s);
      } else L[i]![j] = s / L[j]![j]!;
    }
  const m = B[0]!.length;
  const X = B.map((row) => [...row]);
  for (let c = 0; c < m; c++) {
    for (let i = 0; i < n; i++) {
      let s = X[i]![c]!;
      for (let k = 0; k < i; k++) s -= L[i]![k]! * X[k]![c]!;
      X[i]![c] = s / L[i]![i]!;
    }
    for (let i = n - 1; i >= 0; i--) {
      let s = X[i]![c]!;
      for (let k = i + 1; k < n; k++) s -= L[k]![i]! * X[k]![c]!;
      X[i]![c] = s / L[i]![i]!;
    }
  }
  return X;
}

/** Ajusta E[y] = exp(X·β). La primera columna de X tiene que ser la constante. */
export function poissonFit(X: readonly (readonly number[])[], y: readonly number[], maxIterations = 60): Fit {
  const n = X.length;
  const p = X[0]!.length;
  const mean = Math.max(1e-6, y.reduce((a, b) => a + b, 0) / n);
  const beta = new Array<number>(p).fill(0);
  beta[0] = Math.log(mean);
  const mu = new Array<number>(n).fill(0);
  let info: number[][] = [];
  const logLik = (b: readonly number[]): number => {
    let ll = 0;
    for (let i = 0; i < n; i++) {
      let eta = 0;
      for (let j = 0; j < p; j++) eta += X[i]![j]! * b[j]!;
      ll += y[i]! * eta - Math.exp(eta);
    }
    return ll;
  };
  let current = logLik(beta);
  let iterations = 0;
  for (; iterations < maxIterations; iterations++) {
    info = Array.from({ length: p }, () => new Array<number>(p).fill(0));
    const score = new Array<number>(p).fill(0);
    for (let i = 0; i < n; i++) {
      const x = X[i]!;
      let eta = 0;
      for (let j = 0; j < p; j++) eta += x[j]! * beta[j]!;
      mu[i] = Math.exp(eta);
      const r = y[i]! - mu[i]!;
      for (let j = 0; j < p; j++) {
        score[j]! += x[j]! * r;
        const w = x[j]! * mu[i]!;
        for (let k = 0; k <= j; k++) info[j]![k]! += w * x[k]!;
      }
    }
    for (let j = 0; j < p; j++) for (let k = j + 1; k < p; k++) info[j]![k] = info[k]![j]!;
    const step = choleskySolve(
      info,
      score.map((s) => [s]),
    ).map((r) => r[0]!);
    // Paso de Newton con retroceso: nunca se acepta uno que empeore la verosimilitud.
    let t = 1;
    let next = beta.map((b, j) => b + step[j]!);
    let ll = logLik(next);
    while (!(ll >= current - 1e-9) && t > 1e-6) {
      t /= 2;
      next = beta.map((b, j) => b + t * step[j]!);
      ll = logLik(next);
    }
    const change = Math.max(...step.map((s) => Math.abs(t * s)));
    next.forEach((b, j) => (beta[j] = b));
    current = ll;
    if (change < 1e-8) break;
  }
  // Influencias en el óptimo: información⁻¹ · x_i · (y_i − μ_i).
  const inverse = choleskySolve(
    info,
    Array.from({ length: p }, (_, i) => Array.from({ length: p }, (_, j) => (i === j ? 1 : 0))),
  );
  const influence = X.map((x, i) => {
    let eta = 0;
    for (let j = 0; j < p; j++) eta += x[j]! * beta[j]!;
    const r = y[i]! - Math.exp(eta);
    return inverse.map((row) => row.reduce((a, v, j) => a + v * x[j]!, 0) * r);
  });
  // Corrección por grados de libertad (HC1): con muchos parámetros, sin ella el error se queda corto.
  const c = Math.sqrt(n / Math.max(1, n - p));
  for (const row of influence) for (let j = 0; j < p; j++) row[j]! *= c;
  return {
    beta,
    influence,
    se: (j) => Math.sqrt(influence.reduce((a, row) => a + row[j]! ** 2, 0)),
    iterations,
  };
}
