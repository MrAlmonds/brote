// Personal asistencial: plantilla por turnos, asignación de camas y contactos por hora.

import type { RngStreams } from '../rng';
import type {
  BedId,
  ClinicalRole,
  ScenarioDef,
  SimEvent,
  SimState,
  Staff,
  StaffId,
  StaffRole,
  StaffingDef,
} from '../types';

const ROLE_PREFIX: Record<StaffRole, string> = { nurse: 'N', doctor: 'M', aux: 'A', cleaner: 'L' };
const ROLES: readonly StaffRole[] = ['nurse', 'doctor', 'aux', 'cleaner'];
export const CLINICAL_ROLES: readonly ClinicalRole[] = ['nurse', 'aux', 'doctor'];

/**
 * Plantilla con nombre y rasgos propios. Los rasgos salen de generadores derivados de (semilla, persona):
 * no consumen números de ningún otro flujo, así que no cambian la partida de nadie más.
 */
export function createRoster(scenario: ScenarioDef, streams: RngStreams): Staff[] {
  const staff: Staff[] = [];
  const people = scenario.staffing.people;
  // Nombres barajados por planta (sin repetir dentro de la planta).
  const names = [...people.names];
  const shuffle = streams.derive('roster:names');
  for (let i = names.length - 1; i > 0; i--) {
    const j = shuffle.int(i + 1);
    [names[i], names[j]] = [names[j]!, names[i]!];
  }
  scenario.staffing.shifts.forEach((shift, s) => {
    for (const role of ROLES) {
      for (let k = 0; k < shift[role]; k++) {
        const id = `${ROLE_PREFIX[role]}${s + 1}-${k + 1}`;
        const r = streams.derive(`roster:${id}`);
        const [uh, uf, ug] = [r.next(), r.next(), r.next()];
        const n = staff.length;
        staff.push({
          id,
          name: names[n % names.length]! + (n >= names.length ? ` ${Math.floor(n / names.length) + 1}` : ''),
          role,
          // Rasgos centrados en cero: de media, el estamento cumple lo mismo que antes.
          traits: {
            hygiene: (2 * uh - 1) * people.hygieneSpread,
            fatigueProne: 1 + (2 * uf - 1) * people.fatigue.proneSpread,
            gloveReuse: ug < people.gloveReuseFraction,
          },
          fatigue: 0,
          shift: s,
          onDuty: false,
          hands: Object.fromEntries(scenario.pathogens.map((p) => [p.id, null])),
          handsFrom: Object.fromEntries(scenario.pathogens.map((p) => [p.id, null])),
          assignedBeds: [],
          cohort: false,
          coached: null,
        });
      }
    }
  });
  return staff;
}

/**
 * Fatiga de cada persona, cada hora: sube en el turno según la sobrecarga (gente prevista frente a gente
 * que ha venido) y baja al descansar. Con la plantilla completa, un turno y su descanso se compensan.
 */
export function updateFatigue(state: SimState, scenario: ScenarioDef): void {
  const f = scenario.staffing.people.fatigue;
  const planned = scenario.staffing.shifts[state.activeShift]!;
  const present = (role: StaffRole) => state.staff.filter((s) => s.onDuty && s.role === role).length;
  const load: Partial<Record<StaffRole, number>> = {};
  for (const role of ROLES) load[role] = planned[role] / Math.max(1, present(role));
  for (const s of state.staff) {
    // La propensión de cada persona solo actúa sobre la sobrecarga: con la plantilla completa, nadie acumula.
    const overload = Math.max(0, load[s.role]! - 1);
    if (s.onDuty)
      s.fatigue = Math.min(100, s.fatigue + f.perHourOnDuty * (1 + s.traits.fatigueProne * overload));
    else s.fatigue = Math.max(0, s.fatigue - f.recoveryPerHourOff);
  }
}

/** Índice del turno vigente a una hora del día. */
export function shiftAt(staffing: StaffingDef, hour: number): number {
  let current = staffing.shifts.length - 1; // antes del primer inicio sigue el último turno (noche)
  staffing.shifts.forEach((s, i) => {
    if (hour >= s.startHour) current = i;
  });
  return current;
}

/** Relevo: entra el turno indicado. Las manos del turno saliente dejan de importar y se limpian. */
export function startShift(state: SimState, shift: number): void {
  state.activeShift = shift;
  for (const s of state.staff) {
    // De baja (gripe del personal): no viene; su turno se queda con una persona menos.
    const absent = (state.absentStaff[s.id] ?? -1) > state.tick;
    s.onDuty = s.shift === shift && !absent;
    s.assignedBeds = [];
    if (!s.onDuty) for (const k of Object.keys(s.hands)) s.hands[k] = s.handsFrom[k] = null;
  }
  assignBeds(state);
}

