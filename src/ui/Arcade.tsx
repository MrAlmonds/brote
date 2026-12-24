import { useEffect, useRef, useState } from 'preact/hooks';
import { bestArcade, playBeats, recordArcade } from '../app/arcade';
import { useTune } from '../app/chiptune';
import { locale, t } from '../app/i18n';
import { prefersReducedMotion } from '../game/keyboard';
import { ArcadeView, type Stick } from '../game/arcadeView';
import {
  FIRST_WAVE,
  lessonOf,
  MAX_DOSES,
  MAX_LIVES,
  multiplier,
  newArcade,
  stepArcade,
  type Arcade as State,
  type Weapon,
} from '../game/logic/arcade';
import { Dish } from './Dish';
import { useFocusTrap } from './focusTrap';
import { formatNumber } from './format';
import { Icon } from './Icon';
import { IconButton } from './IconButton';

type Phase = 'intro' | 'play' | 'pause' | 'over';
/** Lo que se lee por encima del lienzo. */
interface Hud {
  score: number;
  wave: number;
  lives: number;
  gloves: boolean;
  doses: number;
  mult: number;
  resistance: number;
}
const read = (s: State): Hud => ({
  score: s.score,
  wave: s.wave,
  lives: s.lives,
  gloves: s.gloves,
  doses: s.doses,
  mult: multiplier(s),
  resistance: Math.round(s.resistance * 100),
});

const KEYS: Record<string, [number, number, 'move' | 'aim']> = {
  w: [0, -1, 'move'],
  s: [0, 1, 'move'],
  a: [-1, 0, 'move'],
  d: [1, 0, 'move'],
  arrowup: [0, -1, 'aim'],
  arrowdown: [0, 1, 'aim'],
  arrowleft: [-1, 0, 'aim'],
  arrowright: [1, 0, 'aim'],
};
/** Recorrido del mando táctil, en píxeles. */
const REACH = 48;
const WEAPONS: readonly Weapon[] = ['gel', 'soap'];
const TIP_MS = 5200;

