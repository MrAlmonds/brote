// La película del brote (informe final, SPEC §3.10): la VERDAD de la planta de la misión, preparada para
// reproducirla hora a hora. Quién ocupa cada cama, quién lleva el microorganismo y desde cuándo, de quién le
// llegó y por qué camino, y cuándo lo supo el equipo. Solo se construye con la partida terminada.

import type {
  AcquisitionRoute,
  BedId,
  PathogenId,
  PathogenStatus,
  PatientId,
  SimState,
  StaffRole,
  Stay,
  Transmission,
} from './types';

export interface FilmCarrier {
  patientId: PatientId;
  /** Desde cuándo lo lleva en esta planta (al llegar, si ya venía con él). */
  tick: number;
  /** Cama en la que estaba al empezar a llevarlo. */
  bedId: BedId;
  /** `import` y `scripted`: ya venía con él. Las demás, adquirido en la planta. */
  route: AcquisitionRoute;
  /** Paciente del que venía y su cama en ese momento (null si no salió de nadie de esta planta). */
  from: PatientId | null;
  fromBed: BedId | null;
  /** Quién lo llevó en las manos (solo por las manos). */
  staff: { name: string; role: StaffRole } | null;
  infectedTick: number | null;
  /** Cuándo supo el equipo que lo llevaba: resultado positivo o aviso en la historia (null = nunca). */
  knownTick: number | null;
  /** Cuándo dejó de llevarlo, por descolonización o por sí solo. */
  clearedTick: number | null;
  /** Portadores de la planta que cuelgan de él, directa o indirectamente. */
  descendants: number;
}

export interface FilmDeath {
  patientId: PatientId;
  bedId: BedId;
  tick: number;
  /** Por una infección del microorganismo de la misión. */
  infection: boolean;
}

export interface FilmReel {
  /** La película solo sigue al microorganismo de la misión. */
  pathogen: PathogenId;
  endTick: number;
  stays: Stay[];
  carriers: FilmCarrier[];
  /** Positivos que no lo eran: el equipo los trató como portadores sin serlo. */
  falseAlarms: { patientId: PatientId; tick: number }[];
  deaths: FilmDeath[];
}

/** Vías por las que se adquiere dentro de la planta (las demás ya venían de fuera). */
export const WARD_ROUTES: ReadonlySet<AcquisitionRoute> = new Set([
  'hands',
  'environment',
  'sink',
  'equipment',
]);

export function filmReel(state: SimState, pathogen: PathogenId): FilmReel {
  const { stays, transmissions } = state.trace;
  const staysOf = groupBy(stays, (s) => s.patientId);
  const caught = groupBy(
    transmissions.filter((x) => x.pathogen === pathogen),
    (x) => x.patientId,
  );
  const people = new Map(state.staff.map((s) => [s.id, { name: s.name, role: s.role }]));
  const carriage = new Map<PatientId, PathogenStatus | undefined>(
    [...Object.values(state.patients), ...state.departed].map((p) => [p.id, p.carriage[pathogen]]),
  );
  const positives = groupBy(
    state.lab.results.filter((r) => r.pathogen === pathogen && r.positive),
    (r) => r.patientId,
  );

  /** Cama de un paciente en un momento dado; si ya se ha ido, la última que tuvo. */
  const bedAt = (id: PatientId, tick: number): BedId | null =>
    staysOf.get(id)?.findLast((s) => s.from <= tick)?.bedId ?? null;

  /** Primer momento en que el equipo lo da por portador, contando desde que lo es. */
  const knownSince = (id: PatientId, tick: number, until: number): number | null => {
    const flagged = state.lab.known[id]?.alert?.includes(pathogen);
    if (flagged) return tick;
    const r = positives.get(id)?.find((x) => x.takenTick < until);
    return r ? Math.max(tick, r.resultTick) : null;
  };

  const carriers: FilmCarrier[] = [];
  const falseAlarms: FilmReel['falseAlarms'] = [];
  for (const [id, own] of staysOf) {
    const status = carriage.get(id);
    const arrived = own[0]!;
    const starts: Pick<Transmission, 'tick' | 'bedId' | 'route' | 'from' | 'staffId'>[] =
      caught.get(id) ??
      (status && status.colonizedTick !== null
        ? [
            {
              tick: arrived.from,
              bedId: arrived.bedId,
              route: status.acquiredBy === 'scripted' ? 'scripted' : 'import',
              from: null,
              staffId: null,
            },
          ]
        : []);
    if (starts.length === 0) {
      const wrong = positives.get(id)?.[0];
      if (wrong) falseAlarms.push({ patientId: id, tick: wrong.resultTick });
      continue;
    }
    starts.forEach((x, i) => {
      // Quien se limpió y lo vuelve a coger de su propia habitación no se lo ha pasado nadie.
      const from = x.from === id ? null : x.from;
      const next = starts[i + 1]?.tick ?? Infinity;
      const last = next === Infinity;
      const cleared = last && (status?.status === 'S' || status?.status === 'D') ? status.sinceTick : null;
      carriers.push({
        patientId: id,
        tick: x.tick,
        bedId: x.bedId,
        route: x.route,
        from,
        fromBed: from ? bedAt(from, x.tick) : null,
        staff: x.staffId ? (people.get(x.staffId) ?? null) : null,
        infectedTick:
          last && status?.infectedTick !== null && (status?.infectedTick ?? -1) >= x.tick
            ? status!.infectedTick
            : null,
        knownTick: knownSince(id, x.tick, next),
        clearedTick: last ? cleared : next,
        descendants: 0,
      });
    });
  }
  // En orden de contagio: dentro de la misma hora manda el orden en que ocurrió (primero quien ya venía con él).
  const order = new Map(transmissions.map((x, i) => [`${x.patientId}:${x.tick}`, i]));
  const rank = (c: FilmCarrier) => (WARD_ROUTES.has(c.route) ? order.get(`${c.patientId}:${c.tick}`)! : -1);
  carriers.sort((a, b) => a.tick - b.tick || rank(a) - rank(b));
  countDescendants(carriers);

  return {
    pathogen,
    endTick: state.tick,
    stays: structuredClone(stays),
    carriers,
    falseAlarms,
    deaths: state.departed
      .filter((d) => d.outcome === 'death')
      .map((d) => ({
        patientId: d.id,
        bedId: d.bedId,
        tick: d.leftTick,
        infection: d.deathCause?.kind === 'infection' && d.deathCause.pathogen === pathogen,
      })),
  };
}

function groupBy<T, K>(xs: readonly T[], key: (x: T) => K): Map<K, T[]> {
  const out = new Map<K, T[]>();
  for (const x of xs) {
    const k = key(x);
    const g = out.get(k);
    if (g) g.push(x);
    else out.set(k, [x]);
  }
  return out;
}

/** Cuántos portadores cuelgan de cada uno. Los contagios van en orden: basta recorrerlos hacia atrás. */
function countDescendants(carriers: FilmCarrier[]): void {
  for (let i = carriers.length - 1; i >= 0; i--) {
    const c = carriers[i]!;
    if (!c.from) continue;
    // Quien se lo pasó es el portador más reciente con ese paciente (puede haberlo cogido dos veces).
    const parent = carriers.findLast((p, k) => k < i && p.patientId === c.from);
    if (parent) parent.descendants += 1 + c.descendants;
  }
}
