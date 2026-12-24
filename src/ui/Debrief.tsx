import { useState } from 'preact/hooks';
import type { Debrief as DebriefData } from '../engine';
import { AchievementsSection } from './Achievements';
import { locale, t } from '../app/i18n';
import { newGame, toMenu } from '../app/launch';
import { debrief, futures, FUTURES, getSession, hasSession } from '../app/store';
import { summarizeFutures, type LinesReview } from '../engine';
import { LineChart } from './charts/LineChart';
import {
  EXPORT_VERSION,
  exportSummary,
  floorCrossings,
  pickLessons,
  usedCards,
  type CardId,
  type Lesson,
} from './debriefData';
import { cardsFor, STUDIES, studiesFor, studyUrl, type Verdict } from './evidence';
import { downloadJson, downloadPng, SERIES_COLORS, shareImage } from './exporting';
import { shareCard } from './shareCard';
import { orName } from './feedLine';
import { formatNumber, leverLabel } from './format';
import { ICON } from './glyphs';
import { Fold, More } from './Disclosure';
import { Icon, Logo, Stars, StatusBadge, type IconName } from './Icon';
import { Portrait } from './Portrait';
import { WardPlate, wardKey } from './WardPlate';
import { Film } from './film/Film';
import { TeacherDebrief } from './Teacher';

const MAX_DECISIONS = 40;

/** Columnas de la comparación, en orden (los textos están en i18n). */
const COMPARE_COLS = ['you', 'none', 'usual', 'expert'] as const;

const VERDICTS: readonly Verdict[] = ['supports', 'mixed', 'noEffect'];
const VERDICT_ICON: Record<Verdict, IconName> = { supports: 'check', mixed: 'info', noEffect: 'zoomOut' };

/** Una medida: para qué sirve, si se usó y qué encontraron los estudios (también los que no vieron efecto). */
function EvidenceCard({ id, used }: { id: CardId; used: boolean }) {
  const { scenario } = getSession().sim;
  const studies = studiesFor(id, scenario.pathogens[0]!.id);
  const tally = VERDICTS.map((v) => ({ v, n: studies.filter((s) => STUDIES[s].verdict === v).length }));
  return (
    <article class={`card${used ? ' card-used' : ''}`}>
      <h3>{t(`ui.debrief.card.${id}.title`)}</h3>
      {used && (
        <span class="chip chip-green">
          <Icon name="check" size={16} />
          {t('ui.debrief.used')}
        </span>
      )}
      <p>{t(`ui.debrief.card.${id}.body`, { site: t(`scenarios.${scenario.id}.site`) })}</p>
      <details class="more studies">
        <summary>
          <span>{t('ui.debrief.studies', { count: studies.length })}</span>
          {tally.map(
            ({ v, n }) =>
              n > 0 && (
                <span
                  key={v}
                  class={`verdict verdict-${v}`}
                  role="img"
                  aria-label={t('ui.debrief.verdictCount', { verdict: t(`ui.debrief.verdictOf.${v}`), n })}
                >
                  <Icon name={VERDICT_ICON[v]} size={16} />
                  {n}
                </span>
              ),
          )}
        </summary>
        <ul>
          {studies.map((s) => {
            const { cite, verdict } = STUDIES[s];
            return (
              <li key={s} class={`study verdict-${verdict}`}>
                <span class="verdict">
                  <Icon name={VERDICT_ICON[verdict]} size={16} />
                  {t(`ui.debrief.verdictOf.${verdict}`)}
                </span>
                <span class="study-text">{t(`ui.debrief.study.${s}`)}</span>
                <a href={studyUrl(s)} target="_blank" rel="noopener noreferrer">
                  {cite}
                </a>
              </li>
            );
          })}
        </ul>
      </details>
    </article>
  );
}

function lessonText(l: Lesson): string {
  switch (l.key) {
    case 'falsePositive':
      return `${t('ui.debrief.lesson.falsePositive', { week: l.week, zone: t(`ui.debrief.zone.${l.zone}`) })} ${t('ui.debrief.lesson.breakdown', l.cases)}`;
    case 'truePositive':
      return t('ui.debrief.lesson.truePositive', { week: l.week, zone: t(`ui.debrief.zone.${l.zone}`) });
    case 'detectionBias':
      return t('ui.debrief.lesson.detectionBias');
    case 'hidden':
      return t('ui.debrief.lesson.hidden', { count: l.never });
    case 'silent':
      return t('ui.debrief.lesson.silent', { count: l.real });
    case 'smallNumbers':
      return t('ui.debrief.lesson.smallNumbers', { pd: l.pd, step: l.step });
    case 'floors':
      return [
        t('ui.debrief.lesson.floors.carriers', { count: l.transfers, unflagged: l.unflagged }),
        l.readmissions > 0 ? t('ui.debrief.lesson.floors.readmissions', { count: l.readmissions }) : '',
        l.equipment > 0 ? t('ui.debrief.lesson.floors.equipment', { count: l.equipment }) : '',
        l.reached > 0 ? t('ui.debrief.lesson.floors.reached', { count: l.reached }) : '',
        t('ui.debrief.lesson.floors.barrier'),
      ]
        .filter(Boolean)
        .join(' ');
  }
}

