import type { ComponentChildren } from 'preact';
import type { Action, BundleId, Cost, SimView } from '../../engine';
import { locale, t } from '../../app/i18n';
import { dispatch, getSession, isPending, pendingActions } from '../../app/store';
import { formatCost, type CostUnit } from '../format';
import { ICON } from '../icons';

const BUNDLE_IDS: readonly BundleId[] = ['cvc', 'urinary', 'mv', 'ssi'];

interface RowProps {
  label: string;
  hint: string;
  cost?: Cost;
  unit?: CostUnit;
  status?: string;
  children: ComponentChildren;
}

function Row({ label, hint, cost, unit, status, children }: RowProps) {
  return (
    <li class="action-row">
      <div class="action-text">
        <span class="action-label">{label}</span>
        <span class="action-hint">{hint}</span>
        <span class="action-meta">
          {cost && <span class="action-cost">{formatCost(t, locale.value, cost, unit)}</span>}
          {status && <span class="action-status">{status}</span>}
        </span>
      </div>
      <div class="action-controls">{children}</div>
    </li>
  );
}

/** Interruptor: muestra el estado actual y envía la orden contraria. */
function Toggle({ on, action, label }: { on: boolean; action: (enabled: boolean) => Action; label: string }) {
  const target = action(!on);
  const pending = isPending((a) => JSON.stringify(a) === JSON.stringify(target));
  return (
    <button
      type="button"
      class={`btn toggle${on ? ' toggle-on' : ''}`}
      role="switch"
      aria-checked={on}
      aria-label={label}
      aria-busy={pending}
      disabled={pending}
      onClick={() => dispatch(target)}
    >
      {pending ? ICON.busy : on ? t('ui.actions.on') : t('ui.actions.off')}
    </button>
  );
}

function Run({ action, label, disabled = false }: { action: Action; label?: string; disabled?: boolean }) {
  const pending = isPending((a) => JSON.stringify(a) === JSON.stringify(action));
  return (
    <button
      type="button"
      class="btn"
      disabled={disabled || pending}
      aria-busy={pending}
      onClick={() => dispatch(action)}
    >
      {pending ? ICON.busy : (label ?? t('ui.actions.run'))}
    </button>
  );
}

function Section({ id, children }: { id: string; children: ComponentChildren }) {
  return (
    <section class="action-section" aria-labelledby={`sec-${id}`}>
      <h3 id={`sec-${id}`}>{t(`ui.actions.sections.${id}`)}</h3>
      <ul>{children}</ul>
    </section>
  );
}

const ITEM_IDS = [
  'admissionScreening',
  'weeklyScreening',
  'pointPrevalence',
  'campaign',
  'audit',
  'cohort',
  'admissions',
  'reinforcedCleaning',
  'stewardship',
  'bundles',
  'investigation',
  'typing',
  'management',
  'publicHealth',
] as const;
type ItemId = (typeof ITEM_IDS)[number];
const COMMS = ['management', 'publicHealth'] as const;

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
  const c = getSession().sim.scenario.economy.costs;
  const I = items();
  const L = v.levers;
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
      {pending > 0 && (
        <p class="pending-note" role="status">
          {t('ui.actions.pending', { count: pending })}
        </p>
      )}
      <Section id="screening">
        <Row {...I.admissionScreening} cost={c.screeningSample} unit="perSample">
          <Toggle
            on={v.lab.screening.onAdmission}
            label={I.admissionScreening.label}
            action={(enabled) => ({ type: 'setAdmissionScreening', enabled })}
          />
        </Row>
        <Row {...I.weeklyScreening} cost={c.screeningSample} unit="perSample">
          <Toggle
            on={v.lab.screening.weekly}
            label={I.weeklyScreening.label}
            action={(enabled) => ({ type: 'setWeeklyScreening', enabled })}
          />
        </Row>
        <Row {...I.pointPrevalence} cost={c.pointPrevalence}>
          <Run action={{ type: 'pointPrevalenceScreening' }} />
        </Row>
      </Section>

      <Section id="hygiene">
        <Row
          {...I.campaign}
          cost={c.hygieneCampaign}
          status={lastCampaign ? t('ui.actions.campaignLast', { day: day(lastCampaign.tick) }) : undefined}
        >
          <Run action={{ type: 'hygieneCampaign' }} />
        </Row>
        <Row {...I.audit} cost={c.auditPerWeek} unit="perWeek">
          <Toggle
            on={L.audit.active}
            label={I.audit.label}
            action={(enabled) => ({ type: 'setAudit', enabled })}
          />
        </Row>
      </Section>

      <Section id="organisation">
        <Row
          {...I.admissions}
          status={v.admissionsOpen ? t('ui.actions.admissionsOpen') : t('ui.actions.admissionsClosed')}
        >
          <Run
            action={{ type: 'setAdmissionsOpen', open: !v.admissionsOpen }}
            label={v.admissionsOpen ? t('ui.actions.closeAdmissions') : t('ui.actions.openAdmissions')}
          />
        </Row>
        <Row {...I.cohort} cost={c.cohortPerDay} unit="perDay">
          <Toggle
            on={L.cohort}
            label={I.cohort.label}
            action={(enabled) => ({ type: 'setCohort', enabled })}
          />
        </Row>
      </Section>

      <Section id="environment">
        <Row {...I.reinforcedCleaning} cost={c.reinforcedCleaningPerDay} unit="perDay">
          <Toggle
            on={L.reinforcedCleaning}
            label={I.reinforcedCleaning.label}
            action={(enabled) => ({ type: 'setReinforcedCleaning', enabled })}
          />
        </Row>
      </Section>

      <Section id="antibiotics">
        <Row {...I.stewardship} cost={c.stewardshipPerWeek} unit="perWeek">
          <Toggle
            on={L.stewardship.active}
            label={I.stewardship.label}
            action={(enabled) => ({ type: 'setStewardship', enabled })}
          />
        </Row>
        {BUNDLE_IDS.map((b) => (
          <Row
            key={b}
            label={`${I.bundles.label}: ${t(`ui.actions.bundle.${b}`)}`}
            hint={I.bundles.hint}
            cost={c.bundlePerWeek}
            unit="perWeek"
          >
            <Toggle
              on={L.bundles[b].active}
              label={t(`ui.actions.bundle.${b}`)}
              action={(enabled) => ({ type: 'setBundle', bundle: b, enabled })}
            />
          </Row>
        ))}
      </Section>

      <Section id="outbreak">
        <Row
          {...I.investigation}
          cost={c.investigation}
          status={
            L.investigationTick !== null
              ? t('ui.actions.investigationOpen', { day: day(L.investigationTick) })
              : undefined
          }
        >
          <Run action={{ type: 'startInvestigation' }} disabled={L.investigationTick !== null} />
        </Row>
        <Row {...I.typing} cost={c.typingPerIsolate} unit="perIsolate">
          <Run
            action={{ type: 'requestTyping', isolateIds: untyped.map((i) => i.id) }}
            label={
              untyped.length > 0
                ? t('ui.actions.typingCount', { count: untyped.length })
                : t('ui.actions.typingNone')
            }
            disabled={untyped.length < 2}
          />
        </Row>
        {COMMS.map((to) => {
          const last = L.communications[to];
          return (
            <Row
              key={to}
              {...I[to]}
              cost={c.communication}
              status={last !== null ? t('ui.actions.lastCommunication', { day: day(last) }) : undefined}
            >
              <Run action={{ type: 'communicate', to }} />
            </Row>
          );
        })}
      </Section>
    </div>
  );
}
