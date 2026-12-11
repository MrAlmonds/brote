import Phaser from 'phaser';

const TILE = 16;
const SCALE = 3;

/**
 * Escena provisional del H0: pinta una rejilla de baldosas para comprobar que
 * Phaser, el escalado sin suavizado y el redimensionado funcionan.
 * En el H7 se sustituye por la escena del hospital con sprites generados por código.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('boot');
  }

  create(): void {
    this.draw();
    this.scale.on('resize', () => this.draw());
  }

  private draw(): void {
    this.children.removeAll(true);
    const g = this.add.graphics();
    const size = TILE * SCALE;
    const cols = Math.ceil(this.scale.width / size);
    const rows = Math.ceil(this.scale.height / size);
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        g.fillStyle((x + y) % 2 === 0 ? 0x2b3245 : 0x262c3d, 1);
        g.fillRect(x * size, y * size, size, size);
      }
    }
  }
}
