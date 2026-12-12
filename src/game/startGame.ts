import Phaser from 'phaser';
import { HospitalScene } from './scenes/HospitalScene';

/** Arranca Phaser dentro del contenedor dado. La UI (Preact) va en una capa HTML encima. */
export function startGame(parent: HTMLElement): Phaser.Game {
  return new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    pixelArt: true,
    roundPixels: true,
    backgroundColor: '#1b1f2a',
    scale: { mode: Phaser.Scale.RESIZE, width: parent.clientWidth, height: parent.clientHeight },
    // El teclado se escucha en la ventana, pero sin bloquear las teclas de los paneles (inputs, selects).
    input: { keyboard: { target: window } },
    scene: [HospitalScene],
  });
}
