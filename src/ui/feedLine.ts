// Texto, tono e icono de cada evento del registro de la planta. Lo usan la pestaña y los avisos breves.

import type { ObservableEvent, ObservedCause, SimView } from '../engine';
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
      return t('ui.ward.death', { bed: e.bedId, cause: deathCause(e.cause) });
    case 'deterioration':
      return t('ui.ward.deterioration', { bed: e.bedId });
    case 'careEscalated':
      return t(`ui.ward.escalated.${e.result}`, { bed: e.bedId });
    case 'orCleaned':
      return t('ui.ward.orDeep', { room: orName(e.roomId) });
    case 'diverted':
      return t(`ui.ward.diverted.${e.reason}`);
    case 'labResult':
      return t('ui.ward.positive', { bed: e.result.bedId, kind: t(`ui.patient.kind.${e.result.kind}`) });
    case 'phlebitisSeen':
      return t('ui.ward.phlebitis', { bed: e.bedId });
    case 'bloodCultureResult':
      return e.result === 'antibiogram'
        ? t(`ui.ward.antibiogram.${e.organism ?? 'susceptible'}`, { bed: e.bedId })
        : t(e.result === 'positive' ? 'ui.ward.bloodPositive' : 'ui.ward.bloodNegative', { bed: e.bedId });
    case 'imagingResult':
      return t(`ui.ward.imaging.${e.positive ? 'positive' : 'negative'}`, { bed: e.bedId });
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
    case 'transferIn':
      return e.kind === 'readmission'
        ? t('ui.ward.readmission', { bed: e.bedId })
        : t('ui.ward.transferIn', { bed: e.bedId, from: t(`scenarios.${e.from}.unit`) });
    case 'transferOut':
      return t('ui.ward.transferOut', { bed: e.bedId, to: t(`scenarios.${e.to}.unit`) });
    case 'staffAbsent': {
      const s = v.absent.find((x) => x.id === e.staffId);
      return s
        ? t('ui.ward.staffAbsent', {
            name: s.name,
            role: t(`ui.roles.${s.role}`),
            day: Math.floor(e.untilTick / 24) + 1,
          })
        : null;
    }
    case 'gameOver':
      return t('ui.end.firedTitle');
    case 'notificationRequired':
      return t('ui.ward.notificationRequired', { count: e.dueTick - e.tick });
    case 'notificationOverdue':
      return t('ui.ward.notificationOverdue');
    case 'supply':
      return t(`ui.ward.supply.${e.state}`);
    default:
      return null;
  }
}

/** Causa de muerte tal como consta en planta («infección (bacteriemia)», «fallo multiorgánico»...). */
export function deathCause(c: ObservedCause): string {
  return c.kind === 'infection'
    ? t('ui.death.cause.infection', { site: t(`ui.death.site.${c.site}`) })
    : t(`ui.death.cause.${c.kind}`);
}

/** «1», «2»... a partir del id del quirófano del plano (or1, or2). */
export const orNumber = (roomId: string): string => roomId.replace(/^\D+/, '');
export const orName = (roomId: string): string => t('ui.or.name', { n: orNumber(roomId) });

function dialogData(v: SimView, id: string): Record<string, string | number> {
  return v.dialogs.resolved.find((d) => d.id === id)?.data ?? {};
}

export type FeedTone = 'bad' | 'warn' | 'info' | 'neutral';

const STYLE: Partial<Record<ObservableEvent['type'], { tone: FeedTone; icon: IconName }>> = {
  admission: { tone: 'neutral', icon: 'beds' },
  discharge: { tone: 'neutral', icon: 'exit' },
  death: { tone: 'bad', icon: 'severity' },
  deterioration: { tone: 'warn', icon: 'warning' },
  careEscalated: { tone: 'info', icon: 'check' },
  orCleaned: { tone: 'neutral', icon: 'clean' },
  diverted: { tone: 'neutral', icon: 'transfer' },
  labResult: { tone: 'bad', icon: 'screening' },
  phlebitisSeen: { tone: 'warn', icon: 'device' },
  bloodCultureResult: { tone: 'warn', icon: 'screening' },
  imagingResult: { tone: 'warn', icon: 'surveillance' },
  typingResult: { tone: 'info', icon: 'outbreak' },
  alert: { tone: 'warn', icon: 'alerts' },
  actionRejected: { tone: 'warn', icon: 'warning' },
  leverSuspended: { tone: 'warn', icon: 'warning' },
  dialogOpened: { tone: 'info', icon: 'info' },
  dialogResolved: { tone: 'neutral', icon: 'check' },
  cleaning: { tone: 'neutral', icon: 'clean' },
  gameOver: { tone: 'bad', icon: 'warning' },
  notificationRequired: { tone: 'warn', icon: 'alerts' },
  notificationOverdue: { tone: 'bad', icon: 'warning' },
};

export function feedStyle(e: ObservableEvent): { tone: FeedTone; icon: IconName } {
  return STYLE[e.type] ?? { tone: 'neutral', icon: 'info' };
}

/** Cama a la que se refiere un evento, para abrir su ficha. */
export function feedBed(e: ObservableEvent): string | null {
  if ('bedId' in e) return e.bedId;
  return e.type === 'labResult' ? e.result.bedId : null;
}
