import type { ComponentChildren } from 'preact';
import { useId, useState } from 'preact/hooks';
import { More } from '../Disclosure';
import { openBriefing } from '../Briefing';
import type {
  Action,
  BuildingView,
  FrontDoorView,
  BundleId,
  Cost,
  HospitalView,
  SimView,
  SterilizationView,
} from '../../engine';
import { locale, t } from '../../app/i18n';
import {
  dispatch,
  dispatchHospital,
  getSession,
  hospitalView,
  isPending,
  onMissionFloor,
  pendingActions,
  selectedBed,
  viewedScenario,
  walkMode,
} from '../../app/store';
import { checkableBeds, recentCleaning, useTool } from '../../app/tools';
import { caseRows, situation } from '../surveillance/derive';
import { Suggestions } from '../surveillance/Suggestions';
import { toggleLamp } from '../../app/walk';
import { floorName } from '../FloorPanel';
import { formatCost, type CostUnit } from '../format';
import { handsDone, orName } from '../feedLine';
import { Run } from './Run';
import { Icon } from '../Icon';
import { prefersReducedMotion } from '../../game/keyboard';

const TURNOVER_MODES = ['standard', 'thorough'] as const;
const RELEASE_MODES = ['wait', 'early'] as const;
const IMAGING_ORDERS = ['asRequested', 'carriersLast'] as const;
const BUNDLE_IDS: readonly BundleId[] = ['cvc', 'urinary', 'mv', 'ssi'];

interface RowProps {
  label: string;
  hint: string;
  cost?: Cost;
  unit?: CostUnit;
  status?: string;
  /** La medida está activa: la fila se resalta. */
  on?: boolean;
  /** Va debajo, a todo el ancho: para lo que no cabe junto al texto. */
  below?: ComponentChildren;
  children: ComponentChildren;
}

export function Row({ label, hint, cost, unit, status, on = false, below, children }: RowProps) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <li class={`action-row${on ? ' action-on' : ''}${below ? ' action-tall' : ''}`}>
      <div class="action-text">
        <span class="action-head">
          <span class="action-label">{label}</span>
          <button
            type="button"
            class="info-btn"
            aria-expanded={open}
            aria-controls={id}
            aria-label={t('ui.info.about', { name: label })}
            title={t('ui.info.about', { name: label })}
            onClick={() => setOpen(!open)}
          />
        </span>
        {/* Siempre a la vista (dos líneas); la «i» o un toque la abren entera. */}
        <span class={`action-hint${open ? '' : ' is-clamped'}`} id={id} onClick={() => setOpen(!open)}>
          {hint}
        </span>
        <span class="action-meta">
          {cost && <span class="cost">{formatCost(t, locale.value, cost, unit)}</span>}
          {status && <span class="action-status">{status}</span>}
        </span>
      </div>
      <div class="action-controls">{children}</div>
      {below}
    </li>
  );
}

/** Interruptor: muestra el estado actual y envía la orden contraria. */
function Switch({ on, action, label }: { on: boolean; action: (enabled: boolean) => Action; label: string }) {
  const target = action(!on);
  const pending = isPending((a) => JSON.stringify(a) === JSON.stringify(target));
  return (
    <button
      type="button"
      class={`switch${pending ? ' switch-pending' : ''}`}
      role="switch"
      aria-checked={on}
      aria-label={label}
      aria-busy={pending}
      disabled={pending}
      title={pending ? t('ui.actions.queued') : on ? t('ui.actions.on') : t('ui.actions.off')}
      onClick={() => dispatch(target)}
    />
  );
}

/** El interruptor, con su estado en palabras debajo. */
function Toggle(props: Parameters<typeof Switch>[0]) {
  return (
    <span class="switch-stack">
      <Switch {...props} />
      <span class={`switch-state${props.on ? ' is-on' : ''}`} aria-hidden="true">
        {props.on ? t('ui.actions.on') : t('ui.actions.off')}
      </span>
    </span>
  );
}

const SECTION_ICON = {
  screening: 'screening',
  hygiene: 'hygiene',
  organisation: 'organisation',
  environment: 'environment',
  antibiotics: 'antibiotics',
  outbreak: 'outbreak',
  surgery: 'surgical',
  sterilization: 'autoclave',
  building: 'air',
  frontdoor: 'stretcher',
  hospital: 'transfer',
} as const;

