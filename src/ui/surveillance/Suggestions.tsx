import type { Action, Cost, SimView } from '../../engine';
import { locale, t } from '../../app/i18n';
import { viewedScenario } from '../../app/store';
import { formatCost } from '../format';
import { Run } from '../tabs/Run';
import type { Suggestion, SuggestionId } from './derive';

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
    case 'recallLot':
      return c.sterilizationRecall;
  }
}

/** Lo que conviene hacer ahora: qué es, por qué, cuánto cuesta y el botón. */
export function Suggestions({ view, list }: { view: SimView; list: readonly Suggestion[] }) {
  return (
    <ul class="suggestions">
      {list.map((s) => {
        const cost = suggestionCost(s.id, s.action, view);
        const label = t(`ui.surv.situation.suggest.${s.id}.label`);
        return (
          <li key={s.id}>
            <div>
              <span class="action-label">{label}</span>
              <span class="action-hint">{t(`ui.surv.situation.suggest.${s.id}.hint`)}</span>
              {cost && <span class="cost">{formatCost(t, locale.value, cost)}</span>}
            </div>
            <Run action={s.action} label={t(`ui.surv.situation.verb.${s.id}`)} name={label} />
          </li>
        );
      })}
    </ul>
  );
}
