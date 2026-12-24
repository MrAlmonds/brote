// Pantalla de los tres minijuegos del hospital: una portada corta, un minuto de juego y el cierre con lo
// que se lleva a la partida. Mientras se juega, el reloj del hospital está parado.

import { useEffect, useRef, useState } from 'preact/hooks';
import {
  bestOf,
  claimReward,
  closeMinigame,
  minigame,
  minigameSeed,
  playBeats,
  recordScore,
  rewardAvailable,
} from '../app/minigames';
import { useTune } from '../app/chiptune';
import { locale, t } from '../app/i18n';
import { prefersReducedMotion } from '../game/keyboard';
import { drawMinigame, fitCanvas, toGame } from '../game/minigamesView';
import {
  ROUND_S,
  newGame,
  setSize,
  step,
  tap,
  verdict,
  type BinId,
  type Game,
  type ItemKey,
  type Spot,
} from '../game/logic/minigames';
import { formatNumber } from './format';
import { Icon } from './Icon';
import { IconButton } from './IconButton';
import { useFocusTrap } from './focusTrap';

type Phase = 'intro' | 'play' | 'over';

export function Minigame() {
  const id = minigame.value;
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const game = useRef<Game | null>(null);
  const [phase, setPhase] = useState<Phase>('intro');
  const [hud, setHud] = useState({ score: 0, left: ROUND_S, hits: 0, mistakes: 0 });
  const [prize, setPrize] = useState<'none' | 'won' | 'used'>('none');
  const [record, setRecord] = useState(false);
  const live = useRef(phase);
  live.current = phase;
  useFocusTrap(root, phase);
  useTune('mini', phase === 'play');

  const start = () => {
    if (!id) return;
    const box = canvas.current?.getBoundingClientRect();
    if (box) setSize(box.width, box.height);
    game.current = newGame(id, minigameSeed() + Math.floor(Math.random() * 1024));
    setHud({ score: 0, left: ROUND_S, hits: 0, mistakes: 0 });
    setRecord(false);
    setPhase('play');
  };

  useEffect(() => {
    if (!id) return;
    const el = canvas.current!;
    const names = {
      spot: (k: Spot['key']) => t(`ui.mini.clean.spot.${k}`),
      bin: (b: BinId) => t(`ui.mini.waste.bin.${b}`),
      item: (i: ItemKey) => t(`ui.mini.waste.item.${i}`),
    };
    let raf = 0;
    let last = performance.now();
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      const g = game.current;
      if (!g) return;
      if (live.current === 'play') {
        playBeats(step(g, dt));
        if (g.over) {
          setPhase('over');
          setRecord(recordScore(id, g.score));
          setPrize(rewardAvailable() ? (claimReward(id) ? 'won' : 'used') : 'used');
        }
        setHud({ score: g.score, left: g.left, hits: g.hits, mistakes: g.mistakes });
      }
      const c = fitCanvas(el);
      if (c) drawMinigame(c, g, names);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [id]);

  if (!id) return null;
  const num = (n: number) => formatNumber(locale.value, n);
  const best = bestOf(id);
  const g = game.current;

  const press = (e: PointerEvent) => {
    if (live.current !== 'play' || !game.current) return;
    const el = canvas.current!;
    const p = toGame(el, e.clientX, e.clientY);
    playBeats(tap(game.current, p.x, p.y));
  };

  return (
    <div
      class={`mini mini-${id}${prefersReducedMotion() ? ' mini-calm' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label={t(`ui.mini.${id}.title`)}
      ref={root}
    >
      <canvas
        ref={canvas}
        class="mini-canvas"
        aria-label={t(`ui.mini.${id}.canvas`)}
        onPointerDown={press}
        onContextMenu={(e) => e.preventDefault()}
      />
      {phase === 'play' && (
        <header class="mini-top">
          <div class="mini-score">
            <strong>{num(hud.score)}</strong>
            <small>{t('ui.mini.score')}</small>
          </div>
          <div class="mini-clock" role="timer" aria-label={t('ui.mini.left', { s: Math.ceil(hud.left) })}>
            <div class="mini-bar">
              <i style={{ width: `${(hud.left / ROUND_S) * 100}%` }} />
            </div>
            <small>{t('ui.mini.seconds', { count: Math.ceil(hud.left) })}</small>
          </div>
          <IconButton icon="close" label={t('ui.mini.leave')} onClick={closeMinigame} />
        </header>
      )}
      {phase === 'play' && (
        <p class="mini-goal" role="status">
          {id === 'trace' && g?.kind === 'trace'
            ? t('ui.mini.trace.goal', { lot: g.target })
            : t(`ui.mini.${id}.goal`)}
        </p>
      )}
      {phase !== 'play' && (
        <div class="mini-card">
          <h2>{t(`ui.mini.${id}.title`)}</h2>
          {phase === 'intro' ? (
            <>
              <p>{t(`ui.mini.${id}.intro`)}</p>
              <p class="small muted">{t(`ui.mini.${id}.truth`)}</p>
              <p class="small muted">
                {rewardAvailable() ? t(`ui.mini.prize.${id}`) : t('ui.mini.prize.spent')}
              </p>
            </>
          ) : (
            <>
              <p class="mini-final">
                <strong>{num(hud.score)}</strong>
                <span>{t('ui.mini.score')}</span>
              </p>
              <p>
                {t('ui.mini.result', { hits: num(hud.hits), mistakes: num(hud.mistakes) })}{' '}
                {t(`ui.mini.verdict.${g ? verdict(g) : 'poor'}`)}
              </p>
              {record && <p class="mini-record">{t('ui.mini.record')}</p>}
              {!record && best > 0 && <p class="small muted">{t('ui.mini.best', { score: num(best) })}</p>}
              <p class={prize === 'won' ? 'mini-prize' : 'small muted'}>
                {prize === 'won' ? t(`ui.mini.won.${id}`) : t('ui.mini.prize.spent')}
              </p>
            </>
          )}
          <div class="mini-buttons">
            <button type="button" class="btn btn-primary" data-autofocus onClick={start}>
              <Icon name="play" />
              {phase === 'intro' ? t('ui.mini.start') : t('ui.mini.again')}
            </button>
            <button type="button" class="btn" onClick={closeMinigame}>
              {t('ui.mini.back')}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
