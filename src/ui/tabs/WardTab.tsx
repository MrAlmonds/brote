import type { ObservableEvent, SimView } from '../../engine';
import { t } from '../../app/i18n';
import { feed, selectedBed } from '../../app/store';
import { leverLabel } from '../format';
import { Legend } from '../Legend';

function line(e: ObservableEvent, v: SimView): string | null {
  const title = (id: string) => t(`events.${id}.title`);
  switch (e.type) {
    case 'admission':
      return t('ui.ward.admission', { bed: e.bedId });
    case 'discharge':
      return t('ui.ward.discharge', { bed: e.bedId });
    case 'death':
      return t('ui.ward.death', { bed: e.bedId });
    case 'diverted':
      return t(`ui.ward.diverted.${e.reason}`);
    case 'labResult':
      return t('ui.ward.positive', { bed: e.result.bedId, kind: t(`ui.patient.kind.${e.result.kind}`) });
    case 'typingResult': {
      const labels = Object.values(e.result.clusters);
      return t('ui.ward.typing', { clones: new Set(labels).size, count: labels.length });
    }
    case 'alert':
      return t('ui.ward.alert', { metric: t(`ui.alerts.metric.${e.alert.metric}`) });
    case 'actionRejected':
      return t('ui.ward.rejected', {
        action: t(`ui.actionNames.${e.action.type}`),
        reason: t(`ui.reasons.${e.reason}`),
      });
    case 'leverSuspended':
      return t('ui.ward.suspended', { lever: leverLabel(t, e.lever), reason: t(`ui.reasons.${e.reason}`) });
    case 'dialogOpened':
      return t('ui.ward.dialog', { title: title(e.dialog.eventId) });
    case 'dialogResolved': {
      const option = t(`events.${e.eventId}.options.${e.option}`, dialogData(v, e.dialogId));
      return t('ui.ward.decision', {
        title: title(e.eventId),
        option: e.auto ? t('ui.ward.auto', { option }) : option,
      });
    }
    case 'cleaning':
      return t('ui.ward.terminal', { bed: e.bedId });
    case 'gameOver':
      return t('ui.end.firedTitle');
    default:
      return null;
  }
}

function dialogData(v: SimView, id: string): Record<string, string | number> {
  return v.dialogs.resolved.find((d) => d.id === id)?.data ?? {};
}

const TONE: Partial<Record<ObservableEvent['type'], string>> = {
  labResult: 'feed-bad',
  death: 'feed-bad',
  alert: 'feed-warn',
  actionRejected: 'feed-warn',
  leverSuspended: 'feed-warn',
  dialogOpened: 'feed-info',
  gameOver: 'feed-bad',
};

export function WardTab({ view: v }: { view: SimView }) {
  const items = feed.value;
  return (
    <div class="ward-tab">
      {items.length === 0 ? (
        <p>{t('ui.ward.empty')}</p>
      ) : (
        <ol class="feed" aria-live="polite">
          {items.map((e, i) => {
            const text = line(e, v);
            if (!text) return null;
            const bed = 'bedId' in e ? e.bedId : e.type === 'labResult' ? e.result.bedId : null;
            return (
              <li key={`${e.tick}-${i}`} class={TONE[e.type] ?? ''}>
                <span class="feed-time">
                  {t('ui.ward.time', {
                    day: Math.floor(e.tick / 24) + 1,
                    hour: String(e.tick % 24).padStart(2, '0'),
                  })}
                </span>
                {bed ? (
                  <button type="button" class="linklike" onClick={() => (selectedBed.value = bed)}>
                    {text}
                  </button>
                ) : (
                  <span>{text}</span>
                )}
              </li>
            );
          })}
        </ol>
      )}
      <Legend />
    </div>
  );
}