function Section({ id, children }: { id: keyof typeof SECTION_ICON; children: ComponentChildren }) {
  return (
    <section class="action-section" aria-labelledby={`sec-${id}`}>
      <h3 id={`sec-${id}`}>
        <span class={`section-icon section-${id}`}>
          <Icon name={SECTION_ICON[id]} size={20} />
        </span>
        {t(`ui.actions.sections.${id}`)}
      </h3>
      <ul>{children}</ul>
    </section>
  );
}

type SectionId = keyof typeof SECTION_ICON;

/** Cuántas medidas hay en marcha en cada apartado: se ve sin recorrer la lista. */
function activeCount(v: SimView, hv: HospitalView | null): Partial<Record<SectionId, number>> {
  const L = v.levers;
  const count = (...on: (boolean | undefined)[]) => on.filter(Boolean).length;
  return {
    screening: count(
      v.lab.screening.onAdmission,
      v.lab.screening.weekly,
      v.lab.screening.method === 'pcr',
      L.followUp,
    ),
    hygiene: count(L.audit.active, L.soapWater, v.bedside.watching !== null),
    organisation: count(L.cohort, !v.admissionsOpen),
    environment: count(L.reinforcedCleaning),
    antibiotics: count(
      L.stewardship.active,
      v.lineCare?.active,
      ...BUNDLE_IDS.map((b) => L.bundles[b].active),
    ),
    surgery: count(v.operatingRooms.length > 0 && v.orTurnover === 'thorough'),
    outbreak: count(L.investigationTick !== null),
    hospital: count(hv?.equipmentReinforced),
  };
}

/**
 * Lo primero de la lista: qué conviene hacer ahora, con lo que se sabe. Sale de la misma lectura que «Vigilancia», y sin
 * nada que proponer lo dice sin prometer que todo va bien.
 */
function Now({
  view: v,
  mission,
  notice,
}: {
  view: SimView;
  mission: boolean;
  notice: { text: string; overdue: boolean } | null;
}) {
  const sit = situation(v, caseRows(v));
  // Abrir la investigación solo se puede en la planta de la misión.
  const list = sit.suggestions.filter((x) => mission || x.id !== 'investigate');
  return (
    <section class={`now now-${notice?.overdue ? 'signal' : sit.level}`} aria-labelledby="now-title">
      <h3 id="now-title">{t('ui.actions.now.title')}</h3>
      {notice && (
        <div class="now-notice" role="status">
          <Icon name="warning" size={18} />
          <span>{notice.text}</span>
          <Run
            action={{ type: 'communicate', to: 'publicHealth' }}
            label={t('ui.actions.verb.publicHealth')}
            name={t('ui.actions.items.publicHealth.label')}
          />
        </div>
      )}
      {list.length > 0 && <Suggestions view={v} list={list} />}
      {!notice && list.length === 0 && <p class="muted">{t('ui.actions.now.none')}</p>}
    </section>
  );
}