function Compare({ d }: { d: DebriefData }) {
  const loc = locale.value;
  const r = d.result;
  const n = (v: number) => formatNumber(loc, v);
  const rows: [string, number, number, number | null, number | null][] = [
    [
      'acquired',
      r.player.acquired,
      r.counterfactual.acquired,
      d.usual?.acquired ?? null,
      d.expert?.acquired ?? null,
    ],
    [
      'infections',
      r.player.infections,
      r.counterfactual.infections,
      d.usual?.infections ?? null,
      d.expert?.infections ?? null,
    ],
    [
      'deaths',
      r.player.attributableDeaths,
      r.counterfactual.attributableDeaths,
      d.usual?.attributableDeaths ?? null,
      d.expert?.attributableDeaths ?? null,
    ],
  ];
  const range = summarizeFutures(futures.value);
  const spent = r.items.find((i) => i.id === 'cost')?.value ?? 0;
  const diff = r.counterfactual.acquired - r.player.acquired;
  return (
    <section class="db-section">
      <h2>{t('ui.debrief.compareTitle')}</h2>
      <div class="db-scroll">
        <table class="db-table db-compare">
          <thead>
            <tr>
              <th scope="col">{t('ui.debrief.col.measure')}</th>
              {COMPARE_COLS.map((c) => (
                <th key={c} scope="col" title={t(`ui.debrief.col.${c}`)}>
                  <span class="wide-only">{t(`ui.debrief.col.${c}`)}</span>
                  <span class="narrow-only">{t(`ui.debrief.colShort.${c}`)}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([id, you, none, usual, expert]) => (
              <tr key={id}>
                <th scope="row">{t(`ui.debrief.row.${id}`)}</th>
                <td class="you">{n(you)}</td>
                <td>{n(none)}</td>
                <td>{usual === null ? ICON.dash : n(usual)}</td>
                <td>{expert === null ? ICON.dash : n(expert)}</td>
              </tr>
            ))}
            <tr>
              <th scope="row">{t('ui.debrief.row.spent')}</th>
              <td class="you">{n(spent)}</td>
              <td>{n(0)}</td>
              <td>{d.usual ? n(d.usual.spent) : ICON.dash}</td>
              <td>{d.expert ? n(d.expert.spent) : ICON.dash}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class={`note ${diff > 0 ? 'note-green' : diff < 0 ? 'note-yellow' : ''}`}>
        <Icon name={diff > 0 ? 'decolonize' : diff < 0 ? 'warning' : 'surveillance'} size={20} />
        <strong>
          {diff > 0
            ? t('ui.debrief.avoided', { count: diff })
            : diff < 0
              ? t('ui.debrief.worse', { count: -diff })
              : t('ui.debrief.same')}
        </strong>
      </p>
      <More label={t('ui.debrief.howCompare')}>
        <p>{t('ui.debrief.compareNote')}</p>
        <p role="status">
          {range && range.n >= FUTURES
            ? t('ui.debrief.futures', {
                low: n(range.low),
                high: n(range.high),
                median: n(range.median),
                n: range.n,
                you: n(r.player.acquired),
              })
            : t('ui.debrief.futuresComputing', { done: futures.value.length, n: FUTURES })}
        </p>
      </More>
    </section>
  );
}

/** Por qué murieron los pacientes (verdad) y lo que se hizo para evitarlo. */
function Deaths({ d }: { d: DebriefData }) {
  const { deaths } = d;
  const rows = (Object.keys(deaths.byCause) as (keyof typeof deaths.byCause)[]).filter(
    (k) => deaths.byCause[k] > 0,
  );
  return (
    <Fold
      icon="severity"
      label={t('ui.debrief.deaths.title')}
      note={t('ui.debrief.note.total', { count: deaths.total })}
    >
      {deaths.total === 0 ? (
        <p>{t('ui.debrief.deaths.none')}</p>
      ) : (
        <>
          <p>{t('ui.debrief.deaths.summary', { count: deaths.total })}</p>
          <table class="db-table">
            <thead>
              <tr>
                <th scope="col">{t('ui.debrief.deaths.col.cause')}</th>
                <th scope="col">{t('ui.debrief.deaths.col.count')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((k) => (
                <tr key={k}>
                  <th scope="row">
                    {t(k === 'infection' ? 'ui.death.cause.infectionAny' : `ui.death.cause.${k}`)}
                  </th>
                  <td>{deaths.byCause[k]}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {deaths.infectionUndetected > 0 && (
            <p class="note note-yellow">
              <Icon name="warning" size={20} />
              {t('ui.debrief.deaths.undetected', { count: deaths.infectionUndetected })}
            </p>
          )}
        </>
      )}
      {deaths.escalations > 0 && (
        <p>{t('ui.debrief.deaths.care', { escalations: deaths.escalations, rescued: deaths.rescued })}</p>
      )}
    </Fold>
  );
}

/** Cada bacteriemia como una cadena de eslabones, con los puntos donde se podía haber cortado. */
function LinesChains({ d }: { d: DebriefData }) {
  const r = d.lines;
  if (!r) return null;
  const day = (tick: number) => Math.floor(tick / 24) + 1;
  const linkText = (l: LinesReview['cases'][number]['links'][number]): string | null => {
    const detail = l.detail === undefined ? '' : String(l.detail);
    switch (l.kind) {
      case 'lineInserted':
      case 'cultureOrdered':
      case 'gram':
        return null; // ruido: solo cuentan los eslabones que cambian el curso
      case 'lineLong':
        return t('ui.debrief.lines.link.lineLong', { days: detail });
      case 'phlebitis':
        return t('ui.debrief.lines.link.phlebitis', { grade: detail });
      case 'lineRemoved':
        return t(`ui.debrief.lines.link.lineRemoved.${detail === 'cvc' ? 'cvc' : 'pvc'}`);
      case 'therapyStarted':
        return t('ui.debrief.lines.link.therapyStarted', { regimen: t(`ui.lines.regimen.${detail}`) });
      case 'therapyIneffective':
        return t('ui.debrief.lines.link.therapyIneffective', { regimen: t(`ui.lines.regimen.${detail}`) });
      case 'antibiogram':
        return t(`ui.debrief.lines.link.antibiogram.${detail === 'MRSA' ? 'mrsa' : 'mssa'}`);
      case 'imaging': {
        const [test, pos] = detail.split(':');
        return t(`ui.debrief.lines.link.imaging.${pos === '1' ? 'positive' : 'negative'}`, {
          test: t(`ui.lines.tests.${test}`),
        });
      }
      case 'bacteremia':
        return t(`ui.debrief.lines.link.bacteremia.${detail === 'cvc' ? 'cvc' : 'pvc'}`);
      case 'relapse':
        return t('ui.debrief.lines.link.relapse');
      default:
        return t(`ui.debrief.lines.link.${l.kind}`);
    }
  };
  const bpText = (b: LinesReview['cases'][number]['breakpoints'][number]): string => {
    switch (b.kind) {
      case 'longDwell':
      case 'lateSigns':
      case 'signsIgnored':
      case 'lateCulture':
        return t(`ui.debrief.lines.bp.${b.kind}`, { days: b.days });
      case 'lateTherapy':
        return b.days === null
          ? t('ui.debrief.lines.bp.noTherapy')
          : t('ui.debrief.lines.bp.lateTherapy', { days: b.days });
      case 'focusKept':
        return b.days === null
          ? t('ui.debrief.lines.bp.focusNever')
          : t('ui.debrief.lines.bp.focusKept', { days: b.days });
      case 'wrongRegimen':
        return t('ui.debrief.lines.bp.wrongRegimen', { regimen: t(`ui.lines.regimen.${b.regimen}`) });
      case 'missedComplication':
        return t(`ui.debrief.lines.bp.missed.${b.stage}`);
      case 'shortCourse':
        return t('ui.debrief.lines.bp.shortCourse');
      default:
        return t(`ui.debrief.lines.bp.${b.kind}`);
    }
  };
  return (
    <Fold
      icon="device"
      label={t('ui.debrief.lines.title')}
      note={t('ui.debrief.lines.note', { count: r.bacteremias })}
    >
      <p>
        {t('ui.debrief.lines.summary', {
          phlebitis: r.phlebitis,
          bacteremias: r.bacteremias,
          endocarditis: r.endocarditis,
          metastatic: r.metastatic,
        })}
      </p>
      <p class="note">
        <Icon name="info" size={20} />
        {t('ui.debrief.lines.reality', { months: r.reality.monthsPerCase, factor: r.reality.amplification })}
      </p>
      {r.needlessBroadDays > 0 && (
        <p class="note note-yellow">
          <Icon name="antibiotics" size={20} />
          {t('ui.debrief.lines.pressure', { days: r.needlessBroadDays, pressure: r.pressure })}
        </p>
      )}
      {r.cases.length === 0 && <p>{t('ui.debrief.lines.none')}</p>}
      {r.cases.map((c) => (
        <article class="chain" key={c.patientId}>
          <h4>
            {t('ui.debrief.lines.case', {
              id: c.patientId,
              organism: t(`ui.debrief.lines.organism.${c.resistant ? 'mrsa' : 'mssa'}`),
              outcome: t(`ui.debrief.lines.outcome.${c.outcome}`),
            })}
          </h4>
          <ol class="chain-links">
            {c.links.map((l, i) => {
              const text = linkText(l);
              return text ? (
                <li key={i}>
                  <span class="chain-day">{t('ui.debrief.lines.day', { day: day(l.tick) })}</span> {text}
                </li>
              ) : null;
            })}
          </ol>
          {c.breakpoints.length > 0 ? (
            <>
              <strong>{t('ui.debrief.lines.breakpoints')}</strong>
              <ul class="db-list">
                {c.breakpoints.map((b, i) => (
                  <li key={i}>{bpText(b)}</li>
                ))}
              </ul>
            </>
          ) : (
            <p class="muted">{t('ui.debrief.lines.clean')}</p>
          )}
        </article>
      ))}
      <More label={t('ui.info.why')}>{t('ui.debrief.lines.why')}</More>
    </Fold>
  );
}

/** El edificio entero: cada planta por dentro y por dónde entró el microorganismo en cada una. */
function HospitalSection({ d }: { d: DebriefData }) {
  const h = d.hospital;
  if (!h) return null;
  const c = floorCrossings(h);
  const name = (id: string) => t(`ui.floors.names.${id}`);
  return (
    <Fold icon="lift" label={t('ui.debrief.hospital.title')}>
      <div class="db-scroll">
        <table class="db-table">
          <thead>
            <tr>
              <th scope="col">{t('ui.debrief.hospital.col.floor')}</th>
              <th scope="col">{t('ui.debrief.hospital.col.admissions')}</th>
              <th scope="col">{t('ui.debrief.hospital.col.acquired')}</th>
              <th scope="col">{t('ui.debrief.hospital.col.detected')}</th>
              <th scope="col">{t('ui.debrief.hospital.col.deaths')}</th>
            </tr>
          </thead>
          <tbody>
            {[...h.units]
              .sort((a, b) => b.level - a.level)
              .map((u) => (
                <tr key={u.unitId} class={u.mission ? 'db-mission' : undefined}>
                  <th scope="row">
                    {name(u.unitId)}
                    {u.mission && (
                      <span class="db-mission-mark" title={t('ui.floors.mission')}>
                        <Icon name="outbreak" size={16} />
                        <span class="sr-only">{t('ui.floors.mission')}</span>
                      </span>
                    )}
                  </th>
                  <td>{u.admissions}</td>
                  <td>{u.acquired}</td>
                  <td>{u.detected}</td>
                  <td>{u.deaths}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      <p>
        {h.crossings.length === 0
          ? t('ui.debrief.hospital.noCrossings')
          : t('ui.debrief.hospital.crossings', {
              transfers: c.transfers,
              unflagged: c.unflagged,
              readmissions: c.readmissions,
              equipment: c.equipment,
            })}
      </p>
      {h.reachedFloors.length > 0 && (
        <p class="note note-yellow">
          <Icon name="warning" size={20} />
          {t('ui.debrief.hospital.reached', { floors: h.reachedFloors.map(name).join(', ') })}
        </p>
      )}
      <p class="muted small">{t('ui.debrief.hospital.note')}</p>
    </Fold>
  );
}

/** Los quirófanos por dentro: cuántos pacientes sembró cada uno y cuántos se infectaron. */
function OperatingRoomsReview({ d }: { d: DebriefData }) {
  if (d.operatingRooms.length === 0) return null;
  return (
    <Fold icon="surgical" label={t('ui.debrief.or.title')}>
      <table class="db-table">
        <thead>
          <tr>
            <th scope="col">{t('ui.debrief.or.col.room')}</th>
            <th scope="col">{t('ui.debrief.or.col.cases')}</th>
            <th scope="col">{t('ui.debrief.or.col.seeded')}</th>
            <th scope="col">{t('ui.debrief.or.col.infected')}</th>
          </tr>
        </thead>
        <tbody>
          {d.operatingRooms.map((o) => (
            <tr key={o.roomId}>
              <th scope="row">{orName(o.roomId)}</th>
              <td>{o.cases}</td>
              <td>{o.seeded}</td>
              <td>{o.infected}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p class="muted small">{t('ui.debrief.or.note')}</p>
    </Fold>
  );
}

/** La central de esterilización por dentro: qué ciclos fallaron y adónde fue su material. */
const STERILE_ROWS = [
  'lots',
  'failed',
  'failedUsed',
  'exposedCases',
  'exposedInfected',
  'suspendedHours',
  'recalls',
  'untraced',
] as const;

function SterilizationReviewFold({ d }: { d: DebriefData }) {
  const s = d.sterilization;
  if (!s) return null;
  return (
    <Fold icon="autoclave" label={t('ui.debrief.sterile.title')}>
      <table class="db-table">
        <tbody>
          {STERILE_ROWS.map((row) => (
            <tr key={row}>
              <th scope="row">{t(`ui.debrief.sterile.row.${row}`)}</th>
              <td>{s[row]}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p class="muted small">{t('ui.debrief.sterile.note')}</p>
    </Fold>
  );
}

const BUILDING_ROWS = ['airCases', 'waterCases', 'protectedDays', 'exposedDays', 'flushes'] as const;

/** El edificio por dentro: lo que de verdad hubo en el aire y en el agua, y qué se hizo con ello. */
function BuildingReviewFold({ d }: { d: DebriefData }) {
  const b = d.building;
  if (!b) return null;
  const pct = (x: number) => `${Math.round(x * 100)} %`;
  return (
    <Fold icon="air" label={t('ui.debrief.building.title')}>
      <table class="db-table">
        <tbody>
          {BUILDING_ROWS.map((row) => (
            <tr key={row}>
              <th scope="row">{t(`ui.debrief.building.row.${row}`)}</th>
              <td>{b[row]}</td>
            </tr>
          ))}
          <tr>
            <th scope="row">{t('ui.debrief.building.row.spores')}</th>
            <td>{t('ui.debrief.building.peak', { peak: pct(b.spores.peak), final: pct(b.spores.final) })}</td>
          </tr>
          <tr>
            <th scope="row">{t('ui.debrief.building.row.water')}</th>
            <td>{t('ui.debrief.building.peak', { peak: pct(b.water.peak), final: pct(b.water.final) })}</td>
          </tr>
          <tr>
            <th scope="row">{t('ui.debrief.building.row.measures')}</th>
            <td>
              {[b.sealed ? t('ui.building.sealed') : '', b.hepa ? t('ui.building.hepaOn') : '']
                .filter(Boolean)
                .join(' · ') || t('ui.debrief.building.nothing')}
            </td>
          </tr>
        </tbody>
      </table>
      <p class="muted small">{t('ui.debrief.building.note')}</p>
    </Fold>
  );
}

const FRONTDOOR_ROWS = [
  'crowdedHours',
  'peakWaiting',
  'corridorCases',
  'doorTests',
  'doorPositives',
  'studies',
  'onDirty',
  'cases',
] as const;

/** Urgencias y radiología por dentro: la cola, el pasillo y la mesa del TC. */
function FrontDoorReviewFold({ d }: { d: DebriefData }) {
  const f = d.frontdoor;
  if (!f) return null;
  return (
    <Fold icon="stretcher" label={t('ui.debrief.frontdoor.title')}>
      <table class="db-table">
        <tbody>
          {FRONTDOOR_ROWS.map((row) => (
            <tr key={row}>
              <th scope="row">{t(`ui.debrief.frontdoor.row.${row}`)}</th>
              <td>{f[row]}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p class="muted small">{t('ui.debrief.frontdoor.note')}</p>
    </Fold>
  );
}

function Reality({ d }: { d: DebriefData }) {
  const day = (i: number) => `${t('ui.debrief.axisDay')} ${i + 1}`;
  return (
    <Fold
      icon="surveillance"
      label={t('ui.debrief.realityTitle')}
      note={t('ui.debrief.note.detected', {
        detected: d.detection.detectedCarriers,
        real: d.detection.realCarriers,
      })}
    >
      <p>
        {t('ui.debrief.detection', {
          real: d.detection.realCarriers,
          detected: d.detection.detectedCarriers,
          never: d.detection.neverDetected,
        })}
      </p>
      <p>
        {d.hygiene.observed === null || d.hygiene.realAuditedWeeks === null
          ? t('ui.debrief.hygieneNoAudit', { real: Math.round(d.hygiene.real * 100) })
          : t('ui.debrief.hygiene', {
              observed: Math.round(d.hygiene.observed * 100),
              real: Math.round(d.hygiene.realAuditedWeeks * 100),
              overall: Math.round(d.hygiene.real * 100),
            })}
      </p>
      <div class="chart-pair">
        <LineChart
          title={t('ui.debrief.realityChart')}
          xLabel={t('ui.debrief.axisDay')}
          yLabel={t('ui.debrief.axisPatients')}
          xName={day}
          series={[
            {
              id: 'real',
              label: t('ui.debrief.series.real'),
              short: t('ui.debrief.series.realShort'),
              color: SERIES_COLORS.none,
              values: d.timeline.map((x) => x.real.colonized + x.real.infected),
            },
            {
              id: 'known',
              label: t('ui.debrief.series.known'),
              short: t('ui.debrief.series.knownShort'),
              color: SERIES_COLORS.you,
              values: d.timeline.map((x) => x.knownPositive),
            },
          ]}
        />
        <LineChart
          title={t('ui.debrief.cumChart')}
          xLabel={t('ui.debrief.axisDay')}
          yLabel={t('ui.debrief.axisCases')}
          xName={day}
          series={[
            {
              id: 'you',
              label: t('ui.debrief.series.you'),
              color: SERIES_COLORS.you,
              values: d.timeline.map((x) => x.real.cumAcquired),
            },
            {
              id: 'none',
              label: t('ui.debrief.series.none'),
              color: SERIES_COLORS.none,
              dashed: true,
              values: d.timeline.map((x) => x.counterfactual?.cumAcquired ?? null),
            },
            ...(d.expert
              ? [
                  {
                    id: 'expert',
                    label: t('ui.debrief.series.expert'),
                    color: SERIES_COLORS.expert,
                    values: d.timeline.map((x) => x.expert?.cumAcquired ?? null),
                  },
                ]
              : []),
          ]}
        />
      </div>
    </Fold>
  );
}

function Decisions({ d }: { d: DebriefData }) {
  const shown = d.decisions.slice(0, MAX_DECISIONS);
  const rest = d.decisions.length - shown.length;
  return (
    <Fold icon="actions" label={t('ui.debrief.decisionsTitle')} note={d.decisions.length}>
      {shown.length === 0 ? (
        <p class="muted">{t('ui.debrief.noDecisions')}</p>
      ) : (
        <ol class="db-list">
          {shown.map((x, i) => (
            <li key={i} class={x.rejected ? 'muted' : ''}>
              {t('ui.debrief.decision', {
                day: Math.floor(x.tick / 24) + 1,
                hour: String(x.tick % 24).padStart(2, '0'),
                action: actionLabel(x.action),
              })}
              {x.rejected && ` (${t('ui.debrief.rejected', { reason: t(`ui.reasons.${x.rejected}`) })})`}
            </li>
          ))}
        </ol>
      )}
      {rest > 0 && <p class="muted small">{t('ui.debrief.more', { count: rest })}</p>}
      <h3>{t('ui.debrief.eventsTitle')}</h3>
      <ul class="db-list">
        {d.events.map((e) => (
          <li key={e.id}>
            {t('ui.debrief.eventLine', {
              title: t(`events.${e.eventId}.title`),
              option: t(`events.${e.eventId}.options.${e.option}`, e.data),
            })}
            {e.auto && <span class="muted"> {t('ui.debrief.auto')}</span>}
          </li>
        ))}
      </ul>
    </Fold>
  );
}

function actionLabel(a: DebriefData['decisions'][number]['action']): string {
  const base = t(`ui.actionNames.${a.type}`);
  if (a.type === 'setBundle') return `${base} (${leverLabel(t, `bundle:${a.bundle}`)})`;
  if ('enabled' in a) return `${base}: ${a.enabled ? t('ui.actions.on') : t('ui.actions.off')}`;
  if (a.type === 'setAdmissionsOpen')
    return `${base}: ${a.open ? t('ui.actions.admissionsOpen') : t('ui.actions.admissionsClosed')}`;
  if ('bedId' in a) return `${base} (${a.bedId})`;
  return base;
}

function Alerts({ d }: { d: DebriefData }) {
  return (
    <Fold
      icon="alerts"
      label={t('ui.debrief.alertsTitle')}
      note={d.alerts.length || t('ui.debrief.note.none')}
    >
      {d.alerts.length === 0 ? (
        <p class="muted">{t('ui.debrief.noAlerts')}</p>
      ) : (
        <ul class="db-list">
          {d.alerts.map((a) => (
            <li key={a.alert.id}>
              <strong class={a.verdict === 'truePositive' ? 'good' : 'warn'}>
                {t(`ui.debrief.verdict.${a.verdict}`)}
              </strong>
              {'. '}
              {t('ui.debrief.alertLine', {
                week: a.alert.week + 1,
                metric: t(`ui.alerts.metric.${a.alert.metric}`),
                real: a.realCasesInAlert,
                cases: a.casesInAlert,
              })}{' '}
              {t(`ui.debrief.zone.${a.funnelZone}`)}
            </li>
          ))}
        </ul>
      )}
    </Fold>
  );
}

/** Cifra grande del resumen. */
function Tile({ value, label, tone }: { value: string; label: string; tone: '' | 'good' | 'warn' }) {
  return (
    <li class={tone}>
      <strong>{value}</strong>
      <span>{label}</span>
    </li>
  );
}

/** Imagen del resultado: en el móvil abre el menú de compartir y en el ordenador se descarga. */
function Share({ label, make, filename }: { label: string; make: () => Promise<Blob>; filename: string }) {
  const [state, setState] = useState<'idle' | 'busy' | 'shared' | 'saved' | 'failed'>('idle');
  const run = async () => {
    setState('busy');
    try {
      setState(await shareImage(await make(), filename));
    } catch {
      setState('failed');
    }
  };
  return (
    <span class="db-share">
      <button type="button" class="btn" disabled={state === 'busy'} onClick={() => void run()}>
        <Icon name="share" size={20} />
        {label}
      </button>
      <span class="share-status" role="status">
        {(state === 'saved' || state === 'failed') && t(`ui.debrief.share.${state}`)}
      </span>
    </span>
  );
}

export function Debrief() {
  const d = debrief.value;
  const loc = locale.value;
  if (!d || !hasSession()) {
    return (
      <main class="debrief">
        <p class="db-computing" role="status">
          <Icon name="wait" />
          {t('ui.debrief.computing')}
        </p>
      </main>
    );
  }
  const sim = getSession().sim;
  const seed = sim.state.seed;
  const r = d.result;
  const used = usedCards(d.decisions);
  // Primero, lo que se usó en la partida.
  const cards = cardsFor(sim.scenario).sort((a, b) => Number(used.has(b)) - Number(used.has(a)));
  const weeks = sim.getView().surveillance.weeks.filter((w) => !w.partial);
  const pdWeek = weeks.length ? weeks.reduce((a, w) => a + w.patientDays, 0) / weeks.length : 0;
  const lessons = pickLessons(d, pdWeek);
  const n = (v: number) => formatNumber(loc, v);
  const avoided = r.counterfactual.acquired - r.player.acquired;
  const hidden = d.detection.neverDetected;
  const fileBase = `brote-${sim.scenario.id}-${seed}`;

  return (
    <main class="debrief">
      <div class="db-inner">
        <div class="db-brand">
          <Logo />
          <button type="button" class="btn btn-sm" onClick={toMenu}>
            <Icon name="exit" size={18} />
            {t('ui.debrief.menu')}
          </button>
        </div>
        <header class="db-header">
          <div class="ward-heading">
            <WardPlate id={sim.scenario.id} large />
            <div>
              <span class="ward-heading-name">{t(`ui.floors.names.${sim.scenario.id}`)}</span>
              <h1>{t('ui.debrief.title')}</h1>
              <p class="muted">
                {t(`ui.debrief.outcome.${r.outcome.reason}`, { day: Math.floor(r.outcome.tick / 24) })}
                {' · '}
                {t('ui.debrief.seed', { seed })}
              </p>
            </div>
          </div>
          <div class="db-score">
            <Stars count={r.stars} label={t('ui.end.stars', { count: r.stars })} size={56} />
            <strong>{t('ui.end.score', { score: n(r.score) })}</strong>
            <Share
              label={t('ui.debrief.share.button')}
              make={() => shareCard(d, sim.scenario.id, wardKey(sim.scenario.id), t, loc)}
              filename={`noso-${sim.scenario.id}-${seed}.png`}
            />
          </div>
        </header>

        <ul class="db-tiles" aria-label={t('ui.debrief.tile.label')}>
          <Tile
            value={n(Math.abs(avoided))}
            label={t(avoided < 0 ? 'ui.debrief.tile.extra' : 'ui.debrief.tile.avoided')}
            tone={avoided > 0 ? 'good' : avoided < 0 ? 'warn' : ''}
          />
          <Tile value={n(hidden)} label={t('ui.debrief.tile.hidden')} tone={hidden > 0 ? 'warn' : 'good'} />
          <Tile value={n(r.player.attributableDeaths)} label={t('ui.debrief.tile.deaths')} tone="" />
        </ul>

        <Film d={d} />

        <div class="db-two">
          <section class="db-section">
            <h2>{t('ui.debrief.objectives')}</h2>
            <ul class="objectives">
              {r.objectives.map((o) => (
                <li key={o.id}>
                  <StatusBadge kind={o.met ? 'negative' : 'missed'} size={28} />
                  <More label={t(`ui.briefing.short.${o.id}`)}>
                    {o.id === 'earlyDetection' && o.value === null
                      ? t(`ui.debrief.objective.earlyDetection${o.outbreak ? 'None' : 'NoOutbreak'}`, {
                          target: o.target ?? 0,
                        })
                      : t(`ui.debrief.objective.${o.id}`, {
                          value: formatNumber(loc, o.value ?? 0, o.id === 'noClosure' ? 1 : 0),
                          target: o.target ?? 0,
                          deaths: o.deaths ?? 0,
                        })}
                  </More>
                  <strong class={o.met ? 'good' : 'error'}>
                    {o.met ? t('ui.debrief.met') : t('ui.debrief.unmet')}
                  </strong>
                </li>
              ))}
            </ul>
            {r.stars === 0 && r.objectives.some((o) => o.met) && (
              <p class="muted small">{t('ui.debrief.starsRule')}</p>
            )}
          </section>
          <section class="db-section">
            <h2>{t('ui.debrief.keyLesson')}</h2>
            <div class="speaker">
              <Portrait id="microbiologist" size={72} />
              <div>
                <p>{lessons[0] && lessonText(lessons[0])}</p>
                {lessons.length > 1 && (
                  <More label={t('ui.debrief.moreLessons')}>
                    <ul class="db-list">
                      {lessons.slice(1).map((l, i) => (
                        <li key={i}>{lessonText(l)}</li>
                      ))}
                    </ul>
                  </More>
                )}
              </div>
            </div>
          </section>
        </div>

        <Compare d={d} />

        <section class="db-section">
          <h2>{t('ui.debrief.detailTitle')}</h2>
          <div class="folds">
            <Fold
              icon="check"
              label={t('ui.debrief.scoreTitle')}
              note={t('ui.debrief.points', { points: n(r.score) })}
            >
              <table class="db-table">
                <tbody>
                  {r.items.map((i) => (
                    <tr key={i.id}>
                      <th scope="row">
                        {t(`ui.debrief.item.${i.id}`, {
                          value: formatNumber(loc, i.value, i.value % 1 ? 1 : 0),
                        })}
                      </th>
                      <td>{t('ui.debrief.points', { points: formatNumber(loc, i.points) })}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p class="muted small">{t('ui.debrief.starsRule')}</p>
            </Fold>
            <Reality d={d} />
            <Deaths d={d} />
            <LinesChains d={d} />
            <OperatingRoomsReview d={d} />
            <SterilizationReviewFold d={d} />
            <BuildingReviewFold d={d} />
            <FrontDoorReviewFold d={d} />
            <HospitalSection d={d} />
            <AchievementsSection scenarioId={sim.scenario.id} />
            <Alerts d={d} />
            <Decisions d={d} />
            <Fold icon="hygiene" label={t('ui.debrief.evidenceTitle')}>
              <p class="muted small">{t('ui.debrief.evidenceNote')}</p>
              <div class="cards">
                {cards.map((id) => (
                  <EvidenceCard key={id} id={id} used={used.has(id)} />
                ))}
              </div>
            </Fold>
            <TeacherDebrief
              scenarioId={sim.scenario.id}
              seed={seed}
              stars={r.stars}
              score={r.score}
              acquired={r.player.acquired}
              infections={r.player.infections}
              deaths={r.player.attributableDeaths}
            />
            <Fold icon="download" label={t('ui.debrief.exportTitle')}>
              <div class="db-actions">
                <button
                  type="button"
                  class="btn"
                  onClick={() =>
                    downloadJson(
                      exportSummary(d, {
                        scenario: sim.scenario.id,
                        seed,
                        locale: loc,
                        version: EXPORT_VERSION,
                      }),
                      `${fileBase}.json`,
                    )
                  }
                >
                  <Icon name="download" />
                  {t('ui.debrief.exportJson')}
                </button>
                <button
                  type="button"
                  class="btn"
                  onClick={() => downloadPng(d, t, loc, seed, `${fileBase}.png`)}
                >
                  <Icon name="download" />
                  {t('ui.debrief.exportPng')}
                </button>
              </div>
            </Fold>
          </div>
        </section>

        <footer class="db-actions">
          <button
            type="button"
            class="btn btn-primary btn-lg"
            onClick={() => newGame({ scenarioId: sim.scenario.id, seed, tutorial: false })}
          >
            <Icon name="repeat" />
            {t('ui.debrief.again')}
          </button>
          <button type="button" class="btn btn-lg" onClick={toMenu}>
            {t('ui.debrief.menu')}
          </button>
        </footer>
      </div>
    </main>
  );
}
