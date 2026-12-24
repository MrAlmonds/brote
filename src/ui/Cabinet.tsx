import { useEffect, useRef, useState } from 'preact/hooks';
import { bestArcade, playCues, recordArcade, type PcGame } from '../app/arcade';
import { useTune } from '../app/chiptune';
import { locale, t } from '../app/i18n';
import type { Cabinet as Game, MakeCabinet, Reading } from '../game/cabinet';
import { GramCabinet } from '../game/gramView';
import { prefersReducedMotion } from '../game/keyboard';
import { LysisCabinet } from '../game/lysisView';
import { MAX_RESERVE } from '../game/logic/gram';
import { MAX_LIVES } from '../game/logic/lysis';
import { useFocusTrap } from './focusTrap';
import { formatNumber } from './format';
import { GameCover } from './GameCover';
import { Icon, type IconName } from './Icon';
import { IconButton } from './IconButton';

type Phase = 'intro' | 'play' | 'pause' | 'over';
type Id = Exclude<PcGame, 'zone'>;
interface Setup {
  make: MakeCabinet;
  rules: readonly (readonly [key: string, icon: IconName | 'pos' | 'neg'])[];
  /** Botones de abajo: las armas y lo que se gasta. */
  tools: readonly string[];
  ammo: string | null;
  max: number;
}
const SETUP: Record<Id, Setup> = {
  gram: {
    make: (...a) => new GramCabinet(...a),
    rules: [
      ['pos', 'pos'],
      ['neg', 'neg'],
      ['reserve', 'antibiotics'],
    ],
    tools: ['pos', 'neg'],
    ammo: 'reserve',
    max: MAX_RESERVE,
  },
  lysis: {
    make: (...a) => new LysisCabinet(...a),
    rules: [
      ['bounce', 'move'],
      ['host', 'repeat'],
      ['bald', 'lock'],
    ],
    tools: ['coccus', 'rod', 'runner'],
    ammo: null,
    max: MAX_LIVES,
  },
};
const TIP_MS = 4600;

/** El signo de la tinción: + violeta y redondo, − rosa y alargado. */
function GramSign({ kind }: { kind: 'pos' | 'neg' }) {
  return <i class={`gram-sign gram-${kind}`} aria-hidden="true" />;
}

/** El botón de cada arma: el signo del antibiótico, o la forma de la bacteria a la que entra el fago. */
function ToolSign({ id }: { id: string }) {
  if (id === 'pos' || id === 'neg') return <GramSign kind={id} />;
  return <i class={`host-sign host-${id}`} aria-hidden="true" />;
}

function Ammo({ value, max }: { value: number; max: number }) {
  return (
    <span class="arcade-doses" aria-hidden="true">
      {Array.from({ length: max }, (_, i) => (
        <i key={i} class={i < value ? 'on' : undefined} />
      ))}
    </span>
  );
}

