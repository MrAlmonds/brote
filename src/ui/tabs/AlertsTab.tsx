import type { SimView } from '../../engine';
import { locale, t } from '../../app/i18n';
import { formatNumber } from '../format';
import { AlertRuleForm } from './AlertRuleForm';

export function AlertsTab({ view: v }: { view: SimView }) {
  const s = v.surveillance;
  const alerts = [...s.alerts].reverse();
  const loc = locale.value;
  return (
    <div class="alerts-tab">
      <p class="muted">
        {t('ui.alerts.rule', {
          method: t(`ui.alerts.method.${s.alertRule.method}`),
          metric: t(`ui.alerts.metric.${s.alertRule.metric}`),
        })}
      </p>
      {alerts.length === 0 ? (
        <p>{t('ui.alerts.empty')}</p>
      ) : (
        <ul class="alert-list">
          {alerts.map((a) => (
            <li key={a.id} class="alert-item">
              <strong>
                {t('ui.alerts.item', { week: a.week + 1, metric: t(`ui.alerts.metric.${a.metric}`) })}
              </strong>
              <span class="muted">
                {t('ui.alerts.detail', {
                  observed: formatNumber(loc, a.observed),
                  expected: formatNumber(loc, a.expected, 1),
                })}
              </span>
            </li>
          ))}
        </ul>
      )}
      <p class="hint-inline">{t('ui.alerts.hint')}</p>
      <AlertRuleForm rule={s.alertRule} />
    </div>
  );
}
