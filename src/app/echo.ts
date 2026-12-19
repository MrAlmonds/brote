import { signal } from '@preact/signals';
import type { SimView } from '../engine';
import type { SaveData } from './store';
import { loadJSON, saveJSON } from './storage';

export function sample(v: SimView) {
  const patients = v.beds.flatMap((b) => (b.patient ? [b.patient] : []));
  return [
    patients.filter((p) => Object.values(p.known).some((k) => k === 'colonized' || k === 'infected')).length,
    patients.reduce((n, p) => n + p.pendingSamples, 0),
    v.stats.died,
    v.stats.diverted,
    Math.round(v.meters.budget),
    Math.round(v.meters.morale),
    Math.round(v.meters.trust),
  ];
}
type Trial = { base: SaveData; a: number[][]; b: number[][]; limit: number };
export const echo = signal<Trial | null>(null);
function put(e: Trial | null) {
  echo.value = e;
  saveJSON('echo1', e);
}
export function resetEcho(save?: SaveData) {
  const e = save ? loadJSON<Trial | null>('echo1', null) : null;
  const rows = e && (e.b.length ? e.b : e.a);
  put(
    e &&
      save &&
      rows &&
      e.base.seed === save.seed &&
      e.base.scenarioId === save.scenarioId &&
      e.base.tick + rows.length - 1 === save.tick
      ? e
      : null,
  );
}
export function beginEcho(base: SaveData, v: SimView) {
  put({ base, a: [sample(v)], b: [], limit: Math.min(24, v.endTick - v.tick - 1) });
}
export function branchEcho(e: Trial) {
  put({ ...e, b: [e.a[0]!] });
}
export function advanceEcho(v: SimView) {
  const e = echo.value;
  if (!e) return false;
  const key = e.b.length ? 'b' : 'a';
  const rows = e[key];
  if (rows.length > e.limit || v.tick !== e.base.tick + rows.length) return false;
  put({ ...e, [key]: [...rows, sample(v)] });
  return rows.length === e.limit;
}