/** Un juego del ordenador: el lienzo, el marcador y las tarjetas de empezar, pausa y final. */
export function Cabinet({ id, onLeave }: { id: Id; onLeave: () => void }) {
  const setup = SETUP[id];
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const game = useRef<Game | null>(null);
  const [phase, setPhase] = useState<Phase>('intro');
  const [hud, setHud] = useState<Reading | null>(null);
  const [tip, setTip] = useState<string | null>(null);
  const [record, setRecord] = useState(false);
  const live = useRef(phase);
  live.current = phase;
  useFocusTrap(root, phase);
  useTune(id, phase === 'play', hud?.stage);
  const num = (n: number) => formatNumber(locale.value, n);

  const start = () => {
    game.current!.reset(Math.floor(Math.random() * 2 ** 31));
    setHud(game.current!.read());
    setTip(null);
    setRecord(false);
    setPhase('play');
  };
  const pause = () => {
    game.current!.release();
    setPhase('pause');
  };

  useEffect(() => {
    if (!tip) return;
    const timer = setTimeout(() => setTip(null), TIP_MS);
    return () => clearTimeout(timer);
  }, [tip]);

  useEffect(() => {
    const el = canvas.current!;
    const g = setup.make(el, prefersReducedMotion(), (n, digits) => formatNumber(locale.value, n, digits));
    game.current = g;
    const watch = new ResizeObserver(() => g.resize());
    watch.observe(el);
    let raf = 0;
    let last = performance.now();
    let shown = '';
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      const playing = live.current === 'play';
      const f = g.frame(live.current === 'pause' ? 0 : dt, playing);
      if (!playing) return;
      playCues(f.cues);
      if (f.tip) setTip(f.tip);
      const next = g.read();
      const key = JSON.stringify(next);
      if (key !== shown) {
        shown = key;
        setHud(next);
      }
      if (f.over) {
        live.current = 'over';
        setRecord(recordArcade(id, { score: next.score, wave: next.stage }));
        g.release();
        setPhase('over');
      }
    };
    raf = requestAnimationFrame(frame);

    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      // Ninguna tecla llega a la planta mientras se juega.
      if (k !== 'tab') e.stopPropagation();
      const now = live.current;
      if (k === 'escape' || (k === 'p' && now === 'play')) {
        if (e.repeat) return;
        if (now === 'play') pause();
        else onLeave();
        return;
      }
      if (now !== 'play' || e.ctrlKey || e.metaKey || e.altKey) return;
      // Un botón con el foco se pulsa con espacio o Intro, como siempre.
      if ((k === ' ' || k === 'enter') && e.target instanceof HTMLButtonElement) return;
      if (g.key(k, true, e.repeat)) e.preventDefault();
    };
    const onUp = (e: KeyboardEvent) => void g.key(e.key.toLowerCase(), false, false);
    const onBlur = () => live.current === 'play' && pause();
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);
    document.addEventListener('visibilitychange', onBlur);
    return () => {
      cancelAnimationFrame(raf);
      watch.disconnect();
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
      document.removeEventListener('visibilitychange', onBlur);
    };
  }, []);

  const point = (type: 'down' | 'move' | 'up') => (e: PointerEvent) => {
    if (phase !== 'play' || !e.isPrimary) return;
    const box = canvas.current!.getBoundingClientRect();
    if (type === 'down') canvas.current!.setPointerCapture(e.pointerId);
    game.current!.pointer(type, e.clientX - box.left, e.clientY - box.top, e.pointerType !== 'mouse');
  };
  const best = bestArcade(id);
  const gauge = hud?.gauge;

  return (
    <div
      class={`arcade cabinet-${id}`}
      role="dialog"
      aria-modal="true"
      aria-label={t(`ui.arcade.${id}.title`)}
      ref={root}
    >
      <canvas
        ref={canvas}
        tabIndex={phase === 'play' ? 0 : -1}
        data-autofocus={phase === 'play' ? true : undefined}
        aria-label={t(`ui.arcade.${id}.canvas`)}
        onPointerDown={point('down')}
        onPointerMove={point('move')}
        onPointerUp={point('up')}
        onPointerCancel={point('up')}
        onContextMenu={(e) => e.preventDefault()}
      />
      {hud && gauge && phase !== 'intro' && (
        <header class="arcade-top">
          <div class="arcade-score">
            <strong>{num(hud.score)}</strong>
            {hud.mult > 1 && <span class="arcade-mult">×{hud.mult}</span>}
            <small>{t(`ui.arcade.${id}.stage`, { n: hud.stage })}</small>
          </div>
          <div class={`arcade-gauge${gauge.danger ? ' is-danger' : ''}`}>
            <span>{t(`ui.arcade.${id}.gauge`, gauge.params)}</span>
            <span class="arcade-bar" aria-hidden="true">
              <i style={{ width: `${Math.max(0, Math.min(1, gauge.share)) * 100}%` }} />
            </span>
            {!setup.ammo && (
              <>
                <span class="sr-only">{t(`ui.arcade.${id}.ammo`, { value: hud.ammo, of: setup.max })}</span>
                <Ammo value={hud.ammo} max={setup.max} />
              </>
            )}
          </div>
          {phase === 'play' && <IconButton icon="pause" label={t('ui.arcade.pause')} onClick={pause} />}
        </header>
      )}
      {phase === 'play' && hud && (
        <>
          {tip && (
            <p class="arcade-tip" role="status" key={tip}>
              {t(`ui.arcade.${id}.tip.${tip}`)}
            </p>
          )}
          {(hud.tools ?? setup.tools).length > 1 && (
            <div class="arcade-tools" onPointerDown={(e) => e.preventDefault()}>
              {(hud.tools ?? setup.tools).map((w, i) => (
                <button
                  key={w}
                  type="button"
                  class={`btn arcade-tool${hud.weapon === w ? ' btn-primary' : ''}`}
                  aria-pressed={hud.weapon === w}
                  onClick={() => game.current!.use(w)}
                >
                  <ToolSign id={w} />
                  {t(`ui.arcade.${id}.tool.${w}`)}
                  <kbd>{i + 1}</kbd>
                </button>
              ))}
              {setup.ammo && (
                <button
                  type="button"
                  class="btn arcade-tool"
                  disabled={hud.ammo === 0}
                  onClick={() => game.current!.use(setup.ammo!)}
                >
                  <Icon name="antibiotics" size={22} />
                  <span>
                    {t(`ui.arcade.${id}.tool.${setup.ammo}`)}
                    <span class="sr-only">
                      {' '}
                      {t(`ui.arcade.${id}.ammo`, { value: hud.ammo, of: setup.max })}
                    </span>
                    <Ammo value={hud.ammo} max={setup.max} />
                  </span>
                  <kbd>{t('ui.pause.space')}</kbd>
                </button>
              )}
            </div>
          )}
        </>
      )}
      {phase !== 'play' && (
        <div class="arcade-shade">
          <div class="modal arcade-card">
            {phase === 'intro' ? (
              <>
                <header class="arcade-title">
                  <GameCover id={id} />
                  <h2>{t(`ui.arcade.${id}.title`)}</h2>
                </header>
                <p>{t(`ui.arcade.${id}.intro`)}</p>
                <ul class="arcade-rules">
                  {setup.rules.map(([key, icon]) => (
                    <li key={key}>
                      {icon === 'pos' || icon === 'neg' ? (
                        <GramSign kind={icon} />
                      ) : (
                        <Icon name={icon} size={24} />
                      )}
                      <span>{t(`ui.arcade.${id}.rule.${key}`)}</span>
                    </li>
                  ))}
                </ul>
                <p class="muted small for-keys">{t(`ui.arcade.${id}.keys`)}</p>
                <p class="muted small for-touch">{t(`ui.arcade.${id}.touch`)}</p>
              </>
            ) : phase === 'pause' ? (
              <h2>{t('ui.arcade.paused')}</h2>
            ) : (
              <>
                <h2>{t(`ui.arcade.${id}.over`)}</h2>
                <p class="arcade-final">
                  <strong>{num(hud?.score ?? 0)}</strong>
                  <span>{t(`ui.arcade.${id}.reached`, { n: hud?.stage ?? 1 })}</span>
                </p>
                {record && <p class="note note-green">{t('ui.arcade.newBest')}</p>}
                {id === 'lysis' && (
                  <p class="muted small">{t(`ui.arcade.${id}.chain`, game.current!.facts())}</p>
                )}
                <p>{t(`ui.arcade.${id}.lesson.${game.current!.lesson()}`, game.current!.facts())}</p>
              </>
            )}
            {best && !record && (
              <p class="muted small">{t(`ui.arcade.${id}.best`, { score: num(best.score), n: best.wave })}</p>
            )}
            <div class="modal-pair">
              <button
                type="button"
                class="btn btn-primary btn-lg"
                data-autofocus
                onClick={phase === 'pause' ? () => setPhase('play') : start}
              >
                <Icon name={phase === 'over' ? 'repeat' : 'play'} />
                {t(`ui.arcade.go.${phase}`)}
              </button>
              <button type="button" class="btn btn-lg" onClick={onLeave}>
                <Icon name="arcade" size={20} />
                {t('ui.arcade.others')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
