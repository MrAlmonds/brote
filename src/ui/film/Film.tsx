import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Debrief } from '../../engine';
import { t } from '../../app/i18n';
import { cinematic } from '../../app/settings';
import { play, type Cue } from '../../app/sound';
import { getSession } from '../../app/store';
import {
  advanceFilm,
  COMET_MS,
  filmDays,
  filmFacts,
  filmIndex,
  filmMap,
  filmStory,
  filmTally,
  inScene,
  isOver,
  planRatio,
  REEL_START,
  sceneIndex,
  seekBeat,
  seekTick,
  type FilmBeat,
  type FilmIndex,
  type FilmMap,
  type Playhead,
} from '../../game/logic/film';
import { STATUS_GLYPHS } from '../../game/logic/statusGlyphs';
import { More } from '../Disclosure';
import { Icon } from '../Icon';
import { IconButton } from '../IconButton';
import { caption, dayOf, holdOf } from './captions';
import { FilmFactsList } from './FilmFacts';
import { FilmLine } from './FilmLine';
import { FILM_COLORS, filmStage, paintFilm, type FilmShot, type FilmStage } from './paint';

/** Quien pide menos movimiento la ve escena a escena, sin que corra sola. */
const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
const MODES = ['mine', 'both'] as const;
type Mode = (typeof MODES)[number];
const NO_SCENES: FilmShot['scenes'] = new Map();
/** Lo que tarda en encenderse la red de contagios en la última escena. */
const NETWORK_MS = 1400;
const CUES: Partial<Record<FilmBeat['kind'], Cue>> = {
  spread: 'spread',
  known: 'positive',
  alert: 'alert',
  death: 'death',
};

interface StageProps {
  m: FilmMap;
  ix: FilmIndex;
  /** Ancho entre alto: más alto que la planta cuando la cámara se acerca. */
  ratio: number;
  /** Rótulo, si hay más de un plano. */
  title: string | null;
  name: string;
  caught: number;
  hidden: number;
  ready: (s: FilmStage | null) => void;
}

/** Un plano de la planta: el canvas y su rótulo. */
function Stage({ m, ix, ratio, title, name, caught, hidden, ready }: StageProps) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    ready(ref.current && filmStage(ref.current, m, ix, ratio));
    return () => ready(null);
  }, [m, ix, ratio]);
  return (
    <figure class="film-stage">
      {title && (
        <figcaption>
          <strong>{title}</strong> <Counts caught={caught} hidden={hidden} />
        </figcaption>
      )}
      <canvas
        ref={ref}
        role="img"
        aria-label={t('ui.film.stage', { name, caught, hidden })}
        style={{ aspectRatio: String(ratio) }}
      />
    </figure>
  );
}

function Counts({ caught, hidden }: { caught: number; hidden: number }) {
  return (
    <>
      <span class="film-n">{t('ui.film.caught', { count: caught })}</span>{' '}
      {hidden > 0 && <span class="film-n film-n-hidden">{t('ui.film.hidden', { count: hidden })}</span>}
    </>
  );
}

const LEGEND = ['carrier', 'infected', 'known'] as const;

/** Los mismos símbolos que en el plano. */
function Key({ look }: { look: (typeof LEGEND)[number] }) {
  const glyph = look === 'known' ? null : STATUS_GLYPHS[look === 'infected' ? 'infected' : 'colonized'];
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {glyph ? (
        <>
          <circle cx="12" cy="12" r="11" fill={FILM_COLORS[look]} />
          <path
            d={glyph.d}
            transform="translate(12 12) scale(0.86) translate(-12 -12)"
            fill="none"
            stroke="#ffffff"
            stroke-width={glyph.width}
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </>
      ) : (
        <circle cx="12" cy="12" r="9.5" fill="none" stroke={FILM_COLORS.known} stroke-width="4" />
      )}
    </svg>
  );
}

/**
 * La película del brote: la planta vista desde arriba con lo que pasó de verdad, parando en las escenas que
 * cambiaron la historia, y la misma partida sin intervenir para ver lo que se evitó.
 */
