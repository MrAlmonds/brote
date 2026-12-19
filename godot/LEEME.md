# Higiea: hospital en Godot

Godot 4.8 dibuja el hospital de la partida. El motor y los paneles son los de la web: `src/game/godot/GodotView.ts`
envía a Godot el estado conocido y recibe los clics.

## Publicar un cambio

1. Instala Godot 4.8 estándar y sus plantillas de exportación web.
2. Ejecuta desde la raíz del repositorio, con `GODOT` apuntando al ejecutable de consola:
   `node godot/exportar.cjs`
3. Prueba con `npm run dev` y guarda también `public/godot/`: es lo que se despliega.

## Archivos

- `hospital.gd`: cámara, luz y comunicación con la web (`hosted`). `planta.gd`: montaje de la planta y animaciones.
- `exterior/`: el edificio y la calle, uno solo para todo el juego. `cut(nivel)` lo coloca alrededor de la planta que
  se visita, a su altura real y sin los pisos de encima; sin nivel, se ve entero. Si cambia el ancho de las plantas
  (43 casillas), hay que ajustar `X0`, `X1`, `ZF` y `ZB`. `exterior.gd` monta la escena, la luz por horas y lo que aparece según la
  partida; `vida.gd` mueve gente, coches y ambulancias. Lo que puede aparecer lo decide
  `src/game/logic/exterior.ts`, solo con lo conocido.
- `fuentes/Brote.blend` y `fuentes/taller.py`: modelos originales, que se exportan a `assets/Clinica.glb`.
  La portada y los retratos usan ese mismo fichero.
- `sim/` y `web/`: modo autónomo anterior, con el motor dentro de Godot. La web publicada no lo usa.

Todo el contenido es original. Godot Engine se usa bajo licencia MIT (`public/godot/LICENSE-GODOT.txt`).
