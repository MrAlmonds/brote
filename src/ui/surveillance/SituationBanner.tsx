import type { SimView } from '../../engine';
import { t } from '../../app/i18n';
import { Icon } from '../Icon';
import type { Reason, Situation } from './derive';
import { Suggestions } from './Suggestions';

const LEVEL_ICON = { calm: 'check', watch: 'info', signal: 'alerts' } as const;

function reasonText(r: Reason): string {
  switch (r.id) {
    case 'alert':
      return t('ui.surv.situation.reason.alert', { week: r.week });
    case 'clusterTyped':
      return t('ui.surv.situation.reason.clusterTyped', { clone: r.clone, count: r.count });
    case 'clusterSuspected':
      return t('ui.surv.situation.reason.clusterSuspected', { count: r.count, days: r.days });
    case 'lowCoverage':
      return r.percent === 0
        ? t('ui.surv.situation.reason.noCoverage')
        : t('ui.surv.situation.reason.lowCoverage', { percent: r.percent });
    case 'labDelay':
      return t('ui.surv.situation.reason.labDelay', { days: r.days });
    default:
      return t(`ui.surv.situation.reason.${r.id}`);
  }
}

/**
 * Semáforo de la vigilancia: qué señal hay, por qué, y qué se puede hacer ahora con su coste.
 * La luz verde nunca dice «todo bien»: con poca cobertura de cribado, la calma es ignorancia.
 */
export function SituationBanner({ view, sit }: { view: SimView; sit: Situation }) {
  return (
    <section class={`situation situation-${sit.level}`} aria-labelledby="situation-title">
      <header>
        <Icon name={LEVEL_ICON[sit.level]} size={26} />
        <h3 id="situation-title">{t(`ui.surv.situation.level.${sit.level}`)}</h3>
      </header>
      <ul class="situation-reasons">
        {sit.reasons.map((r) => (
          <li key={r.id}>{reasonText(r)}</li>
        ))}
      </ul>
      {sit.suggestions.length > 0 && (
        <div class="situation-next">
          <strong>{t('ui.surv.situation.next')}</strong>
          <Suggestions view={view} list={sit.suggestions} />
        </div>
      )}
    </section>
  );
}
