// Traslados en camilla que se ven en la planta: ingresos, altas y cambios de cama. Puro.

import type { BedId, PatientId, SimView } from '../../engine';

export interface Transfer {
  patientId: PatientId;
  /** null = la entrada de la unidad. */
  from: BedId | null;
  to: BedId | null;
}

/** Compara la ocupación anterior con la actual. Los fallecimientos no se animan. */
export function transfers(before: ReadonlyMap<PatientId, BedId>, v: SimView): Transfer[] {
  const died = new Set(v.events.flatMap((e) => (e.type === 'death' ? [e.patientId] : [])));
  const out: Transfer[] = [];
  const now = occupancy(v);
  for (const [id, bed] of now) {
    const from = before.get(id) ?? null;
    if (from !== bed) out.push({ patientId: id, from, to: bed });
  }
  for (const [id, bed] of before)
    if (!now.has(id) && !died.has(id)) out.push({ patientId: id, from: bed, to: null });
  return out;
}

export function occupancy(v: SimView): Map<PatientId, BedId> {
  return new Map(v.beds.flatMap((b) => (b.patient ? [[b.patient.id, b.id] as const] : [])));
}
