# NOSO: hospital en Godot

Godot 4.8 dibuja el hospital de la partida. El motor y los paneles son los de la web: `src/game/godot/GodotView.ts`
envía a Godot el estado conocido y recibe los clics.

## Publicar un cambio

1. Instala Godot 4.8 estándar (no hacen falta las plantillas de exportación).
2. Ejecuta desde la raíz del repositorio, con `GODOT` apuntando al ejecutable de consola:
   `node godot/exportar.cjs`
3. Graba los sombreados que usa: `npm run build`, `npm run preview` en otra terminal y `npm run shaders` (dos minutos;
   pide Playwright). El navegador los prepara antes de que Godot los pida (`src/game/godot/shaders.ts`); con una lista
   vieja el juego funciona, pero tarda más en entrar. `tests/shaders.test.ts` avisa si falta este paso.
4. Prueba con `npm run dev` y guarda también `public/godot/`: es lo que se despliega.

Eso solo cambia los datos del juego (`index.pck`). El motor (`index.wasm`, `index.js`) es una compilación propia con lo
justo para NOSO, 13,7 MB en vez de 32 (4 comprimida). Si el juego usa una clase o un módulo que no lleva, hay que
recompilarla con `plantilla/compilar.sh`, que explica cómo.

La web arranca el motor desde la portada y usa el mismo lienzo para todo (`src/game/godot/engine.ts`): resolución,
progreso, fallos y reposo cuando no se ve. Con el mensaje `prepare`, la planta en la que se va a entrar se monta detrás
de la portada. `npm run build` guarda además una copia comprimida y el trabajador de
servicio que permite jugar sin conexión (`tools/pwa.ts`, `tools/sw.js`).

## Probar sin navegador

El banco usa el Godot completo: lo que funcione aquí puede faltar en el motor recortado de la web (por ejemplo,
`Image.create`; sí está `Image.create_empty`). Tras tocar un `.gd`, hay que ver la planta también en el navegador.

`banco/banco.gd` dibuja la planta o la portada con los mismos mensajes que manda la web, guarda capturas y dice cuántas
llamadas de dibujo y triángulos cuesta cada toma. `tools/portada.py` lo usa para las imágenes fijas de la portada.

## Archivos

- `hospital.gd`: cámara, luz, portada, primera persona y comunicación con la web (`hosted`). A pie: mando en
  pantalla y arrastre para mirar en el móvil, WASD y ratón en el ordenador, techo y paredes cerradas solo en ese
  modo, y la linterna de luz ultravioleta. También se anda por el vestíbulo y el laboratorio (con el recorrido de las
  plantas, sin camas) y por la calle (`street_walk_on`): allí no hay rejilla de rutas, sino la huella de lo que
  sobresale del suelo, que `exterior.gd` apunta al construir (`blocks`). Lo que se ponga fuera después no estorba
  solo. `planta.gd`: montaje de la planta y animaciones.
- `comunes.gd`: la cafetería, el vestíbulo y Urgencias (planta baja), microbiología y farmacia (sótano 1) y la
  central de esterilización con el taller de mantenimiento (sótano 2: `central`, `sterile`, `workshop`, con el
  autoclave y las estanterías de material estéril). `planta.gd`
  monta lo que se ve desde arriba y a pie; `above()` añade a pie lo que desde arriba taparía la vista (columnas
  hasta el techo, lámparas, el móvil de la entrada). A pie, las puertas de la calle (`DOORS` en `hospital.gd`) unen
  la acera con el vestíbulo sin ascensor ni botones. Para verlas sin navegador, `banco.gd` admite `look`
  (`[x, z, zoom, pitch]`) en cada toma.
- `paseantes.gd`: pacientes (pijama, gotero o silla de ruedas) y acompañantes que pasean, esperan o se sientan. Es
  ambiente: no sale de la partida. En la UCI solo pasean acompañantes; de noche queda uno de cada cuatro.