/** Camas de la cohorte (la sala abierta) cuando la cohorte está activa. */
export function cohortBedIds(state: SimState): Set<BedId> {
  return new Set(state.levers.cohort ? state.beds.filter((b) => b.cohortArea).map((b) => b.id) : []);
}

/**
 * Reparto de camas entre las enfermeras de turno (por orden de cama, en bloques contiguos).
 * Con cohorte, la primera enfermera y la primera auxiliar del turno se dedican solo a la cohorte.
 */
export function assignBeds(state: SimState): void {
  const onDuty = state.staff.filter((s) => s.onDuty);
  for (const s of state.staff) s.cohort = false;
  const nurses = onDuty.filter((s) => s.role === 'nurse');
  for (const n of nurses) n.assignedBeds = [];
  if (nurses.length === 0) return;
  const cohort = cohortBedIds(state);
  let rest = state.beds.map((b) => b.id);
  let general = nurses;
  if (cohort.size > 0 && nurses.length > 1) {
    const [cn, ...others] = nurses;
    cn!.cohort = true;
    cn!.assignedBeds = [...cohort];
    const aux = onDuty.find((s) => s.role === 'aux');
    if (aux && onDuty.filter((s) => s.role === 'aux').length > 1) aux.cohort = true;
    rest = rest.filter((b) => !cohort.has(b));
    general = others;
  }
  const per = Math.ceil(rest.length / general.length);
  general.forEach((n, i) => {
    n.assignedBeds = rest.slice(i * per, (i + 1) * per);
  });
}

export interface Contact {
  staffId: StaffId;
  bedId: BedId;
}

function inRange(hour: number, [from, to]: readonly [number, number]): boolean {
  return hour >= from && hour < to;
}

/**
 * Genera los contactos personal–paciente de una hora, en orden aleatorio.
 *
 * Números aleatorios comunes: cada cama usa un generador derivado de (hora, cama) y cada contacto
 * consume siempre los mismos sorteos. Si una cama tiene el mismo paciente en la partida y en el
 * contrafactual, sus contactos son los mismos aunque en otras camas haya pasado algo distinto.
 */
export function generateContacts(
  state: SimState,
  scenario: ScenarioDef,
  hour: number,
  streams: RngStreams,
  tick: number,
): Contact[] {
  const st = scenario.staffing;
  const onDuty = (role: ClinicalRole) => state.staff.filter((s) => s.onDuty && s.role === role);
  const pools: Record<ClinicalRole, Staff[]> = {
    nurse: onDuty('nurse'),
    aux: onDuty('aux'),
    doctor: onDuty('doctor'),
  };
  const cohort = cohortBedIds(state);
  const auxFor = (inCohort: boolean) => {
    const pool = pools.aux.filter((s) => s.cohort === inCohort);
    return pool.length > 0 ? pool : pools.aux;
  };
  const nurseByBed = new Map<BedId, Staff>();
  for (const n of pools.nurse) for (const b of n.assignedBeds) nurseByBed.set(b, n);

  const night = inRange(hour, st.nightHours);
  const round = inRange(hour, st.doctorRoundHours);
  const keyed: { key: number; contact: Contact }[] = [];

  for (const bed of state.beds) {
    if (!bed.patientId) continue;
    const p = state.patients[bed.patientId]!;
    // En quirófano no hay contactos en la planta.
    if (p.surgery?.status === 'inOr') continue;
    const rng = streams.derive(`ct:${tick}:${bed.id}`);
    const intensity =
      st.severityFactor[p.severity - 1]! * (p.devices.mv ? st.mechanicalVentilationFactor : 1);
    for (const role of CLINICAL_ROLES) {
      let rate = st.contactsPerPatientHour[role] * intensity;
      if (night && role !== 'doctor') rate *= st.nightFactor;
      if (role === 'doctor') rate *= round ? st.doctorRoundFactor : night ? 0.2 : 0.5;
      const n = rng.poisson(rate);
      const pool = role === 'aux' ? auxFor(cohort.has(bed.id)) : pools[role];
      for (let i = 0; i < n; i++) {
        const u = rng.next();
        const key = rng.next();
        if (pool.length === 0) continue;
        const who =
          (role === 'nurse' ? nurseByBed.get(bed.id) : undefined) ?? pool[Math.floor(u * pool.length)]!;
        keyed.push({ key, contact: { staffId: who.id, bedId: bed.id } });
      }
    }
  }
  // El orden importa (las manos llevan la contaminación de un contacto al siguiente): orden por clave aleatoria.
  keyed.sort((a, b) => a.key - b.key);
  return keyed.map((k) => k.contact);
}

export function shiftChangeEvent(tick: number, shift: number): SimEvent {
  return { type: 'shiftChange', tick, shift };
}