export function Film({ d }: { d: Debrief }) {
  const sim = getSession().sim;
  const m = useMemo(() => filmMap(sim.units[sim.focus]!.map), [sim]);
  const mine = useMemo(() => filmIndex(d.film.mine), [d]);
  const none = useMemo(() => (d.film.none ? filmIndex(d.film.none) : null), [d]);
  const beats = useMemo(() => filmStory(mine, d), [d]);
  const scenes = useMemo(() => sceneIndex(beats), [beats]);
  const days = useMemo(() => ({ mine: filmDays(mine), none: none && filmDays(none) }), [mine, none]);
  const facts = useMemo(() => filmFacts(mine), [mine]);
  const endTick = d.film.mine.endTick;
  const captions = beats.map((b) => caption(b, endTick));
  const holds = captions.map(holdOf);

  const [mode, setMode] = useState<Mode>('mine');
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  /** Antes de darle a ver, la portada: todos los contagios a la vez. */
  const [started, setStarted] = useState(false);
  const [now, setNow] = useState<Playhead>(REEL_START);
  const head = useRef<Playhead>(REEL_START);
  const stages = useRef<{ mine: FilmStage | null; none: FilmStage | null }>({ mine: null, none: null });
  const screen = useRef<HTMLDivElement>(null);
  const [narrow, setNarrow] = useState(true);

  const both = mode === 'both' && none !== null;
  const plan = planRatio(m);
  const over = started && !playing && now.beat === beats.length - 1;

  /** Pinta los planos; devuelve si la cámara aún se mueve. */
  const paint = (ms: number, time: number): boolean => {
    const p: Playhead = started ? head.current : { tick: endTick, beat: beats.length - 1, shown: Infinity };
    const last = beats[p.beat]!.kind === 'end' && p.tick >= endTick;
    const shot = {
      hold: holds[p.beat]!,
      network: last ? Math.min(1, p.shown / NETWORK_MS) : 0,
      pulse: playing ? time : 0,
    };
    const { mine: a, none: b } = stages.current;
    const close = !both && cinematic.value;
    const moving = !!a && paintFilm(a, { ...shot, head: p, beats, scenes, close }, close ? ms : Infinity);
    if (b)
      paintFilm(
        b,
        { ...shot, head: { ...p, shown: Infinity }, beats: [], scenes: NO_SCENES, close: false },
        Infinity,
      );
    return moving;
  };

  /** Un fotograma: avanza si está en marcha, y avisa a la interfaz solo cuando cambia algo que enseña. */
  const frame = (ms: number, time: number): boolean => {
    if (playing) {
      const before = head.current;
      const p = advanceFilm(before, ms, beats, holds, speed);
      head.current = p;
      const landed = (q: Playhead) => q.shown >= COMET_MS;
      if (p.beat !== before.beat || (landed(p) && !landed(before) && beats[p.beat]!.kind === 'spread')) {
        const kind = beats[p.beat]!.kind;
        const cue = CUES[kind];
        if (cue && (kind === 'spread') === landed(p)) play(cue);
      }
      if (
        p.beat !== before.beat ||
        inScene(p) !== inScene(before) ||
        landed(p) !== landed(before) ||
        Math.floor(p.tick / 6) !== Math.floor(before.tick / 6)
      )
        setNow(p);
      if (isOver(p, beats)) setPlaying(false);
    }
    return paint(ms, time) || playing;
  };
  const latest = useRef(frame);
  latest.current = frame;
  const loop = useRef({ id: 0, last: 0 });
  const run = () => {
    const l = loop.current;
    if (l.id) return;
    l.last = performance.now();
    const step = (time: number) => {
      const ms = Math.max(0, Math.min(120, time - l.last));
      l.last = time;
      l.id = latest.current(ms, time) ? requestAnimationFrame(step) : 0;
    };
    l.id = requestAnimationFrame(step);
  };
  useEffect(run, [now, mode, started, playing, speed, narrow, cinematic.value]);
  useEffect(() => {
    const el = screen.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      setNarrow(el.clientWidth < 640);
      run();
    });
    ro.observe(el);
    // Al salir de la pantalla se para: no tiene sentido que siga corriendo sin que nadie la vea.
    const io = new IntersectionObserver(([e]) => e && !e.isIntersecting && setPlaying(false));
    io.observe(el);
    return () => {
      ro.disconnect();
      io.disconnect();
      cancelAnimationFrame(loop.current.id);
      loop.current.id = 0;
    };
  }, []);

  // El botón de la portada desaparece al pulsarlo: el foco pasa a los mandos.
  const fromCover = useRef(false);
  useEffect(() => {
    if (!fromCover.current) return;
    fromCover.current = false;
    screen.current?.querySelector<HTMLElement>('.film-ctrl .btn-primary')?.focus({ preventScroll: true });
  }, [started]);

  const go = (p: Playhead) => {
    head.current = p;
    setNow(p);
    setStarted(true);
  };
  const reveal = () =>
    screen.current?.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' });
  /** Con la película parada, la escena se ve ya con el contagio hecho. */
  const step = (i: number) => go(seekBeat(i, beats, playing ? 0 : COMET_MS));
  const toggle = () => {
    if (!started) {
      fromCover.current = true;
      reveal();
    }
    if (calm) return step(over || !started ? 0 : now.beat + 1);
    if (playing) return setPlaying(false);
    if (!started || over) go(REEL_START);
    setPlaying(true);
  };
  const jump = (i: number) => {
    setPlaying(false);
    go(seekBeat(i, beats, COMET_MS));
    reveal();
  };
  const see = (tick: number) => {
    const i = beats.findIndex(
      (b) => (b.kind === 'arrival' || b.kind === 'spread') && b.carrier.tick === tick,
    );
    if (i >= 0) return jump(i);
    setPlaying(false);
    go(seekTick(tick, beats));
    reveal();
  };

  const tick = started ? now.tick : endTick;
  const counts = started ? filmTally(mine, now, scenes) : { caught: mine.caught.length, hidden: 0 };
  const others =
    none && (started ? filmTally(none, now, NO_SCENES) : { caught: none.caught.length, hidden: 0 });
  const line = captions[now.beat]!;
  const lastDay = dayOf(endTick, endTick);

  return (
    <section class="db-section film">
      <div class="film-head">
        <div>
          <h2>{t('ui.film.title')}</h2>
          <p class="muted">{t('ui.film.lead')}</p>
        </div>
        {none && (
          <div class="segmented" role="group" aria-label={t('ui.film.mode.label')}>
            {MODES.map((k) => (
              <button key={k} type="button" class="seg" aria-pressed={mode === k} onClick={() => setMode(k)}>
                {t(`ui.film.mode.${k}`)}
              </button>
            ))}
          </div>
        )}
      </div>
      <div class={`film-screen${both ? ' film-both' : ''}`} ref={screen}>
        <p class="film-hud">
          <strong>
            {started
              ? t('ui.film.day', { day: dayOf(tick, endTick) })
              : t('ui.film.cover', { count: counts.caught, days: lastDay })}
          </strong>
          {started && !both && (
            <span>
              <Counts {...counts} />
            </span>
          )}
        </p>
        <div class="film-stages">
          <Stage
            m={m}
            ix={mine}
            ratio={both ? plan : Math.min(plan, narrow ? 2.1 : 2.75)}
            title={both ? t('ui.film.mode.mine') : null}
            name={t('ui.film.mode.mine')}
            {...counts}
            ready={(s) => {
              stages.current.mine = s;
              run();
            }}
          />
          {both && others && (
            <Stage
              m={m}
              ix={none}
              ratio={plan}
              title={t('ui.film.none')}
              name={t('ui.film.none')}
              {...others}
              ready={(s) => {
                stages.current.none = s;
                run();
              }}
            />
          )}
          {!started && (
            <button type="button" class="btn btn-primary btn-lg film-watch" onClick={toggle}>
              <Icon name="play" />
              {t('ui.film.watch')}
            </button>
          )}
        </div>
        <ul class="legend-row film-keys film-legend">
          {LEGEND.map((k) => (
            <li key={k}>
              <Key look={k} />
              {t(`ui.film.legend.${k}`)}
            </li>
          ))}
        </ul>
        {started && (
          <div class={`film-sub${inScene(now) || over ? '' : ' past'}`} role="status">
            <Icon name={line.icon} size={24} />
            <p>
              <small>{line.over}</small> {line.text} {line.note && <span class="film-note">{line.note}</span>}
            </p>
          </div>
        )}
        <FilmLine
          mine={days.mine}
          none={days.none}
          beats={beats}
          endTick={endTick}
          tick={tick}
          beat={started ? now.beat : -1}
          onSeek={(v) => {
            setPlaying(false);
            go(seekTick(v, beats));
          }}
        />
        {started && (
          <div class="film-ctrl">
            <IconButton
              icon="rewind"
              label={t('ui.film.prev')}
              variant="ghost"
              disabled={now.beat === 0}
              onClick={() => step(now.beat - 1)}
            />
            <IconButton
              icon={over ? 'repeat' : playing ? 'pause' : 'play'}
              label={t(`ui.film.${over ? 'again' : playing ? 'pause' : 'play'}`)}
              variant="primary"
              onClick={toggle}
            />
            <IconButton
              icon="forward"
              label={t('ui.film.next')}
              variant="ghost"
              disabled={now.beat >= beats.length - 1}
              onClick={() => step(now.beat + 1)}
            />
            {!calm && (
              <button
                type="button"
                class="btn btn-ghost film-speed"
                aria-label={t('ui.film.speed', { speed: speed === 1 ? 2 : 1 })}
                onClick={() => setSpeed(speed === 1 ? 2 : 1)}
              >
                {`×${speed}`}
              </button>
            )}
          </div>
        )}
      </div>
      <FilmFactsList facts={facts} onSee={see} />
      <More label={t('ui.film.script')}>
        <ol class="film-script">
          {captions.map((c, i) => (
            <li key={i}>
              <button
                type="button"
                aria-current={started && i === now.beat ? 'step' : undefined}
                onClick={() => jump(i)}
              >
                <Icon name={c.icon} size={18} />
                <span>
                  <small>{c.over}</small> {c.text} {c.note && <span class="muted">{c.note}</span>}
                </span>
              </button>
            </li>
          ))}
        </ol>
        <p class="muted small">{t('ui.film.note')}</p>
      </More>
    </section>
  );
}