- `materia.gdshaderinc` y `materias.gd`: de qué está hecha cada cosa (madera, tela, metal, piel, pelo, piedra,
  césped, asfalto, hojas…). No hay texturas: el dibujo se calcula en el sombreado. El material viaja en el alfa del
  color (1 − número × 0,04); el de los modelos lo decide `assets/fundir.gd` y el de las cajas, su color
  (`materias.gd`), así que un color nuevo sin apuntar allí sale pintado. En móvil (`lite`) el dibujo se atenúa y no
  hay halo ni matas de hierba.
- `maqueta.gdshaderinc`: la luz de la planta vista desde arriba (rincones, sol por las ventanas del sur y lámparas de
  noche). Sale de una sola imagen que `paint_light` (en `planta.gd`) pinta al montar la planta, sin luces añadidas.
- `exterior/`: el edificio y la calle, uno solo para todo el juego. `cut(nivel)` lo coloca alrededor de la planta que
  se visita, a su altura real y sin los pisos de encima; sin nivel, se ve entero. Si cambia el ancho de las plantas
  (43 casillas), hay que ajustar `X0`, `X1`, `ZF` y `ZB`. `exterior.gd` monta la escena, la luz por horas y lo que aparece según la
  partida; `vida.gd` mueve gente, coches y ambulancias. Lo que puede aparecer lo decide
  `src/game/logic/exterior.ts`, solo con lo conocido.
- `fuentes/Brote.blend` y `fuentes/taller.py`: modelos originales, que se exportan a `assets/Clinica.glb`
  (Blender 4.3 o posterior, o `python taller.py` con el paquete `bpy`; con el 5.3.1 salen idénticos).
  Los retratos de la interfaz salen de ese mismo fichero (`tools/retratos.cjs`).
- `sim/` y `web/`: modo autónomo anterior, con el motor dentro de Godot. La web publicada no lo usa.

Todo el contenido es original. Godot Engine se usa bajo licencia MIT (`public/godot/LICENSE-GODOT.txt`).

## Gestos

`gesture_of` y `gesture_arm` (en `planta.gd`) deciden qué hace quien espera de pie: hablar con quien tiene al lado,
repasar la tablilla, mirar la hora, estirarse o bostezar. El cansancio (`tired`) y la moral (`morale`) llegan con cada
mensaje `frame` y son los mismos que enseña la interfaz. `patients` despierta y duerme a los pacientes solo con lo que
se ve en la planta: la hora, el ventilador y si empeoran. Con movimiento reducido nadie se mueve.

## Dispositivos

Lo que lleva cada paciente se ve en su cama, siempre desde los dispositivos conocidos (`devices`): con `mv`, el
respirador, las tubuladuras (`breathing_circuit` en `planta.gd`) y el tubo con su fijación (`Tubo`); con `urinary`, la
bolsa colgada del bastidor (`Sonda`); con `cvc`, el apósito y las luces del catéter (`Via`) y sus líneas hasta la bomba.

## Caras y paredes de cerca

Los ojos (`Ojos0`–`Ojos5`), los párpados cerrados (`Parpados`) y la boca que habla (`Boca`) son modelos aparte de la
cabeza. El rubor lo pinta `assets/fundir.gd` al importar. Si cambias `Clinica.glb`, regenera también los retratos.
En `recorrido.gd`, `portal` enmarca las puertas del pasillo, `dress_beds` pone cabeceros, número de cama y teles, y
`dress_rooms`, el resto; el mural de colinas lo dibuja `muro.gdshader`. Los cuadros y carteles nuevos se añaden en
`src/game/godot/signage.ts`.

La vista de planta monta esas mismas paredes con `cut` (en `planta.gd`, `mock`): muros recortados, sin techo, y cada
cosa bajada con `hung` hasta que cabe. Las dos fachadas van a su altura entera. En la de delante, las camas
arrimadas a ella (`bedside`) tienen un ventanal despejado, para que la pared no esconda al paciente; la planta baja toma
solo esa fachada (`facade`). Lo que se añada en `recorrido.gd` sale así en las dos vistas; si cuelga de una
pared, que pase por `hung`.
