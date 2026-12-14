// Campaña: estrellas conseguidas en cada escenario y desbloqueos. Se guarda en este navegador.

import { signal } from '@preact/signals';
import { CAMPAIGN_ORDER } from '../scenarios';
import { loadJSON, saveJSON } from './storage';

const KEY = 'stars';

function load(): Record<string, number> {
  const raw = loadJSON<unknown>(KEY, {});
  const out: Record<string, number> = {};
  if (raw && typeof raw === 'object')
    for (const [id, n] of Object.entries(raw)) if (typeof n === 'number' && n >= 0 && n <= 3) out[id] = n;
  return out;
}

export const campaignStars = signal<Record<string, number>>(load());

/** Apunta las estrellas de una partida terminada (se conserva el mejor resultado). */
export function recordStars(scenarioId: string, stars: number): void {
  const best = Math.max(campaignStars.value[scenarioId] ?? 0, stars);
  if (campaignStars.value[scenarioId] === best && scenarioId in campaignStars.value) return;
  campaignStars.value = { ...campaignStars.value, [scenarioId]: best };
  saveJSON(KEY, campaignStars.value);
}

/**
 * TEMPORAL: con `true` todos los escenarios están disponibles desde el principio (para probarlos sin ir
 * sacando estrellas). Pon `false` para volver a la campaña progresiva.
 */
export const UNLOCK_ALL_SCENARIOS = true;

/** Un escenario se desbloquea al sacar al menos una estrella en el anterior de la campaña. */
export function isUnlockedByStars(
  scenarioId: string,
  stars: Record<string, number> = campaignStars.value,
): boolean {
  const i = CAMPAIGN_ORDER.indexOf(scenarioId);
  if (i <= 0) return i === 0;
  return (stars[CAMPAIGN_ORDER[i - 1]!] ?? 0) >= 1;
}

/** ¿Se puede jugar? Aplica el interruptor temporal y, si no, la regla de estrellas. */
export function isUnlocked(scenarioId: string, stars: Record<string, number> = campaignStars.value): boolean {
  if (UNLOCK_ALL_SCENARIOS && CAMPAIGN_ORDER.includes(scenarioId)) return true;
  return isUnlockedByStars(scenarioId, stars);
}

/** Escenario previo que hay que superar (para el aviso de bloqueo). */
export function requiredScenario(scenarioId: string): string | null {
  const i = CAMPAIGN_ORDER.indexOf(scenarioId);
  return i > 0 ? CAMPAIGN_ORDER[i - 1]! : null;
}
