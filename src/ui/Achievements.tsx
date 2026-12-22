import { achievements, freshAchievements } from '../app/achievements';
import { t } from '../app/i18n';
import { achievementsOf, ACHIEVEMENTS, type AchievementDef } from '../engine';
import { Fold } from './Disclosure';
import { Icon, type IconName } from './Icon';

/** Un logro: icono, nombre y cómo se consigue. Los que faltan se ven igual, apagados. */
function Item({ a, fresh }: { a: AchievementDef; fresh?: boolean }) {
  const earned = achievements.value[a.id];
  return (
    <li class={`achievement${earned ? ' is-earned' : ''}${fresh ? ' is-fresh' : ''}`}>
      <span class="achievement-badge" aria-hidden="true">
        <Icon name={a.icon as IconName} size={22} />
      </span>
      <div>
        <strong>{t(`ui.achievements.${a.id}.title`)}</strong>
        <p class="small muted">{t(`ui.achievements.${a.id}.body`)}</p>
        <p class="small">
          {earned ? (
            <span class="good">
              {t('ui.achievements.earnedOn', { scenario: t(`scenarios.${earned.scenarioId}.title`) })}
            </span>
          ) : (
            <span class="muted">{t('ui.achievements.locked')}</span>
          )}
        </p>
      </div>
    </li>
  );
}

const progress = (list: readonly AchievementDef[]) =>
  t('ui.achievements.progress', {
    earned: list.filter((a) => a.id in achievements.value).length,
    total: list.length,
  });

/** Lista completa, para el menú: cuántos llevas y cómo se consigue cada uno. */
export function AchievementsFold() {
  const list = ACHIEVEMENTS;
  return (
    <Fold icon="reputation" label={t('ui.achievements.title')} note={progress(list)}>
      {Object.keys(achievements.value).length === 0 && <p class="small muted">{t('ui.achievements.none')}</p>}
      <ul class="achievements">
        {list.map((a) => (
          <Item key={a.id} a={a} />
        ))}
      </ul>
    </Fold>
  );
}

/** En el informe final: primero los recién conseguidos, luego los que quedan en esta planta. */
export function AchievementsSection({ scenarioId }: { scenarioId: string }) {
  const fresh = freshAchievements.value;
  const list = achievementsOf(scenarioId);
  const rest = list.filter((a) => !fresh.includes(a.id));
  return (
    <Fold icon="reputation" label={t('ui.achievements.title')} note={progress(list)}>
      {fresh.length > 0 && (
        <>
          <h4>{t('ui.achievements.newTitle')}</h4>
          <ul class="achievements">
            {list
              .filter((a) => fresh.includes(a.id))
              .map((a) => (
                <Item key={a.id} a={a} fresh />
              ))}
          </ul>
        </>
      )}
      <ul class="achievements">
        {rest.map((a) => (
          <Item key={a.id} a={a} />
        ))}
      </ul>
    </Fold>
  );
}
