// Acompañar a una persona del turno: se la observa durante unos contactos y se le comenta en el momento lo que se ha
// visto, sin culpas. Sigue el ensayo FIT (Fuller 2012, PMID 23110040): observar a una persona concreta unos 20 minutos,
// responderle al terminar y felicitar a quien lo hace todo bien.
//
// Lo que se ve está inflado por el efecto Hawthorne (sabe que la miran); lo que queda después es más modesto y se pierde
// si nadie vuelve. No hay sorteos propios: los contactos son los de siempre.

import { adjustMeter, pay } from './accounting';
import { TICKS_PER_DAY } from './time';
import type { ScenarioDef, SimEvent, SimState, Staff, StaffId } from './types';

const halfLife = (dtTicks: number, days: number) => Math.pow(0.5, dtTicks / (days * TICKS_PER_DAY));

/** Lo que una persona conserva de las veces que se la ha acompañado: suma a su cumplimiento. */
export function coachBoost(staff: Staff, scenario: ScenarioDef, tick: number): number {
  if (!staff.coached) return 0;
  const c = scenario.bedside.coaching;
  return c.boost * staff.coached.level * halfLife(tick - staff.coached.tick, c.halfLifeDays);
}

/** Empieza a acompañar a alguien. Devuelve el motivo de rechazo o null. */
export function startCoaching(
  state: SimState,
  scenario: ScenarioDef,
  staffId: StaffId,
  tick: number,
): string | null {
  const b = state.bedside;
  if (b.watch) return 'alreadyWatching';
  const staff = state.staff.find((s) => s.id === staffId);
  if (!staff?.onDuty) return 'notOnDuty';
  if (staff.role === 'cleaner') return 'notClinical';
  const why = pay(state, scenario, scenario.bedside.costs.coachStaff, 'coachStaff');
  if (why) return why;
  b.watch = { staffId, sinceTick: tick, contacts: [] };
  return null;
}

/** Tras los contactos de la hora: si ya se ha visto bastante (o se acaba el turno), se le comenta. */
export function coachingHour(state: SimState, scenario: ScenarioDef, tick: number, events: SimEvent[]): void {
  const b = state.bedside;
  const w = b.watch;
  if (!w) return;
  const c = scenario.bedside.coaching;
  const staff = state.staff.find((s) => s.id === w.staffId);
  if (staff?.onDuty && w.contacts.length < c.contacts && tick - w.sinceTick + 1 < c.maxHours) return;
  b.watch = null;
  if (!staff) return;
  const session = { tick, staffId: staff.id, name: staff.name, role: staff.role, contacts: w.contacts };
  b.sessions.push(session);
  events.push({ type: 'handsWatched', ...structuredClone(session) });
  if (w.contacts.length === 0) return;
  const kept = staff.coached ? staff.coached.level * halfLife(tick - staff.coached.tick, c.halfLifeDays) : 0;
  staff.coached = { level: kept + (1 - kept) * c.gainPerSession, tick };
  if (w.contacts.every((x) => x.before && x.after))
    adjustMeter(state, 'morale', c.praiseMorale, 'coachingPraise', tick, events);
}
