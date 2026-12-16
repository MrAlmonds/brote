import type { SimView } from '../../engine';
import { locale, t } from '../../app/i18n';
import { useEffect } from 'preact/hooks';
import { onMissionFloor, seenAlerts } from '../../app/store';
import { formatNumber } from '../format';
import { Icon } from '../Icon';
import { AlertRuleForm } from './AlertRuleForm';

export function AlertsTab({ view: v }: { view: SimView }) {
  const s = v.surveillance;
  const alerts = [...s.alerts].reverse();
  const loc = locale.value;
  // Lo que se ve en esta pestaña deja de contar como nuevo.
  // El globo cuenta las alertas de la planta de la misión: las de otras plantas no lo tocan.
  useEffect(() => {
    if (onMissionFloor()) seenAlerts.value = s.alerts.length;
  }, [s.alerts.length]);
  return (
    <div class="alerts-tab">
      <p class="muted">
        {t('ui.alerts.rule', {
          method: t(`ui.alerts.method.${s.alertRule.method}`),
          metric: t(`ui.alerts.metric.${s.alertRule.metric}`),
        })}
      </p>
      {alerts.length === 0 ? (
        <div class="empty">
          <Icon name="alerts" size={40} />
          <p>{t('ui.alerts.empty')}</p>
          <p class="muted small">{t('ui.alerts.emptyHint')}</p>
        </div>
      ) : (
        <ul class="alert-list">
          {alerts.map((a) => (
            <li key={a.id} class="alert-item">
              <Icon name="alerts" />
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
      {alerts.length > 0 && (
        <p class="note">
          <Icon name="info" size={18} />
          {t('ui.alerts.hint')}
        </p>
      )}
      <AlertRuleForm rule={s.alertRule} />
    </div>
  );
}
