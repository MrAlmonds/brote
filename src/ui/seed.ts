// Semilla de la partida escrita por el jugador. Puro.

const MAX_SEED = 0xffffffff;

/** null = vacía (semilla aleatoria); 'invalid' = no es un entero de 32 bits sin signo. */
export function parseSeed(raw: string): number | null | 'invalid' {
  const s = raw.trim();
  if (s === '') return null;
  if (!/^\d+$/.test(s)) return 'invalid';
  const n = Number(s);
  return n <= MAX_SEED ? n : 'invalid';
}
