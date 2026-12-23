import type { SimView } from '../engine';
import { t } from '../app/i18n';
import {
  commonFloor,
  detective,
  missionPathogen,
  outside,
  selectedBed,
  viewedMap,
  viewedScenario,
  walkMode,
} from '../app/store';
import { bedPlan, nearestBed } from '../game/logic/bedPlan';
import { STATUS_GLYPHS } from '../game/logic/statusGlyphs';

/**
 * La planta entera en pequeño: dónde hay positivos aunque la cámara esté en otro sitio. Al tocar, va a la cama más
 * cercana. Con teclado o lector de pantalla, lo mismo está en la tabla de camas de la pestaña Planta.
 */
export function BedMap({ view: v }: { view: SimView }) {
  if (commonFloor.value !== null || outside.value || walkMode.value || detective.value) return null;
  const plan = bedPlan(viewedMap(), v, viewedScenario().pathogens[0]?.id ?? missionPathogen());
  const chosen = selectedBed.value;
  const go = (e: MouseEvent) => {
    const box = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
    const bed = nearestBed(
      plan,
      ((e.clientX - box.left) / box.width) * plan.width,
      ((e.clientY - box.top) / box.height) * plan.height,
    );
    if (bed) selectedBed.value = bed;
  };
  return (
    <div class="bed-map">
      <p aria-hidden="true">{t('ui.map.planTitle')}</p>
      <svg
        viewBox={`0 0 ${plan.width} ${plan.height}`}
        role="img"
        aria-label={t('ui.map.plan', plan.counts)}
        onClick={go}
      >
        {plan.rooms.map((r) => (
          <rect
            key={r.id}
            class="bm-room"
            x={r.x - 0.35}
            y={r.y - 0.35}
            width={r.w + 0.7}
            height={r.h + 0.7}
            rx="0.35"
          />
        ))}
        {plan.beds.map((b) => {
          const positive = b.state === 'colonized' || b.state === 'infected';
          const glyph = STATUS_GLYPHS[b.state];
          return (
            <g key={b.id} transform={`translate(${b.x} ${b.y})`}>
              {b.id === chosen && <circle class="bm-chosen" r="1.75" />}
              {positive ? (
                <g key={b.state} class="bm-positive">
                  <circle r="1.35" fill={glyph.color} />
                  <path
                    d={glyph.d}
                    transform="scale(0.095) translate(-12 -12)"
                    stroke-width={glyph.width + 0.8}
                    stroke-linecap="round"
                  />
                </g>
              ) : b.state === 'negative' ? (
                <circle class="bm-negative" r="0.72" />
              ) : b.state === 'unknown' ? (
                <circle class="bm-unknown" r="0.6" />
              ) : (
                <circle class="bm-empty" r="0.26" />
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}
