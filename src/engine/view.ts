// Vista observable: lo ÚNICO que reciben la interfaz y el render.
// Aquí no aparece el estado real de colonización/infección: eso llega por el laboratorio (H3).

import type { ParsedMap } from './map';
import { dayOf, hourOf, TICKS_PER_DAY } from './time';
import type { Action, BedId, PatientId, RoomId, SimEvent, SimState, StaffId, StaffRole } from './types';

export interface PatientView {
  id: PatientId;
  daysInUnit: number;
  severity: 1 | 2 | 3;
  devices: { cvc: boolean; urinary: boolean; mv: boolean };
  surgical: boolean;
  abx: { active: boolean; broad: boolean; days: number };
  transferIn: boolean;
  precautions: { contact: boolean };
}

export interface BedView {
  id: BedId;
  roomId: RoomId;
  x: number;
  y: number;
  open: boolean;
  patient: PatientView | null;
}

export type ObservableEvent =
  | { type: 'admission'; tick: number; patientId: PatientId; bedId: BedId }
  | { type: 'diverted'; tick: number; reason: 'closed' | 'full' }
  | { type: 'discharge' | 'death'; tick: number; patientId: PatientId; bedId: BedId }
  | { type: 'action'; tick: number; action: Action }
  | { type: 'shiftChange'; tick: number; shift: number }
  // Movimiento visible del personal (para la animación). El estado de las manos NO se expone.
  | { type: 'contact'; tick: number; staffId: StaffId; bedId: BedId; order: number }
  | { type: 'handHygiene'; tick: number; staffId: StaffId; bedId: BedId; moment: 'before' | 'after' }
  | { type: 'cleaning'; tick: number; bedId: BedId; kind: 'routine' | 'terminal' };

export interface StaffView {
  id: StaffId;
  role: StaffRole;
  assignedBeds: BedId[];
}

export interface SimView {
  tick: number;
  day: number;
  hour: number;
  status: SimState['status'];
  endTick: number;
  admissionsOpen: boolean;
  beds: BedView[];
  occupied: number;
  openBeds: number;
  patientDays: number;
  stats: { arrivals: number; admitted: number; diverted: number; discharged: number; died: number };
  /** Personal de turno. */
  staff: StaffView[];
  activeShift: number;
  events: ObservableEvent[];
}

/** Filtra los eventos: los de colonización e infección real nunca llegan a la vista. */
function observable(e: SimEvent): ObservableEvent | null {
  switch (e.type) {
    case 'acquisition':
    case 'infection':
      return null;
    case 'diverted':
      return { type: 'diverted', tick: e.tick, reason: e.reason };
    default:
      return structuredClone(e);
  }
}

export function buildView(state: SimState, _map: ParsedMap): SimView {
  const beds: BedView[] = state.beds.map((b) => {
    const p = b.patientId ? state.patients[b.patientId] : undefined;
    return {
      id: b.id,
      roomId: b.roomId,
      x: b.x,
      y: b.y,
      open: b.open,
      patient: p
        ? {
            id: p.id,
            daysInUnit: Math.floor((state.tick - p.admittedTick) / TICKS_PER_DAY),
            severity: p.severity,
            devices: { ...p.devices },
            surgical: p.surgical,
            abx: { ...p.abx },
            transferIn: p.transferIn,
            precautions: { ...p.precautions },
          }
        : null,
    };
  });

  const events = state.events.map(observable).filter((e): e is ObservableEvent => e !== null);
  const staff: StaffView[] = state.staff
    .filter((s) => s.onDuty)
    .map((s) => ({ id: s.id, role: s.role, assignedBeds: [...s.assignedBeds] }));

  const { arrivals, admitted, diverted, discharged, died } = state.stats;
  return {
    tick: state.tick,
    day: dayOf(state.tick),
    hour: hourOf(state.tick),
    status: state.status,
    endTick: state.endTick,
    admissionsOpen: state.admissionsOpen,
    beds,
    occupied: beds.filter((b) => b.patient).length,
    openBeds: beds.filter((b) => b.open).length,
    patientDays: state.stats.patientTicks / TICKS_PER_DAY,
    stats: { arrivals, admitted, diverted, discharged, died },
    staff,
    activeShift: state.activeShift,
    events,
  };
}
