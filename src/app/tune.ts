// Qué canción de minijuego toca ahora. Aparte de `chiptune.ts`, que se descarga con los juegos: aquí solo está lo que
// tiene que saber la música del hospital para callarse mientras tanto.

import { signal } from '@preact/signals';
import type { TuneId } from '../game/logic/tunes';

export const tune = signal<TuneId | null>(null);
