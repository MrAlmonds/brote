// Cuaderno del investigador: reconstruye, SOLO con lo observable (contactos del personal, camas que ha
// ocupado cada paciente, resultados y tipado), qué pacientes están relacionados. Puro.
//
// Un contacto compartido no demuestra transmisión: es una pista, igual que en un brote real.

import type { BedId, PathogenId, PatientId, SimView, StaffId, SwabSite } from '../../engine';

/** Horas hacia atrás que cubren los contactos compartidos que se dibujan. */
export const CONTACT_WINDOW = 72;
/** Como mucho se dibujan tantos enlaces (los más repetidos): más sería una maraña. */
export const MAX_LINKS = 10;

export interface Stay {
  patientId: PatientId;
  bedId: BedId;
  from: number;
  to: number | null;
}

interface HandOff {
  tick: number;
  a: PatientId;
  b: PatientId;
}

export interface ContactLink {
  a: BedId;
  b: BedId;
  /** Veces que la misma persona pasó directamente de un paciente al otro. */
  count: number;
}

export interface Cluster {
  label: string;
  /** Camas donde siguen ingresados pacientes de este clon. */
  beds: BedId[];
  patients: number;
  /** Sitios del entorno donde ha crecido este clon (hisopos). */
  places: { bedId: BedId; site: SwabSite }[];
}

export interface Findings {
  links: ContactLink[];
  clusters: Cluster[];
  /** Camas con un positivo conocido. */
  positives: BedId[];
  /** Pistas del paciente elegido (null si no hay ninguno). */
  focus: {
    bedId: BedId;
    /** Camas que ha ocupado, en orden. */
    route: BedId[];
    /** Positivos conocidos que ocuparon antes alguna de sus camas. */
    previousPositives: number;
    /** Pacientes ingresados con los que ha compartido personal. */
    neighbours: number;
  } | null;
}

export class InvestigationLog {
  readonly stays: Stay[] = [];
  private readonly current = new Map<BedId, Stay>();
  private handOffs: HandOff[] = [];
  private readonly last = new Map<StaffId, { tick: number; patientId: PatientId }>();

  /** Anota una hora de juego. Hay que llamarlo una vez por tick, con la vista observable. */
  record(v: SimView): void {
    const changed = new Set<BedId>();
    for (const b of v.beds) {
      const open = this.current.get(b.id);
      const now = b.patient?.id ?? null;
      if ((open?.patientId ?? null) === now) continue;
      changed.add(b.id);
      if (open) {
        open.to = v.tick;
        this.current.delete(b.id);
      }
      if (now) {
        const stay: Stay = { patientId: now, bedId: b.id, from: v.tick, to: null };
        this.stays.push(stay);
        this.current.set(b.id, stay);
      }
    }
    const contacts = v.events.filter((e) => e.type === 'contact').sort((x, y) => x.order - y.order);
    for (const c of contacts) {
      // Si la cama ha cambiado de paciente en esta misma hora no se sabe a quién atendió: no se anota.
      const patientId = changed.has(c.bedId) ? undefined : this.current.get(c.bedId)?.patientId;
      if (!patientId) {
        this.last.delete(c.staffId);
        continue;
      }
      const prev = this.last.get(c.staffId);
      if (prev && prev.patientId !== patientId && v.tick - prev.tick <= 1)
        this.handOffs.push({ tick: v.tick, a: prev.patientId, b: patientId });
      this.last.set(c.staffId, { tick: v.tick, patientId });
    }
    const since = v.tick - CONTACT_WINDOW;
    if (this.handOffs[0] && this.handOffs[0].tick < since)
      this.handOffs = this.handOffs.filter((h) => h.tick >= since);
  }

  findings(v: SimView, pathogen: PathogenId, selected: BedId | null): Findings {
    const bedOf = new Map<PatientId, BedId>();
    const positives: BedId[] = [];
    const isPositive = (id: PatientId) => {
      const k = v.lab.known[id]?.[pathogen];
      return k === 'colonized' || k === 'infected';
    };
    for (const b of v.beds) {
      if (!b.patient) continue;
      bedOf.set(b.patient.id, b.id);
      if (isPositive(b.patient.id)) positives.push(b.id);
    }
    const focusId = v.beds.find((b) => b.id === selected)?.patient?.id ?? null;

    const counts = new Map<string, ContactLink>();
    const anyPositive = positives.length > 0;
    for (const h of this.handOffs) {
      const [x, y] = [bedOf.get(h.a), bedOf.get(h.b)];
      if (!x || !y) continue;
      if (focusId ? h.a !== focusId && h.b !== focusId : anyPositive && !isPositive(h.a) && !isPositive(h.b))
        continue;
      const [a, b] = x < y ? [x, y] : [y, x];
      const link = counts.get(`${a}|${b}`) ?? { a, b, count: 0 };
      link.count++;
      counts.set(`${a}|${b}`, link);
    }
    const all = [...counts.values()].sort((p, q) => q.count - p.count || p.a.localeCompare(q.a));

    const isolates = new Map(v.lab.isolates.map((i) => [i.id, i]));
    const byLabel = new Map<
      string,
      { patients: Set<PatientId>; places: Map<string, Cluster['places'][0]> }
    >();
    for (const r of v.lab.typingResults)
      for (const [iso, label] of Object.entries(r.clusters)) {
        const i = isolates.get(iso);
        if (!i) continue;
        let c = byLabel.get(label);
        if (!c) byLabel.set(label, (c = { patients: new Set(), places: new Map() }));
        // El mismo sitio puede haber dado positivo más de una vez: cuenta como uno.
        if (!i.place) c.patients.add(i.patientId);
        else if (i.place.site === 'sink')
          c.places.set(i.place.roomId, { bedId: i.place.bedId, site: 'sink' });
        else c.places.set(i.place.bedId, { bedId: i.place.bedId, site: 'bed' });
      }
    const clusters = [...byLabel]
      .map(([label, c]) => ({
        label,
        patients: c.patients.size,
        beds: [...c.patients].flatMap((p) => bedOf.get(p) ?? []).sort(),
        places: [...c.places.values()],
      }))
      .sort((p, q) => p.label.localeCompare(q.label));

    let focus: Findings['focus'] = null;
    if (focusId) {
      const mine = this.stays.filter((s) => s.patientId === focusId);
      const before = new Set(
        this.stays
          .filter(
            (s) =>
              s.patientId !== focusId &&
              isPositive(s.patientId) &&
              mine.some((m) => m.bedId === s.bedId && s.to !== null && s.to <= m.from),
          )
          .map((s) => s.patientId),
      );
      focus = {
        bedId: selected!,
        route: mine.map((s) => s.bedId),
        previousPositives: before.size,
        neighbours: all.length,
      };
    }
    return { links: all.slice(0, MAX_LINKS), clusters, positives, focus };
  }
}
