// Lo que dice alguien del turno cuando se le mira a la cara en el recorrido. Primero lo que ve en sus camas, que puede
// ser una pista; después, lo suyo. Puro, y solo con lo conocido: nadie cuenta aquí lo que el laboratorio no ha visto.

import type { CleaningPoint, SimView, StaffView } from '../../engine';
import { TICKS_PER_DAY } from '../../engine';

export interface Talk {
  /** Clave dentro de `ui.walk.talk`. */
  key: string;
  params?: Record<string, string | number>;
  /** Punto de la limpieza del que habla (se traduce aparte). */
  point?: CleaningPoint;
}

/** Desde cuándo un dispositivo o un antibiótico dan que hablar en el pasillo. */
const LONG = { pvc: 5, urinary: 8, abx: 8 } as const;
/** Días que dura el recuerdo de un acompañamiento o de una comprobación con la linterna. */
const RECENT_DAYS = 4;
/** Variantes de cada comentario suelto. */
const VARIANTS = { watched: 2, tired: 2, night: 2, nurse: 3, doctor: 3, aux: 3, cleaner: 3 } as const;

/** Un número fijo por persona, para que dos compañeros no digan lo mismo a la vez. */
function hash(s: string): number {
  let h = 7;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 9973;
  return h;
}

/** Todo lo que esta persona podría decir ahora, de lo que más urge a lo que menos. */
export function talkLines(v: SimView, who: StaffView, pathogen: string): Talk[] {
  const lines: Talk[] = [];
  const any = (set: keyof typeof VARIANTS, shift = 0): Talk => ({
    key: `${set}.${(hash(who.id) + v.day + shift) % VARIANTS[set]}`,
  });
  if (v.bedside.watching?.staffId === who.id) return [any('watched')];

  const mine = v.beds.filter((b) => who.assignedBeds.includes(b.id) && b.patient);
  for (const b of mine) {
    const p = b.patient!;
    const bed = b.id;
    const known = p.known[pathogen];
    if (p.deteriorating && !p.escalated) lines.push({ key: 'worse', params: { bed } });
    if ((known === 'colonized' || known === 'infected') && !p.precautions.contact)
      lines.push({ key: 'noPrecautions', params: { bed } });
    if (p.lines?.localSigns) lines.push({ key: 'line', params: { bed } });
    else if (p.lines?.pvc && p.lines.pvcDays >= LONG.pvc)
      lines.push({ key: 'oldLine', params: { bed, days: p.lines.pvcDays } });
    if (p.devices.urinary && p.daysInUnit >= LONG.urinary) lines.push({ key: 'catheter', params: { bed } });
    if (who.role === 'doctor' && p.abx.active && p.abx.days >= LONG.abx)
      lines.push({ key: 'antibiotic', params: { bed, days: p.abx.days } });
  }

  const since = v.tick - RECENT_DAYS * TICKS_PER_DAY;
  if (who.role === 'cleaner') {
    const ready = v.beds.find((b) => b.terminal?.checkable);
    if (ready) lines.push({ key: 'cleanerReady', params: { bed: ready.id } });
    const point = v.bedside.checks.findLast((c) => c.tick >= since)?.missed[0];
    if (point) lines.push({ key: 'cleanerLearned', point });
  }
  const session = v.bedside.sessions.findLast((s) => s.staffId === who.id && s.tick >= since);
  if (session && session.contacts.length > 0)
    lines.push({ key: session.contacts.every((c) => c.before && c.after) ? 'praised' : 'coached' });
  if (who.tired) lines.push(any('tired'));
  if (v.hour >= 22 || v.hour < 7) lines.push(any('night'));
  if (v.levers.investigationTick !== null) lines.push({ key: 'outbreak' });
  for (let k = 0; k < VARIANTS[who.role]; k++) lines.push(any(who.role, k));
  return lines;
}

/** Lo que dice esta vez: la primera, lo más importante; si se insiste, lo siguiente. */
export function talk(v: SimView, who: StaffView, pathogen: string, turn: number): Talk {
  const lines = talkLines(v, who, pathogen);
  return lines[turn % lines.length]!;
}
