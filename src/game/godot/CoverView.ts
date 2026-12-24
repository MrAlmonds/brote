// La portada: el hospital por fuera, con su gente y a la hora de tu reloj, dibujado por el mismo Godot que la
// partida. Es decorado y no lee el estado del juego. De paso, al pulsar «Jugar» el motor ya está en marcha.

import { effect } from '@preact/signals';
import { prefersReducedMotion } from '../keyboard';
import { attach, detach, sampleFrame, sceneShown, skipFrames, type Host } from './engine';
import { floorPlan } from './floorPlan';
import { isLite, signWords } from './common';

/** Hora local, con fracción. */
export function localHour(now = new Date()): number {
  return now.getHours() + now.getMinutes() / 60;
}

export class CoverView {
  private readonly host: Host;
  private readonly dispose: () => void;
  private raf = 0;
  private last = 0;
  /** Lo último que se le ha dicho a Godot: tamaño del hueco (con lo demás) y sitio. */
  private size = '';
  private place = '';
  private asleep = false;

  /**
   * @param free hueco de la portada que no tapan el título ni la tarjeta: ahí se encuadra el edificio.
   * @param entry escenario en el que seguramente se entre: el de la partida guardada o el elegido.
   */
  constructor(
    private readonly parent: HTMLElement,
    private readonly free: () => DOMRect | null,
    private floor: string,
    entry: string,
  ) {
    this.host = attach(this, parent, {}, false);
    // La planta donde se va a entrar se monta ya, detrás de la imagen fija: al pulsar «Jugar» está hecha.
    if (!this.host.ready) this.host.queue.push(floorPlan(entry));
    this.dispose = effect(() => {
      // Cambiar de idioma cambia los rótulos de la calle.
      signWords();
      this.size = '';
    });
    this.raf = requestAnimationFrame(this.tick);
  }

  /** Planta que se destaca en la fachada: la de la misión elegida. */
  setFloor(id: string): void {
    this.floor = id;
    this.size = '';
  }

  destroy(): void {
    cancelAnimationFrame(this.raf);
    this.dispose();
    detach(this);
  }

  private readonly tick = (now: number): void => {
    this.raf = requestAnimationFrame(this.tick);
    const elapsed = now - (this.last || now);
    this.last = now;
    if (!this.host.ready) return;
    const all = this.parent.getBoundingClientRect();
    const box = this.free() ?? all;
    // En el móvil, al bajar por la portada el edificio se va por arriba: mientras no se ve, no se dibuja.
    const away = box.bottom < 24;
    if (away !== this.asleep) {
      this.asleep = away;
      this.host.queue.push({ type: 'sleep', on: away });
      skipFrames(1);
    }
    if (away) return;
    const x = (box.left + box.width / 2 - all.left) / all.width - 0.5;
    const y = (box.top + box.height / 2 - all.top) / all.height - 0.5;
    const w = box.width / all.width;
    const h = box.height / all.height;
    const size = `${w.toFixed(3)} ${h.toFixed(3)}`;
    const place = `${x.toFixed(4)} ${y.toFixed(4)}`;
    if (size !== this.size) {
      if (!this.size) skipFrames(4);
      this.host.queue.push({
        type: 'cover',
        box: [x, y, w, h],
        floor: this.floor,
        hour: localHour(),
        still: prefersReducedMotion(),
        words: signWords(),
        lite: isLite(),
      });
    } else if (place !== this.place) this.host.queue.push({ type: 'inset', x, y });
    else if (sceneShown.value) sampleFrame(elapsed);
    this.size = size;
    this.place = place;
  };
}
