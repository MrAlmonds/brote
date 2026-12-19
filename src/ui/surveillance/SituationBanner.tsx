import type { Action, Cost, SimView } from '../../engine';
import { locale, t } from '../../app/i18n';
import { viewedScenario } from '../../app/store';
import { formatCost } from '../format';
import { Icon } from '../Icon';
import { Run } from '../tabs/ActionsTab';
import type { Reason, Situation, SuggestionId } from './derive';
import { More } from '../Disclosure';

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
      return t('ui.surv.situation.reason.lowCoverage', { percent: r.percent });
    case 'labDelay':
      return t('ui.surv.situation.reason.labDelay', { days: r.days });
    default:
      return t(`ui.surv.situation.reason.${r.id}`);
  }
}

/** Lo que costará la acción sugerida, según la economía del escenario (por muestra, por aislado...). */
function suggestionCost(id: SuggestionId, action: Action, view: SimView): Cost | undefined {
  const c = viewedScenario().economy.costs;
  switch (id) {
    case 'investigate':
      return c.investigation;
    case 'typing': {
      const n = action.type === 'requestTyping' ? action.isolateIds.length : 1;
      return { euros: c.typingPerIsolate.euros * n, hours: c.typingPerIsolate.hours * n };
    }
    case 'pointScreening': {
      const patients = view.beds.filter((b) => b.patient).length;
      const s = view.lab.screening.method === 'pcr' ? c.screeningPcrSample : c.screeningSample;
      return { euros: c.pointPrevalence.euros + s.euros * patients, hours: c.pointPrevalence.hours };
    }
    case 'weeklyScreening':
      return c.weeklyScreeningReviewPerWeek;
  }
}

/**
 * Semáforo de la vigilancia: qué señal hay, por qué, y qué se puede hacer ahora con su coste.
 * La luz verde nunca dice «todo bien»: con poca cobertura de cribado, la calma es ignorancia.
 */
export function SituationBanner({ view, sit }: { view: SimView; sit: Situation }) {
  const loc = locale.value;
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
          <ul>
            {sit.suggestions.map((s) => {
              const cost = suggestionCost(s.id, s.action, view);
              return (
                <li key={s.id}>
                  <div>
                    <span class="action-label">{t(`ui.surv.situation.suggest.${s.id}.label`)}</span>
                    <More label={t('ui.info.howItWorks')}>
                      <span class="action-hint">{t(`ui.surv.situation.suggest.${s.id}.hint`)}</span>
                    </More>
                    {cost && <span class="cost">{formatCost(t, loc, cost)}</span>}
                  </div>
                  <Run
                    action={s.action}
                    label={t('ui.surv.situation.do')}
                    name={t(`ui.surv.situation.suggest.${s.id}.label`)}
                  />
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
