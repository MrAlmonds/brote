import { walkStick } from '../app/store';
import { t } from '../app/i18n';

const RADIUS = 46;

/** Mando en pantalla del recorrido: arrastra el círculo para avanzar, retroceder o desplazarte. */
export function WalkPad() {
  const set = (e: PointerEvent) => {
    const pad = (e.currentTarget as HTMLElement).getBoundingClientRect();
    let x = (e.clientX - (pad.left + pad.width / 2)) / RADIUS;
    let y = (e.clientY - (pad.top + pad.height / 2)) / RADIUS;
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    // Zona muerta: un roce no mueve.
    walkStick.value = len < 0.15 ? { x: 0, y: 0 } : { x, y };
  };
  const release = () => (walkStick.value = { x: 0, y: 0 });
  const { x, y } = walkStick.value;
  return (
    <div
      class="walk-pad"
      role="group"
      aria-label={t('ui.map.walkPad')}
      onPointerDown={(e) => {
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        set(e);
      }}
      onPointerMove={(e) => {
        if (e.buttons || e.pointerType === 'touch') set(e);
      }}
      onPointerUp={release}
      onPointerCancel={release}
    >
      <span
        class="walk-knob"
        style={{ transform: `translate(${x * RADIUS * 0.7}px, ${y * RADIUS * 0.7}px)` }}
      />
    </div>
  );
}
