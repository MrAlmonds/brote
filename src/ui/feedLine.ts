// Texto, tono e icono de cada evento del registro de la planta. Lo usan la pestaña y los avisos breves.

import type { ObservableEvent, SimView } from '../engine';
import { t } from '../app/i18n';
import { leverLabel } from './format';
import type { IconName } from './Icon';

export function feedLine(e: ObservableEvent, v: SimView): string | null {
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

export type FeedTone = 'bad' | 'warn' | 'info' | 'neutral';

const STYLE: Partial<Record<ObservableEvent['type'], { tone: FeedTone; icon: IconName }>> = {
  admission: { tone: 'neutral', icon: 'beds' },
  discharge: { tone: 'neutral', icon: 'exit' },
  death: { tone: 'bad', icon: 'severity' },
  diverted: { tone: 'neutral', icon: 'transfer' },
  labResult: { tone: 'bad', icon: 'screening' },
  typingResult: { tone: 'info', icon: 'outbreak' },
  alert: { tone: 'warn', icon: 'alerts' },
  actionRejected: { tone: 'warn', icon: 'warning' },
  leverSuspended: { tone: 'warn', icon: 'warning' },
  dialogOpened: { tone: 'info', icon: 'info' },
  dialogResolved: { tone: 'neutral', icon: 'check' },
  cleaning: { tone: 'neutral', icon: 'clean' },
  gameOver: { tone: 'bad', icon: 'warning' },
};

export function feedStyle(e: ObservableEvent): { tone: FeedTone; icon: IconName } {
  return STYLE[e.type] ?? { tone: 'neutral', icon: 'info' };
}

/** Cama a la que se refiere un evento, para abrir su ficha. */
export function feedBed(e: ObservableEvent): string | null {
  if ('bedId' in e) return e.bedId;
  return e.type === 'labResult' ? e.result.bedId : null;
}
