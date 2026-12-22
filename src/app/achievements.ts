// Logros conseguidos: se guardan en este navegador (las reglas están en `src/engine/achievements.ts`).

import { signal } from '@preact/signals';
import { ACHIEVEMENT_IDS, earnedAchievements, type AchievementContext } from '../engine';
import { campaignStars } from './campaign';
import { loadJSON, saveJSON } from './storage';

const KEY = 'achievements';

/** Logro conseguido: en qué escenario y en qué día de juego se consiguió la primera vez. */
export interface EarnedAchievement {
  scenarioId: string;
  day: number;
}

function load(): Record<string, EarnedAchievement> {
  const raw = loadJSON<unknown>(KEY, {});
  const out: Record<string, EarnedAchievement> = {};
  if (raw && typeof raw === 'object')
    for (const [id, v] of Object.entries(raw)) {
      if (!ACHIEVEMENT_IDS.includes(id) || !v || typeof v !== 'object') continue;
      const { scenarioId, day } = v as Partial<EarnedAchievement>;
      if (typeof scenarioId === 'string' && typeof day === 'number' && day >= 0)
        out[id] = { scenarioId, day };
    }
  return out;
}

export const achievements = signal<Record<string, EarnedAchievement>>(load());

/** Logros conseguidos en la última partida terminada (los que el informe final destaca). */
export const freshAchievements = signal<string[]>([]);

/** Apunta los logros de una partida terminada y devuelve los que son nuevos (en orden de la lista). */
export function recordAchievements(c: Omit<AchievementContext, 'stars'>): string[] {
  const day = Math.floor(c.debrief.result.outcome.tick / 24);
  const earned = earnedAchievements({ ...c, stars: campaignStars.value });
  const fresh = earned.filter((id) => !(id in achievements.value));
  freshAchievements.value = fresh;
  if (fresh.length === 0) return [];
  const next = { ...achievements.value };
  for (const id of fresh) next[id] = { scenarioId: c.scenarioId, day };
  achievements.value = next;
  saveJSON(KEY, next);
  return fresh;
}

export function hasAchievement(id: string): boolean {
  return id in achievements.value;
}

export function achievementCount(): number {
  return Object.keys(achievements.value).length;
}
