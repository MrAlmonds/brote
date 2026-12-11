// Vista observable: lo ÚNICO que reciben la interfaz y el render.
// Aquí no aparece el estado real de colonización/infección: eso llega por el laboratorio (H3).

import type { ParsedMap } from './map';
import { dayOf, hourOf, TICKS_PER_DAY } from './time';
import type { Action, BedId, PatientId, RoomId, SimState } from './types';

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
  | { type: 'action'; tick: number; action: Action };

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
  events: ObservableEvent[];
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

  const events: ObservableEvent[] = state.events.map((e) =>
    e.type === 'diverted' ? { type: 'diverted', tick: e.tick, reason: e.reason } : structuredClone(e),
  );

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
    events,
  };
}
