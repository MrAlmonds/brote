import { useEffect, useState } from 'preact/hooks';
import type { AlertRule, SurveillanceMetric } from '../../engine';
import { toDraft, toRule, type Draft } from '../alertRule';
import { locale, t } from '../../app/i18n';
import { dispatch, isPending } from '../../app/store';
import { capitalize, formatNumber } from '../format';
import { More } from '../Disclosure';

const METHODS: readonly AlertRule['method'][] = ['threshold', 'cusum'];
const METRICS: readonly SurveillanceMetric[] = ['acquisition', 'infection'];
const ALPHAS = [0.1, 0.05, 0.01, 0.001] as const;
const MIN_CASES = [1, 2, 3, 4] as const;
const SHIFTS = [1.5, 2, 3] as const;
const HS = [2, 3, 4, 5] as const;

function Select<T extends string | number>({
  label,
  value,
  options,
  format,
  onChange,
}: {
  label: string;
  value: T;
  options: readonly T[];
  format: (v: T) => string;
  onChange: (v: T) => void;
}) {
  return (
    <label class="field">
      <span>{label}</span>
      <select
        value={String(value)}
        onChange={(e) => {
          const raw = (e.currentTarget as HTMLSelectElement).value;
          const next = options.find((o) => String(o) === raw);
          if (next !== undefined) onChange(next);
        }}
      >
        {options.map((o) => (
          <option key={String(o)} value={String(o)}>
            {format(o)}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Configuración de la regla de alerta (umbral sobre la basal o CUSUM de Poisson). */
export function AlertRuleForm({ rule }: { rule: AlertRule }) {
  const loc = locale.value;
  const [draft, setDraft] = useState<Draft>(() => toDraft(rule));
  const ruleKey = JSON.stringify(rule);
  useEffect(() => setDraft(toDraft(rule)), [ruleKey]);
  const next = toRule(draft);
  const same = JSON.stringify(next) === ruleKey;
  const pending = isPending((a) => a.type === 'setAlertRule');
  const set = (patch: Partial<Draft>) => setDraft({ ...draft, ...patch });
  const num = (v: number) => formatNumber(loc, v, v < 0.01 ? 3 : v < 1 ? 2 : v % 1 ? 1 : 0);

  return (
    <section class="rule-form" aria-labelledby="rule-title">
      <h3 id="rule-title">{t('ui.alerts.config.title')}</h3>
      <div class="fields">
        <Select
          label={t('ui.alerts.config.method')}
          value={draft.method}
          options={METHODS}
          format={(m) => capitalize(t(`ui.alerts.method.${m}`))}
          onChange={(method) => set({ method })}
        />
        <Select
          label={t('ui.alerts.config.metric')}
          value={draft.metric}
          options={METRICS}
          format={(m) => capitalize(t(`ui.alerts.metric.${m}`))}
          onChange={(metric) => set({ metric })}
        />
        {draft.method === 'threshold' ? (
          <>
            <Select
              label={t('ui.alerts.config.alpha')}
              value={draft.alpha as (typeof ALPHAS)[number]}
              options={ALPHAS}
              format={num}
              onChange={(alpha) => set({ alpha })}
            />
            <Select
              label={t('ui.alerts.config.minCases')}
              value={draft.minCases as (typeof MIN_CASES)[number]}
              options={MIN_CASES}
              format={num}
              onChange={(minCases) => set({ minCases })}
            />
          </>
        ) : (
          <>
            <Select
              label={t('ui.alerts.config.shiftRatio')}
              value={draft.shiftRatio as (typeof SHIFTS)[number]}
              options={SHIFTS}
              format={num}
              onChange={(shiftRatio) => set({ shiftRatio })}
            />
            <Select
              label={t('ui.alerts.config.h')}
              value={draft.h as (typeof HS)[number]}
              options={HS}
              format={num}
              onChange={(h) => set({ h })}
            />
          </>
        )}
      </div>
      {draft.method === 'threshold' && <p class="action-hint">{t('ui.alerts.config.alphaHint')}</p>}
      <More label={t('ui.info.howItWorks')}>
        <p class="action-hint">{t(`ui.alerts.config.explain.${draft.method}`)}</p>
      </More>
      <div class="rule-apply">
        <button
          type="button"
          class="btn"
          disabled={same || pending}
          aria-busy={pending}
          onClick={() => dispatch({ type: 'setAlertRule', rule: next })}
        >
          {pending ? t('ui.actions.queued') : t('ui.alerts.config.apply')}
        </button>
        <span class="action-hint">{same ? t('ui.alerts.config.current') : t('ui.alerts.config.reset')}</span>
      </div>
    </section>
  );
}
