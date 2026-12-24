import { useEffect, useRef, useState } from 'preact/hooks';
import { bestArcade, closeArcade, PC_GAMES, type PcGame } from '../app/arcade';
import { useTune } from '../app/chiptune';
import { locale, t } from '../app/i18n';
import { Arcade } from './Arcade';
import { Cabinet } from './Cabinet';
import { useFocusTrap } from './focusTrap';
import { formatNumber } from './format';
import { GameCover } from './GameCover';
import { Icon } from './Icon';

/** El ordenador del control: un escritorio con sus juegos. */
export function Computer() {
  const [game, setGame] = useState<PcGame | null>(null);
  // Al volver de un juego, el foco se queda en su botón.
  const [last, setLast] = useState<PcGame>('zone');
  const leave = () => setGame(null);
  if (game === 'zone') return <Arcade onLeave={leave} />;
  if (game) return <Cabinet id={game} onLeave={leave} />;
  return (
    <Desk
      last={last}
      onPick={(id) => {
        setLast(id);
        setGame(id);
      }}
    />
  );
}

function Desk({ last, onPick }: { last: PcGame; onPick: (id: PcGame) => void }) {
  const root = useRef<HTMLDivElement>(null);
  useFocusTrap(root, 'desk');
  useTune('mini', false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') e.stopPropagation();
      if (e.key === 'Escape' && !e.repeat) closeArcade();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);
  return (
    <div class="arcade" role="dialog" aria-modal="true" aria-label={t('ui.arcade.desk.title')} ref={root}>
      <div class="arcade-shade">
        <div class="modal arcade-card desk">
          <h2>{t('ui.arcade.desk.title')}</h2>
          <p>{t('ui.arcade.desk.intro')}</p>
          <ul class="desk-games">
            {PC_GAMES.map((id) => {
              const best = bestArcade(id);
              return (
                <li key={id}>
                  <button
                    type="button"
                    class="btn desk-game"
                    data-game={id}
                    data-autofocus={id === last ? true : undefined}
                    onClick={() => onPick(id)}
                  >
                    <GameCover id={id} />
                    <span>
                      <strong>{t(`ui.arcade.${id}.title`)}</strong>
                      <small>{t(`ui.arcade.${id}.hint`)}</small>
                      <small class="desk-best">
                        {best
                          ? t('ui.arcade.desk.score', { score: formatNumber(locale.value, best.score) })
                          : t('ui.arcade.desk.fresh')}
                      </small>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <button type="button" class="btn btn-lg desk-leave" onClick={closeArcade}>
            <Icon name="exit" size={20} />
            {t('ui.arcade.leave')}
          </button>
        </div>
      </div>
    </div>
  );
}