/** Índice de apartados: con más de veinte medidas, se va directo a la que se busca. */
function Jump({ ids, active }: { ids: SectionId[]; active: Partial<Record<SectionId, number>> }) {
  return (
    <nav class="action-jump" aria-label={t('ui.actions.jump')}>
      {ids.map((id) => (
        <button
          key={id}
          type="button"
          aria-label={
            active[id]
              ? `${t(`ui.actions.sections.${id}`)}: ${t('ui.actions.now.active', { count: active[id] })}`
              : t(`ui.actions.sections.${id}`)
          }
          title={t(`ui.actions.sections.${id}`)}
          onClick={() => {
            const title = document.getElementById(`sec-${id}`);
            title?.scrollIntoView({ block: 'start', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
          }}
        >
          <span class={`section-icon section-${id}`}>
            <Icon name={SECTION_ICON[id]} size={20} />
            {!!active[id] && <i class="jump-count">{active[id]}</i>}
          </span>
          <span class="jump-label">{t(`ui.actions.short.${id}`)}</span>
        </button>
      ))}
    </nav>
  );
}

const ITEM_IDS = [
  'admissionScreening',
  'weeklyScreening',
  'screeningMethod',
  'pointPrevalence',
  'followUp',
  'campaign',
  'audit',
  'coach',
  'soapWater',
  'cohort',
  'admissions',
  'reinforcedCleaning',
  'lamp',
  'stewardship',
  'bundles',
  'lineCare',
  'investigation',
  'typing',
  'management',
  'publicHealth',
  'equipment',
  'vaccination',
] as const;
type ItemId = (typeof ITEM_IDS)[number];
const COMMS = ['management', 'publicHealth'] as const;

/** Plazo de la notificación obligatoria a Salud Pública (null = no hay obligación pendiente). */
function notificationStatus(v: SimView): { text: string; overdue: boolean } | null {
  const n = v.levers.notification;
  if (n.openedTick === null || n.notifiedTick !== null || n.dueTick === null) return null;
  if (n.overdue) return { text: t('ui.actions.notification.overdue'), overdue: true };
  return {
    text: t('ui.actions.notification.due', { count: Math.max(0, n.dueTick - v.tick) }),
    overdue: false,
  };
}

/** Frotis retenidos por el laboratorio (fin de semana o cupo diario). */
function heldStatus(v: SimView): string | undefined {
  const h = v.lab.heldSamples;
  const parts = [];
  if (h.weekend > 0) parts.push(t('ui.actions.held.weekend', { count: h.weekend }));
  if (h.capacity > 0) parts.push(t('ui.actions.held.capacity', { count: h.capacity }));
  return parts.length > 0 ? parts.join(' · ') : undefined;
}

/** Último resultado de la auditoría: lo que vio el auditor (con el equipo sabiendo que le observaban). */
function auditStatus(v: SimView): string | undefined {
  const last = v.audits.at(-1);
  if (!last) return undefined;
  return t('ui.actions.auditResult', {
    pct: Math.round(last.compliance * 100),
    n: last.opportunities,
    week: last.week + 1,
  });
}

/** Texto (etiqueta y explicación) de cada acción en el idioma actual. */
function items(): Record<ItemId, { label: string; hint: string }> {
  return Object.fromEntries(
    ITEM_IDS.map((id) => [
      id,
      { label: t(`ui.actions.items.${id}.label`), hint: t(`ui.actions.items.${id}.hint`) },
    ]),
  ) as Record<ItemId, { label: string; hint: string }>;
}

export function ActionsTab({ view: v }: { view: SimView }) {
  const scenario = viewedScenario();
  // Las órdenes de planta van a la planta que se mira; investigar, comunicar y notificar son de la misión.
  const mission = onMissionFloor();
  const hv = hospitalView.value;
  const here = hv?.floors.find((f) => f.unitId === scenario.id);
  const c = scenario.economy.costs;
  const hand = scenario.pathogens[0]!.handHygieneEfficacy;
  // El agua y jabón solo tiene sentido si la solución hidroalcohólica falla frente al microorganismo (esporas).
  const sporeFormer = hand.soapAndWater - hand.alcoholRub > 0.2;
  const I = items();
  const L = v.levers;
  const pcr = v.lab.screening.method === 'pcr';
  const sampleCost = pcr ? c.screeningPcrSample : c.screeningSample;
  const notice = mission ? notificationStatus(v) : null;
  const lastCampaign = L.campaigns.at(-1);
  const untyped = v.lab.isolates.filter(
    (i) =>
      !v.lab.typingResults.some((r) => i.id in r.clusters) &&
      !v.lab.typingPending.some((p) => p.isolateIds.includes(i.id)),
  );
  const day = (tick: number) => Math.floor(tick / 24) + 1;
  const pending = pendingActions.value.length;
  return (
    <div class="actions-tab">
      {/* En el móvil este botón va en la cabecera de la hoja, junto al de cerrar. */}
      <button type="button" class="btn btn-sm btn-ghost objectives-link" onClick={openBriefing}>
        <Icon name="goal" size={18} />
        {t('ui.briefing.open')}
      </button>
      {pending > 0 && (
        <p class="note note-yellow" role="status">
          <Icon name="wait" size={18} />
          {t('ui.actions.pending', { count: pending })}
        </p>
      )}
      {!mission && here && (
        <p class="note" role="status">
          <Icon name="lift" size={18} />
          {t('ui.floors.ordersHere', { floor: floorName(here) })}
        </p>
      )}
      <Now view={v} mission={mission} notice={notice} />
      <Jump
        active={activeCount(v, hv)}
        ids={(Object.keys(SECTION_ICON) as (keyof typeof SECTION_ICON)[]).filter(
          (id) =>
            (id !== 'surgery' || v.operatingRooms.length > 0) &&
            (id !== 'sterilization' || !!v.sterilization) &&
            (id !== 'building' || !!v.building) &&
            (id !== 'frontdoor' || !!v.frontdoor) &&
            (id !== 'hospital' || !!hv),
        )}
      />
      <Section id="screening">
        <Row {...I.admissionScreening} on={v.lab.screening.onAdmission} cost={sampleCost} unit="perSample">
          <Toggle
            on={v.lab.screening.onAdmission}
            label={I.admissionScreening.label}
            action={(enabled) => ({ type: 'setAdmissionScreening', enabled })}
          />
        </Row>
        <Row {...I.weeklyScreening} on={v.lab.screening.weekly} cost={sampleCost} unit="perSample">
          <Toggle
            on={v.lab.screening.weekly}
            label={I.weeklyScreening.label}
            action={(enabled) => ({ type: 'setWeeklyScreening', enabled })}
          />
        </Row>
        <Row
          {...I.screeningMethod}
          on={pcr}
          cost={c.screeningPcrSample}
          unit="perSample"
          status={heldStatus(v)}
        >
          <Toggle
            on={pcr}
            label={I.screeningMethod.label}
            action={(enabled) => ({ type: 'setScreeningMethod', method: enabled ? 'pcr' : 'culture' })}
          />
        </Row>
        <Row {...I.pointPrevalence} cost={c.pointPrevalence}>
          <Run
            action={{ type: 'pointPrevalenceScreening' }}
            label={t('ui.actions.verb.screen')}
            name={I.pointPrevalence.label}
          />
        </Row>
        {scenario.postDischarge && (
          <Row {...I.followUp} on={L.followUp} cost={c.followUpPerWeek} unit="perWeek">
            <Toggle
              on={L.followUp}
              label={I.followUp.label}
              action={(enabled) => ({ type: 'setFollowUp', enabled })}
            />
          </Row>
        )}
      </Section>

      <Section id="hygiene">
        <Row
          {...I.campaign}
          cost={c.hygieneCampaign}
          status={lastCampaign ? t('ui.actions.campaignLast', { day: day(lastCampaign.tick) }) : undefined}
        >
          <Run
            action={{ type: 'hygieneCampaign' }}
            label={t('ui.actions.verb.launch')}
            name={I.campaign.label}
          />
        </Row>
        <Row {...I.audit} on={L.audit.active} cost={c.auditPerWeek} unit="perWeek" status={auditStatus(v)}>
          <Toggle
            on={L.audit.active}
            label={I.audit.label}
            action={(enabled) => ({ type: 'setAudit', enabled })}
          />
        </Row>
        <CoachRow {...I.coach} view={v} />
        {sporeFormer && (
          <Row {...I.soapWater} on={L.soapWater} cost={c.soapWaterPerWeek} unit="perWeek">
            <Toggle
              on={L.soapWater}
              label={I.soapWater.label}
              action={(enabled) => ({ type: 'setSoapWater', enabled })}
            />
          </Row>
        )}
      </Section>

      <Section id="organisation">
        <Row
          {...I.admissions}
          status={v.admissionsOpen ? t('ui.actions.admissionsOpen') : t('ui.actions.admissionsClosed')}
        >
          <Run
            action={{ type: 'setAdmissionsOpen', open: !v.admissionsOpen }}
            label={v.admissionsOpen ? t('ui.actions.closeAdmissions') : t('ui.actions.openAdmissions')}
            name={I.admissions.label}
          />
        </Row>
        <Row {...I.cohort} on={L.cohort} cost={c.cohortPerDay} unit="perDay">
          <Toggle
            on={L.cohort}
            label={I.cohort.label}
            action={(enabled) => ({ type: 'setCohort', enabled })}
          />
        </Row>
      </Section>

      <Section id="environment">
        <Row
          {...I.reinforcedCleaning}
          on={L.reinforcedCleaning}
          cost={c.reinforcedCleaningPerDay}
          unit="perDay"
        >
          <Toggle
            on={L.reinforcedCleaning}
            label={I.reinforcedCleaning.label}
            action={(enabled) => ({ type: 'setReinforcedCleaning', enabled })}
          />
        </Row>
        <LampRow {...I.lamp} view={v} />
      </Section>

      <Section id="antibiotics">
        <Row {...I.stewardship} on={L.stewardship.active} cost={c.stewardshipPerWeek} unit="perWeek">
          <Toggle
            on={L.stewardship.active}
            label={I.stewardship.label}
            action={(enabled) => ({ type: 'setStewardship', enabled })}
          />
        </Row>
        {v.lineCare && scenario.lines && (
          <Row
            {...I.lineCare}
            on={v.lineCare.active}
            cost={scenario.lines.costs.lineCarePerWeek}
            unit="perWeek"
          >
            <Toggle
              on={v.lineCare.active}
              label={I.lineCare.label}
              action={(enabled) => ({ type: 'setLineCare', enabled })}
            />
          </Row>
        )}
        {BUNDLE_IDS.map((b) => (
          <Row
            key={b}
            label={t('ui.actions.bundleLabel', { device: t(`ui.actions.bundle.${b}`) })}
            hint={I.bundles.hint}
            cost={c.bundlePerWeek}
            unit="perWeek"
            on={L.bundles[b].active}
          >
            <Toggle
              on={L.bundles[b].active}
              label={t(`ui.actions.bundle.${b}`)}
              action={(enabled) => ({ type: 'setBundle', bundle: b, enabled })}
            />
          </Row>
        ))}
      </Section>

      {v.operatingRooms.length > 0 && <OperatingRooms view={v} />}
      {v.sterilization && <Sterilization sterile={v.sterilization} />}
      {v.building && <Building building={v.building} />}
      {v.frontdoor && <FrontDoor front={v.frontdoor} />}

      <Section id="outbreak">
        {mission && (
          <Row
            {...I.investigation}
            cost={c.investigation}
            status={
              L.investigationTick !== null
                ? t('ui.actions.investigationOpen', { day: day(L.investigationTick) })
                : undefined
            }
          >
            <Run
              action={{ type: 'startInvestigation' }}
              label={t('ui.actions.verb.open')}
              name={I.investigation.label}
              disabled={L.investigationTick !== null}
            />
          </Row>
        )}
        <Row
          {...I.typing}
          cost={c.typingPerIsolate}
          unit="perIsolate"
          status={t('ui.actions.typingCount', { count: untyped.length })}
        >
          <Run
            action={{ type: 'requestTyping', isolateIds: untyped.map((i) => i.id) }}
            label={t('ui.actions.verb.type')}
            name={I.typing.label}
            disabled={untyped.length < 2}
          />
        </Row>
        {mission &&
          COMMS.map((to) => {
            const last = L.communications[to];
            const due = to === 'publicHealth' ? notice?.text : undefined;
            return (
              <Row
                key={to}
                {...I[to]}
                cost={c.communication}
                status={
                  due ?? (last !== null ? t('ui.actions.lastCommunication', { day: day(last) }) : undefined)
                }
              >
                <Run
                  action={{ type: 'communicate', to }}
                  label={t(`ui.actions.verb.${to}`)}
                  name={I[to].label}
                />
              </Row>
            );
          })}
      </Section>
      {hv && <HospitalActions vaccinated={hv.flu.vaccinated} staff={hv.flu.staff} />}
    </div>
  );
}

/** Linterna UV: la limpieza terminal más reciente que aún se puede mirar. El resultado se ve en la ficha de la cama. */
function LampRow({ view: v, label, hint }: { view: SimView; label: string; hint: string }) {
  const beds = checkableBeds(v);
  const recent = recentCleaning(v);
  const next = beds[0];
  const status = [
    next ? t('ui.actions.lampReady', { count: beds.length }) : t('ui.actions.lampNone'),
    ...(recent ? [t('ui.actions.lampLast', { percent: Math.round(recent.share * 100) })] : []),
  ].join(' · ');
  return (
    <Row label={label} hint={hint} cost={viewedScenario().bedside.costs.checkCleaning} status={status}>
      {next && (
        <button
          type="button"
          class="btn btn-sm"
          onClick={() => {
            if (walkMode.value) return toggleLamp(next.id);
            selectedBed.value = next.id;
            useTool({ type: 'checkCleaning', bedId: next.id });
          }}
        >
          {t('ui.actions.verb.lamp', { bed: next.id })}
        </button>
      )}
    </Row>
  );
}

/** Acompañar a alguien del turno: a quién se elige y, después, lo que se vio la última vez. */
function CoachRow({ view: v, label, hint }: { view: SimView; label: string; hint: string }) {
  const [who, setWho] = useState('');
  const def = viewedScenario().bedside;
  const w = v.bedside.watching;
  const last = v.bedside.sessions.at(-1);
  const people = v.staff.filter((s) => s.role !== 'cleaner');
  const chosen = people.some((s) => s.id === who) ? who : '';
  const status = w
    ? t('ui.bedside.coach.watching', { name: w.name, seen: w.seen, total: def.coaching.contacts })
    : last && last.contacts.length > 0
      ? t('ui.bedside.coach.last', { name: last.name, done: handsDone(last), of: last.contacts.length * 2 })
      : undefined;
  return (
    <Row
      label={label}
      hint={hint}
      cost={def.costs.coachStaff}
      status={status}
      on={w !== null}
      below={
        !w && (
          <div class="coach-pick">
            <select
              aria-label={t('ui.bedside.coach.who')}
              value={chosen}
              onChange={(e) => setWho((e.currentTarget as HTMLSelectElement).value)}
            >
              <option value="">{t('ui.bedside.coach.choose')}</option>
              {people.map((s) => (
                <option key={s.id} value={s.id}>
                  {t(s.tired ? 'ui.bedside.coach.tired' : 'ui.bedside.coach.person', {
                    name: s.name,
                    role: t(`ui.roles.${s.role}`),
                  })}
                </option>
              ))}
            </select>
            <button
              type="button"
              class="btn btn-sm"
              disabled={!chosen}
              onClick={() => useTool({ type: 'coachStaff', staffId: chosen })}
            >
              {t('ui.bedside.coach.start')}
            </button>
          </div>
        )
      }
    >
      {null}
    </Row>
  );
}

/** Medidas de todo el edificio: material móvil compartido y vacunación del personal. */
function HospitalActions({ vaccinated, staff }: { vaccinated: number; staff: number }) {
  const def = getSession().sim.hospital;
  const hv = hospitalView.value!;
  const I = items();
  const on = hv.equipmentReinforced;
  const done = hv.vaccinationCampaign !== null;
  return (
    <Section id="hospital">
      <Row {...I.equipment} on={on} cost={def.equipment.reinforcedCostPerWeek} unit="perWeek">
        <button
          type="button"
          class="switch"
          role="switch"
          aria-checked={on}
          aria-label={I.equipment.label}
          title={on ? t('ui.actions.on') : t('ui.actions.off')}
          onClick={() => dispatchHospital({ type: 'setEquipmentDisinfection', enabled: !on })}
        />
      </Row>
      <Row
        {...I.vaccination}
        on={done}
        cost={def.flu.campaignCost}
        status={t('ui.actions.vaccinated', { count: vaccinated, staff })}
      >
        <button
          type="button"
          class="btn btn-sm"
          disabled={done}
          aria-label={`${t('ui.actions.verb.vaccinate')}: ${I.vaccination.label}`}
          onClick={() => dispatchHospital({ type: 'staffVaccination' })}
        >
          {done ? t('ui.actions.done') : t('ui.actions.verb.vaccinate')}
        </button>
      </Row>
    </Section>
  );
}

/**
 * Central de esterilización: cuánto material estéril hay, qué se hace con el control biológico y qué
 * lote hay que retirar. Solo habla cuando hay algo que decidir.
 */
/**
 * Aire y agua del edificio: la obra de fuera y la red de agua caliente. Solo aparece en las plantas que
 * tienen de qué hablar, y solo enseña lo que se sabe (lo que se ha hecho y lo último que se midió).
 */
function Building({ building: b }: { building: BuildingView }) {
  const air = viewedScenario().air;
  const water = viewedScenario().water;
  if (!air || !water) return null;
  return (
    <Section id="building">
      <Row
        label={t('ui.building.works')}
        hint={b.sealed ? t('ui.building.sealedHint') : t('ui.building.sealHint')}
        status={[
          b.works ? t('ui.building.worksNow') : t('ui.building.worksOff'),
          b.sealed ? t('ui.building.sealed') : '',
        ]
          .filter(Boolean)
          .join(' · ')}
        cost={b.sealed ? undefined : air.sealCost}
        on={b.sealed}
      >
        {b.sealed ? null : (
          <Run action={{ type: 'sealWorks' }} label={t('ui.building.seal')} name={t('ui.building.works')} />
        )}
      </Row>
      <Row
        label={t('ui.building.filters')}
        hint={t('ui.building.filtersHint')}
        status={[
          t('ui.building.protectedBeds', { used: b.protectedBeds.used, total: b.protectedBeds.total }),
          b.hepa ? t('ui.building.hepaOn') : '',
        ]
          .filter(Boolean)
          .join(' · ')}
        cost={b.hepa ? undefined : air.hepaCost}
        on={b.hepa}
      >
        {b.hepa ? null : (
          <Run
            action={{ type: 'upgradeFilters' }}
            label={t('ui.building.upgrade')}
            name={t('ui.building.filters')}
          />
        )}
      </Row>
      <Row
        label={t('ui.building.water')}
        hint={t('ui.building.waterHint')}
        status={
          b.measured
            ? t('ui.building.measured', {
                day: b.measured.day + 1,
                level: Math.round(b.measured.level * 100),
              })
            : b.daysSinceFlush === null
              ? t('ui.building.neverFlushed')
              : t('ui.building.sinceFlush', { count: b.daysSinceFlush })
        }
        cost={water.flushCost}
      >
        <Run action={{ type: 'flushWater' }} label={t('ui.building.flush')} name={t('ui.building.water')} />
      </Row>
    </Section>
  );
}

/**
 * La puerta y el sótano: urgencias y radiología. Solo habla cuando hay algo que decidir; la cola se enseña
 * porque se ve desde la planta, pero la mesa del TC no dice si está contaminada (eso no lo sabe nadie).
 */
function FrontDoor({ front: f }: { front: FrontDoorView }) {
  const sc = viewedScenario();
  const er = sc.emergency;
  const rad = sc.radiology;
  if (!er || !rad) return null;
  return (
    <Section id="frontdoor">
      <Row
        label={t('ui.frontdoor.door')}
        hint={t('ui.frontdoor.doorHint')}
        status={[
          f.crowded
            ? t('ui.frontdoor.crowded', { count: f.waiting })
            : t('ui.frontdoor.queue', { count: f.waiting }),
          f.boarding > 0 ? t('ui.frontdoor.boarding', { count: f.boarding }) : '',
          f.doorTests > 0 ? t('ui.frontdoor.tests', { count: f.doorTests, positives: f.doorPositives }) : '',
        ]
          .filter(Boolean)
          .join(' · ')}
        cost={er.doorTestCost}
        unit="perSample"
        on={f.doorScreening}
      >
        <Toggle
          on={f.doorScreening}
          label={t('ui.frontdoor.door')}
          action={(enabled) => ({ type: 'setDoorScreening', enabled })}
        />
      </Row>
      <Row
        label={t('ui.frontdoor.order')}
        hint={t('ui.frontdoor.orderHint')}
        status={t('ui.frontdoor.studies', { count: f.imaging.studies })}
        on={f.imaging.order === 'carriersLast'}
      >
        {IMAGING_ORDERS.map((order) => (
          <Run
            key={order}
            action={{ type: 'setImagingOrder', order }}
            label={t(`ui.frontdoor.${order}`)}
            name={t('ui.frontdoor.order')}
            disabled={f.imaging.order === order}
          />
        ))}
      </Row>
      <Row
        label={t('ui.frontdoor.cleaning')}
        hint={t('ui.frontdoor.cleaningHint')}
        cost={rad.cleanCost}
        unit="perStudy"
        on={f.imaging.clean}
      >
        <Toggle
          on={f.imaging.clean}
          label={t('ui.frontdoor.cleaning')}
          action={(enabled) => ({ type: 'setImagingCleaning', enabled })}
        />
      </Row>
    </Section>
  );
}

function Sterilization({ sterile: s }: { sterile: SterilizationView }) {
  const c = viewedScenario().economy.costs;
  // Lo que pide una decisión primero: los controles positivos; después, lo que está en marcha.
  const failed = s.lots.filter((l) => l.state === 'failed');
  const live = s.lots.filter(
    (l) => l.state === 'running' || l.state === 'waiting' || l.state === 'available',
  );
  return (
    <Section id="sterilization">
      <Row
        label={t('ui.sterile.policy')}
        hint={t(`ui.sterile.${s.release}Hint`)}
        status={[
          s.sets > 0 ? t('ui.sterile.sets', { count: s.sets }) : t('ui.sterile.none'),
          s.pending > 0 ? t('ui.sterile.pending', { count: s.pending }) : '',
          s.suspended > 0 ? t('ui.sterile.suspended', { count: s.suspended }) : '',
        ]
          .filter(Boolean)
          .join(' · ')}
        on={s.release === 'early'}
      >
        {RELEASE_MODES.map((mode) => (
          <Run
            key={mode}
            action={{ type: 'setSterilizationRelease', mode }}
            label={t(`ui.sterile.${mode}`)}
            name={t('ui.sterile.policy')}
            disabled={s.release === mode}
          />
        ))}
      </Row>
      {failed.map((l) => (
        <Row
          key={l.id}
          label={t('ui.sterile.lot', { lot: l.id, n: l.autoclave })}
          hint={t('ui.sterile.recallHint')}
          status={[t('ui.sterile.state.failed'), t('ui.sterile.exposed', { count: l.exposed ?? 0 })].join(
            ' · ',
          )}
          cost={c.sterilizationRecall}
        >
          <Run
            action={{ type: 'recallLot', lotId: l.id }}
            label={t('ui.sterile.recall')}
            name={t('ui.sterile.lot', { lot: l.id, n: l.autoclave })}
          />
        </Row>
      ))}
      {failed.length === 0 && live.length > 0 && (
        <Row
          label={t('ui.sterile.lots')}
          hint={live.map((l) => `${l.id}: ${t(`ui.sterile.state.${l.state}`)}`).join(' · ')}
          status={t('ui.sterile.nothing')}
        >
          {null}
        </Row>
      )}
    </Section>
  );
}

/** Quirófanos: estado de cada sala, limpieza entre intervenciones y limpieza profunda. */
function OperatingRooms({ view: v }: { view: SimView }) {
  const c = viewedScenario().economy.costs;
  const hour = (tick: number) => String(tick % 24).padStart(2, '0');
  return (
    <Section id="surgery">
      <li>
        <More label={t('ui.info.howItWorks')}>{t('ui.or.hint')}</More>
      </li>
      <Row
        label={t('ui.or.turnover.title')}
        hint={t(`ui.or.turnover.${v.orTurnover}Hint`)}
        cost={c.orThoroughTurnoverPerCase}
        unit="perCase"
        on={v.orTurnover === 'thorough'}
      >
        {TURNOVER_MODES.map((mode) => (
          <Run
            key={mode}
            action={{ type: 'setOrTurnover', mode }}
            label={t(`ui.or.turnover.${mode}`)}
            name={t('ui.or.turnover.title')}
            disabled={v.orTurnover === mode}
          />
        ))}
      </Row>
      {v.operatingRooms.map((or) => (
        <Row
          key={or.roomId}
          label={orName(or.roomId)}
          hint={[
            t(`ui.or.state.${or.state}`) +
              (or.untilTick !== null
                ? ` · ${t('ui.or.until', { day: Math.floor(or.untilTick / 24) + 1, hour: hour(or.untilTick) })}`
                : ''),
            t('ui.or.cases', { count: or.cases }),
            t('ui.or.positives', { count: or.knownPositive }),
          ].join(' · ')}
          cost={c.orDeepClean}
          on={or.state === 'cleaning'}
        >
          <Run
            action={{ type: 'deepCleanOr', roomId: or.roomId }}
            label={t('ui.or.deepClean')}
            name={orName(or.roomId)}
            disabled={or.state === 'busy'}
          />
        </Row>
      ))}
      <li>
        <More label={t('ui.or.deepClean')}>{t('ui.or.deepCleanHint')}</More>
      </li>
    </Section>
  );
}
