import { useRef, useState } from 'preact/hooks';
import { stickToWalk } from '../game/logic/walkStick';
import { walkStick } from '../app/store';
import { t } from '../app/i18n';

const RADIUS = 46;

/** Mando en pantalla del recorrido: arrastra el círculo para avanzar, retroceder o desplazarte. */
export function WalkPad() {
  // El círculo sigue al dedo; la velocidad la decide la curva.
  const [knob, setKnob] = useState({ x: 0, y: 0 });
  const set = (e: PointerEvent) => {
    const pad = (e.currentTarget as HTMLElement).getBoundingClientRect();
    let x = (e.clientX - (pad.left + pad.width / 2)) / RADIUS;
    let y = (e.clientY - (pad.top + pad.height / 2)) / RADIUS;
    const len = Math.hypot(x, y);
    if (len > 1) {
      x /= len;
      y /= len;
    }
    setKnob({ x, y });
    walkStick.value = stickToWalk(x, y);
  };
  // Solo cuenta el dedo que cogió el mando.
  const finger = useRef<number | null>(null);
  const release = (e: PointerEvent) => {
    if (e.pointerId !== finger.current) return;
    finger.current = null;
    setKnob({ x: 0, y: 0 });
    walkStick.value = { x: 0, y: 0 };
  };
  return (
    <div
      class="walk-pad"
      role="group"
      aria-label={t('ui.map.walkPad')}
      onPointerDown={(e) => {
        if (finger.current !== null) return;
        finger.current = e.pointerId;
        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
        set(e);
      }}
      onPointerMove={(e) => {
        if (e.pointerId === finger.current) set(e);
      }}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
    >
      <span
        class="walk-knob"
        style={{ transform: `translate(${knob.x * RADIUS * 0.7}px, ${knob.y * RADIUS * 0.7}px)` }}
      />
    </div>
  );
}
