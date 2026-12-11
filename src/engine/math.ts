// Utilidades matemáticas puras del motor.

const LANCZOS_G = 7;
const LANCZOS_C = [
  0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059,
  12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7,
];

/** ln Γ(x) para x > 0 (aproximación de Lanczos, error relativo ~1e-15). */
export function lgamma(x: number): number {
  if (x < 0.5) {
    // Fórmula de reflexión.
    return Math.log(Math.PI / Math.abs(Math.sin(Math.PI * x))) - lgamma(1 - x);
  }
  const z = x - 1;
  let a = LANCZOS_C[0]!;
  const t = z + LANCZOS_G + 0.5;
  for (let i = 1; i < LANCZOS_G + 2; i++) a += LANCZOS_C[i]! / (z + i);
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(a);
}

export function clamp(x: number, lo: number, hi: number): number {
  return x < lo ? lo : x > hi ? hi : x;
}

/** Convierte una probabilidad por día en probabilidad por tick (hora) suponiendo riesgo constante. */
export function perDayToPerTick(pDay: number, ticksPerDay: number): number {
  if (pDay <= 0) return 0;
  if (pDay >= 1) return 1;
  return 1 - Math.pow(1 - pDay, 1 / ticksPerDay);
}