/** «Zona de inhibición»: el primero de los juegos del ordenador. */
export function Arcade({ onLeave }: { onLeave: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const game = useRef<State>(newArcade(1));
  const [phase, setPhase] = useState<Phase>('intro');
  const [hud, setHud] = useState<Hud>(() => read(game.current));
  const [weapon, setWeapon] = useState<Weapon>('gel');
  const [tip, setTip] = useState<string | null>(null);
  const [record, setRecord] = useState(false);
  // Lo que se tiene pulsado: lo lee el bucle, no hace falta volver a pintar.
  const input = useRef({
    keys: new Set<string>(),
    mouse: null as [number, number] | null,
    firing: false,
    zone: false,
    move: null as (Stick & { id: number }) | null,
    aim: null as (Stick & { id: number }) | null,
  });
  const live = useRef({ phase, weapon });
  live.current = { phase, weapon };
  useFocusTrap(root, phase);
  useTune('zone', phase === 'play', hud.wave);

  const release = () => {
    const i = input.current;
    i.keys.clear();
    i.firing = i.zone = false;
    i.move = i.aim = null;
  };
  const start = () => {
    game.current = newArcade(Math.floor(Math.random() * 2 ** 31));
    release();
    setHud(read(game.current));
    setWeapon('gel');
    setTip(null);
    setPhase('play');
  };
  const pause = () => {
    release();
    setPhase('pause');
  };
  const zone = () => (input.current.zone = true);

  useEffect(() => {
    if (!tip) return;
    const id = setTimeout(() => setTip(null), TIP_MS);
    return () => clearTimeout(id);
  }, [tip]);

  useEffect(() => {
    const el = canvas.current!;
    const view = new ArcadeView(el, prefersReducedMotion(), (n) => formatNumber(locale.value, n));
    view.resize();
    const watch = new ResizeObserver(() => view.resize());
    watch.observe(el);
    let raf = 0;
    let last = performance.now();
    let shown = '';
    let warned = false;
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      const i = input.current;
      const s = game.current;
      if (live.current.phase === 'play') {
        let [mx, my, ax, ay] = [0, 0, 0, 0];
        for (const k of i.keys) {
          const way = KEYS[k];
          if (way?.[2] === 'move') [mx, my] = [mx + way[0], my + way[1]];
          else if (way) [ax, ay] = [ax + way[0], ay + way[1]];
        }
        let fire = ax !== 0 || ay !== 0;
        if (i.move) [mx, my] = [i.move.dx, i.move.dy];
        if (i.aim) {
          [ax, ay] = [i.aim.dx, i.aim.dy];
          fire = Math.hypot(ax, ay) > 0.25;
        } else if (i.mouse && !fire) {
          const [x, y] = view.toDish(...i.mouse);
          const d = Math.hypot(x - s.x, y - s.y) || 1;
          [ax, ay] = [(x - s.x) / d, (y - s.y) / d];
          fire = i.firing;
        }
        const used = s.dosesUsed;
        const beats = stepArcade(s, { mx, my, ax, ay, fire, weapon: live.current.weapon, zone: i.zone }, dt);
        i.zone = false;
        view.react(beats);
        playBeats(beats);
        for (const b of beats) {
          if (b.type === 'wave') {
            const debut = FIRST_WAVE[b.wave];
            setTip(debut ? `new.${debut}` : null);
            if (b.wave === 1) warned = false;
          } else if (b.type === 'plasmid' && !warned) {
            warned = true;
            setTip('plasmid');
          } else if (b.type === 'pickup') setTip(`got.${b.kind}`);
        }
        if (s.dosesUsed > used && s.germs.some((g) => g.resistant)) setTip('zone');
        const next = read(s);
        const key = JSON.stringify(next);
        if (key !== shown) {
          shown = key;
          setHud(next);
        }
        if (s.over) {
          setRecord(recordArcade('zone', { score: s.score, wave: s.wave }));
          release();
          setPhase('over');
        }
      }
      view.draw(s, live.current.phase === 'pause' ? 0 : dt, [i.move, i.aim]);
    };
    raf = requestAnimationFrame(frame);

    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      // Ninguna tecla llega a la planta mientras se juega.
      if (k !== 'tab') e.stopPropagation();
      const { phase: now } = live.current;
      if (k === 'escape' || (k === 'p' && now === 'play')) {
        if (e.repeat) return;
        if (now === 'play') pause();
        else onLeave();
        return;
      }
      if (now !== 'play' || e.ctrlKey || e.metaKey || e.altKey) return;
      if (k in KEYS) input.current.keys.add(k);
      else if (k === ' ') {
        if (!e.repeat) zone();
      } else if (k === '1') setWeapon('gel');
      else if (k === '2') setWeapon('soap');
      else if (k === 'q') setWeapon((w) => (w === 'gel' ? 'soap' : 'gel'));
      else return;
      e.preventDefault();
    };
    const onUp = (e: KeyboardEvent) => input.current.keys.delete(e.key.toLowerCase());
    const onBlur = () => live.current.phase === 'play' && pause();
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

  const at = (e: PointerEvent): [number, number] => {
    const box = canvas.current!.getBoundingClientRect();
    return [e.clientX - box.left, e.clientY - box.top];
  };
  const down = (e: PointerEvent) => {
    if (phase !== 'play') return;
    const [x, y] = at(e);
    const i = input.current;
    canvas.current!.setPointerCapture(e.pointerId);
    if (e.pointerType === 'mouse') {
      i.mouse = [x, y];
      if (e.button === 0) i.firing = true;
      return;
    }
    i.mouse = null;
    const side = x < canvas.current!.clientWidth / 2 ? 'move' : 'aim';
    i[side] ??= { id: e.pointerId, x, y, dx: 0, dy: 0 };
  };
  const move = (e: PointerEvent) => {
    const [x, y] = at(e);
    const i = input.current;
    if (e.pointerType === 'mouse') {
      i.mouse = [x, y];
      return;
    }
    for (const k of [i.move, i.aim]) {
      if (k?.id !== e.pointerId) continue;
      const d = Math.max(REACH, Math.hypot(x - k.x, y - k.y));
      k.dx = (x - k.x) / d;
      k.dy = (y - k.y) / d;
    }
  };
  const up = (e: PointerEvent) => {
    const i = input.current;
    if (e.pointerType === 'mouse') i.firing = false;
    if (i.move?.id === e.pointerId) i.move = null;
    if (i.aim?.id === e.pointerId) i.aim = null;
  };
  const num = (n: number) => formatNumber(locale.value, n);
  const best = bestArcade('zone');

  return (
    <div class="arcade" role="dialog" aria-modal="true" aria-label={t('ui.arcade.zone.title')} ref={root}>
      <canvas
        ref={canvas}
        tabIndex={phase === 'play' ? 0 : -1}
        data-autofocus={phase === 'play' ? true : undefined}
        aria-label={t('ui.arcade.canvas')}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onWheel={() => phase === 'play' && setWeapon((w) => (w === 'gel' ? 'soap' : 'gel'))}
        onContextMenu={(e) => e.preventDefault()}
      />
      {phase !== 'intro' && (
        <header class="arcade-top">
          <div class="arcade-score">
            <strong>{num(hud.score)}</strong>
            {hud.mult > 1 && <span class="arcade-mult">×{hud.mult}</span>}
            <small>{t('ui.arcade.wave', { n: Math.max(1, hud.wave) })}</small>
          </div>
          <div
            class="arcade-lives"
            role="img"
            aria-label={t('ui.arcade.lives', { value: hud.lives, of: MAX_LIVES })}
          >
            {Array.from({ length: MAX_LIVES }, (_, i) => (
              <i key={i} class={i < hud.lives ? 'on' : undefined} />
            ))}
            {hud.gloves && <Icon name="hand" size={20} />}
          </div>
          {phase === 'play' && <IconButton icon="pause" label={t('ui.arcade.pause')} onClick={pause} />}
        </header>
      )}
      {phase === 'play' && (
        <>
          {tip && (
            <p class="arcade-tip" role="status" key={tip}>
              {t(`ui.arcade.tip.${tip}`)}
            </p>
          )}
          <div class="arcade-tools" onPointerDown={(e) => e.preventDefault()}>
            {WEAPONS.map((w, i) => (
              <button
                key={w}
                type="button"
                class={`btn arcade-tool${weapon === w ? ' btn-primary' : ''}`}
                aria-pressed={weapon === w}
                onClick={() => setWeapon(w)}
              >
                <Icon name={w === 'gel' ? 'hygiene' : 'clean'} size={22} />
                {t(`ui.arcade.weapon.${w}`)}
                <kbd>{i + 1}</kbd>
              </button>
            ))}
            <button type="button" class="btn arcade-tool" disabled={hud.doses === 0} onClick={zone}>
              <Icon name="antibiotics" size={22} />
              <span>
                {t('ui.arcade.weapon.zone')}
                <span class="sr-only"> {t('ui.arcade.doses', { value: hud.doses, of: MAX_DOSES })}</span>
                <span class="arcade-doses" aria-hidden="true">
                  {Array.from({ length: MAX_DOSES }, (_, i) => (
                    <i key={i} class={i < hud.doses ? 'on' : undefined} />
                  ))}
                </span>
              </span>
              <kbd>{t('ui.pause.space')}</kbd>
            </button>
          </div>
        </>
      )}
      {phase !== 'play' && (
        <div class="arcade-shade">
          <div class="modal arcade-card">
            {phase === 'intro' ? (
              <>
                <header class="arcade-title">
                  <Dish share={1} size={64} />
                  <h2>{t('ui.arcade.zone.title')}</h2>
                </header>
                <p>{t('ui.arcade.intro')}</p>
                <ul class="arcade-rules">
                  <li>
                    <Icon name="hygiene" size={24} />
                    <span>{t('ui.arcade.rule.gel')}</span>
                  </li>
                  <li>
                    <Icon name="clean" size={24} />
                    <span>{t('ui.arcade.rule.soap')}</span>
                  </li>
                  <li>
                    <Icon name="antibiotics" size={24} />
                    <span>{t('ui.arcade.rule.zone')}</span>
                  </li>
                </ul>
                <p class="muted small for-keys">{t('ui.arcade.keys')}</p>
                <p class="muted small for-touch">{t('ui.arcade.touch')}</p>
              </>
            ) : phase === 'pause' ? (
              <h2>{t('ui.arcade.paused')}</h2>
            ) : (
              <>
                <h2>{t('ui.arcade.over')}</h2>
                <p class="arcade-final">
                  <strong>{num(hud.score)}</strong>
                  <span>{t('ui.arcade.reached', { n: hud.wave })}</span>
                </p>
                {record && <p class="note note-green">{t('ui.arcade.newBest')}</p>}
                <p>
                  {t(`ui.arcade.lesson.${lessonOf(game.current)}`, {
                    doses: game.current.dosesUsed,
                    share: hud.resistance,
                  })}
                </p>
              </>
            )}
            {best && !record && (
              <p class="muted small">{t('ui.arcade.best', { score: num(best.score), n: best.wave })}</p>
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
