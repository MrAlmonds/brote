import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { t } from '../../app/i18n';
import type { FilmBeat, FilmCounts } from '../../game/logic/film';
import { linearScale, linePath, niceTicks, round } from '../charts/scale';
import { Tip, type TipState } from '../charts/Tip';
import { FILM_COLORS } from './paint';

const H = 74;
const M = { top: 12, bottom: 16 };
/** Media anchura del tirador: la barra y el gráfico comparten escala. */
const THUMB = 9;

interface Props {
  mine: readonly FilmCounts[];
  none: readonly FilmCounts[] | null;
  beats: readonly FilmBeat[];
  endTick: number;
  tick: number;
  beat: number;
  onSeek: (tick: number) => void;
}

const area = (top: readonly (readonly [number, number])[], base: readonly (readonly [number, number])[]) =>
  `${linePath(top)}L${[...base]
    .reverse()
    .map(([x, y]) => `${round(x)},${round(y)}`)
    .join('L')}Z`;

/** Línea de tiempo: los portadores de cada día (conocidos y sin detectar), las escenas y el cabezal. */
export function FilmLine({ mine, none, beats, endTick, tick, beat, onSeek }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [W, setW] = useState(600);
  const [tip, setTip] = useState<TipState | null>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const measure = () => setW(Math.max(200, Math.round(el.clientWidth)));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const top = niceTicks(
    Math.max(1, ...mine.map((d) => d.carriers), ...(none ?? []).map((d) => d.carriers)),
    2,
    1,
  );
  const x = linearScale([0, endTick], [THUMB, W - THUMB]);
  const y = linearScale([0, top.max], [H - M.bottom, M.top]);
  const at = (i: number) => x(Math.min(endTick, i * 24 + 12));
  const zero = mine.map((_, i) => [at(i), y(0)] as const);
  const known = mine.map((d, i) => [at(i), y(d.carriers - d.hidden)] as const);
  const all = mine.map((d, i) => [at(i), y(d.carriers)] as const);
  const days = Math.ceil(endTick / 24);
  const marks = niceTicks(days, W > 520 ? 8 : 4).ticks.filter((d) => d >= 1 && d <= days);
  const dayName = (i: number) => t('ui.film.day', { day: i + 1 });

  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    const r = box.current!.getBoundingClientRect();
    const i = Math.floor(
      x.domain[0] + (((e.clientX - r.left - THUMB) / (r.width - 2 * THUMB)) * endTick) / 24,
    );
    const d = mine[i];
    if (!d) return setTip(null);
    setTip({
      x: at(i),
      y: M.top,
      lines: [
        dayName(i),
        t('ui.film.chart.tip', { known: d.carriers - d.hidden, hidden: d.hidden }),
        ...(none?.[i] ? [t('ui.film.chart.tipNone', { n: none[i]!.carriers })] : []),
      ],
    });
  };

  return (
    <div class="film-line">
      <ul class="legend-row film-keys">
        <li>
          <i style={{ background: FILM_COLORS.carrier }} />
          {t('ui.film.chart.hidden')}
        </li>
        <li>
          <i style={{ background: FILM_COLORS.known }} />
          {t('ui.film.chart.known')}
        </li>
        {none && (
          <li>
            <i class="film-key-none" />
            {t('ui.film.none')}
          </li>
        )}
      </ul>
      <div class="film-line-box" ref={box} onPointerMove={onMove} onPointerLeave={() => setTip(null)}>
        <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img" aria-label={t('ui.film.chart.title')}>
          <line class="film-axis" x1={THUMB} x2={W - THUMB} y1={y(0)} y2={y(0)} />
          <line class="film-grid" x1={THUMB} x2={W - THUMB} y1={y(top.max)} y2={y(top.max)} />
          <text class="film-tick" x={THUMB} y={y(top.max) - 3}>
            {top.max}
          </text>
          <path d={area(known, zero)} fill={FILM_COLORS.known} />
          <path d={area(all, known)} fill={FILM_COLORS.carrier} />
          {none && (
            <path
              d={linePath(none.map((d, i) => [at(i), y(d.carriers)] as const))}
              fill="none"
              stroke={FILM_COLORS.none}
              stroke-width="2"
              stroke-dasharray="4 4"
              stroke-linejoin="round"
            />
          )}
          {beats.map((b, i) => (
            <circle
              key={i}
              class={`film-beat${i === beat ? ' on' : ''}`}
              cx={round(x(b.tick))}
              cy={y(0)}
              r={i === beat ? 4.5 : 3}
            />
          ))}
          {marks.map((d) => (
            <text key={d} class="film-tick" x={round(at(d - 1))} y={H - 3} text-anchor="middle">
              {d}
            </text>
          ))}
        </svg>
        <input
          type="range"
          min={0}
          max={endTick}
          step={6}
          value={Math.round(tick)}
          aria-label={t('ui.film.scrub')}
          aria-valuetext={dayName(Math.min(days - 1, Math.floor(tick / 24)))}
          onInput={(e) => onSeek(Number(e.currentTarget.value))}
        />
        <Tip tip={tip} width={W} height={H} />
      </div>
    </div>
  );
}
