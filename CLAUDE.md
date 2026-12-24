# NOSO — convenciones del proyecto

Juego de prevención y control de infecciones (PCI) hospitalarias. La especificación completa está en `SPEC.md`; el plan de la Fase 1 se organiza en hitos H0–H11 (motor → tests → balance → vista → interfaz → contenido).

## Comandos

```
npm run dev          # servidor de desarrollo (Vite)
npm test             # tests (Vitest, entorno node)
npm run lint         # ESLint (incluye las reglas de arquitectura y de i18n)
npm run typecheck    # tsc --noEmit
npm run build        # typecheck + build estático en dist/
npm run format       # Prettier
npm run parameters   # regenera PARAMETERS.md (un test falla si está desfasado)
npm run calibrate    # compara el motor sin intervenir con las cifras publicadas → reports/calibration.md
npm run sensitivity  # cuánto mueve el resultado cada parámetro → reports/sensitivity.md
npm run balance      # Monte Carlo headless → reports/balance-*.md
npm run shaders      # graba los sombreados de Godot tras publicar otro index.pck (antes: build y preview; pide Playwright)
npm run partida      # juega los cinco escenarios enteros con botones (antes: build y preview; pide Playwright)
```

Node ≥ 22.12 (`.nvmrc`). Despliegue: GitHub Actions → GitHub Pages (`.github/workflows/deploy.yml`). `base` relativo (`./`), así que `dist/` funciona en cualquier hosting estático.

## Arquitectura

- `src/engine/`: simulación **TypeScript puro**. **Prohibido** importar Three.js, Preact, `src/game`, `src/ui` o `src/app`, y usar `window`, `document`, `navigator`, `localStorage`, `Math.random` o `Date.now`. Lo vigilan ESLint (`no-restricted-*`) y `tests/engine-purity.test.ts`. Tiene que poder ejecutarse headless en Node.
  - Hospital multiplanta (`hospital.ts`): cada planta con camas es una `Sim`; la de la misión (`focus`) tiene los medidores y los diálogos, y las demás siguen vivas de fondo. Presupuesto, horas de PCI y medidores son del hospital. Lo que conecta las plantas (traslados, reingresos, material compartido, gripe del personal) se resuelve después de avanzar todas, en orden fijo. `hospitalView()` solo da lo conocido; los cruces reales de un microorganismo entre plantas (`hstate.crossings`) solo salen en el informe final.
  - El edificio y la puerta también infectan, y son del motor: `sterilization.ts` (la central del sótano 2: ciclos,
    control biológico, lotes y material retirado), `building.ts` (esporas de la obra y Legionella de la red de agua
    caliente, con el ambiente protegido y los filtros) y `frontdoor.ts` (la cola de urgencias, el pasillo y la mesa
    del TC de radiología). Cada uno está solo en los escenarios que lo declaran (`sterilization`, `air`/`water`,
    `emergency`/`radiology`), y ninguno enseña su estado real: la vista recibe lo que se ha hecho y lo que se ha medido.
- `src/scenarios/<id>/`: datos de cada escenario (mapa, parámetros, eventos, objetivos). Las mismas reglas de pureza que el motor.
- **Vista de la partida y portada: Godot** (`src/game/godot/GodotView.ts` le pasa el snapshot conocido, `CoverView.ts` dibuja la portada y `engine.ts` arranca el motor, uno solo para toda la web; el build exportado está en `public/godot/` y se genera desde el proyecto Godot, que está en `godot/` (ver `godot/LEEME.md`)). La vista Three.js de `view3d/` ya no se usa en la web: solo sirve para generar los retratos (`tools/retratos.cjs`).
- `src/game/`: vista del hospital. `view3d/` es el diorama 3D en Three.js (cámara libre en perspectiva con planos de cine, luz según la hora, modelos generados por código); `logic/` es la parte pura (plano, rutas A*, agentes animados, estado visible de la cama, cámara en órbita, luz del día, traslados en camilla, cuaderno del investigador, plantas del edificio y bundles visibles en la cama). Solo **leen** el snapshot del motor y envían acciones.
  - Chapas de las camas (`logic/bedState.ts`): en grande solo los positivos y lo que pide una decisión; el resto, pequeño.
  - Cierre de semana (`logic/weekLog.ts`, `ui/WeekReport.tsx`): los lunes, positivos, gasto y qué prácticas han
    cambiado. Solo con lo observado: lo que nadie ha medido sale como «sin medir». Los anteriores quedan en Vigilancia (`WeekHistory`).
- **Juegos del ordenador**: los que hay en los ordenadores del control (se toca la pantalla, desde arriba o a pie; también
  están en el menú de pausa). `ui/Computer.tsx` es el escritorio donde se elige (se descarga aparte); la apertura, las
  marcas y los sonidos están en `app/arcade.ts`. Mientras se juega, el reloj del hospital está parado y no se guarda nada
  en la partida. Sus números son diseño de juego, no epidemiología, pero qué funciona contra qué tiene que ser verdad.
  - «Zona de inhibición»: `game/logic/arcade.ts` (reglas), `game/arcadeView.ts` (dibujo) y `ui/Arcade.tsx`.
  - Música: cada juego tiene su canción, escrita nota a nota en `game/logic/tunes.ts` y tocada con osciladores por
    `app/chiptune.ts` (`useTune` en cada pantalla). `app/tune.ts` avisa al tema del hospital (`app/music.ts`) para que calle.
  - «Lisis» es un rompeladrillos: el fago rebota en la pala y solo entra en la especie elegida.
  - «Tinción de Gram» (`logic/gram.ts`, `gramView.ts`) y «Lisis» (`logic/lysis.ts`, `lysisView.ts`) comparten pantalla,
    `ui/Cabinet.tsx`. Para otro juego: una clase que cumpla `game/cabinet.ts`, su entrada en `SETUP`, en `PC_GAMES` y en
    `GameCover.tsx`, y sus textos en `ui.arcade.<id>`.
- **Minijuegos del hospital** (trazabilidad en esterilización, limpieza exprés, residuos y muestras): reglas puras en
  `game/logic/minigames.ts`, dibujo en `game/minigamesView.ts`, pantalla en `ui/Minigame.tsx` (se descarga aparte) y
  apertura, marcas y premio en `app/minigames.ts`. Se encuentran tocando el autoclave, un carro de limpieza o los
  contenedores; nunca saltan solos. El reloj se para mientras se juega. El premio es **una acción del motor**
  (`minigameReward`), como mucho una por semana de juego y ninguna en modo docente, para que la partida siga siendo
  reproducible con la misma semilla.
- `src/ui/`: paneles Preact + `@preact/signals`. Solo **leen** y **envían acciones**.
- `src/app/`: unión entre capas (reloj de juego, store, i18n reactivo, `storage.ts`, logros, modo docente,
  pantalla completa). El diccionario del idioma se carga aparte (`app/i18n.ts`): el resto de la web importa de
  `src/i18n/t` (puro), nunca de `src/i18n` (que trae los tres).
- `src/i18n/`: `ca.json`, `es.json`, `en.json` y `t.ts` (puro).
- `tools/`: scripts (`balance.ts`, Monte Carlo headless; `pwa.ts` y `sw.js`, instalación y juego sin conexión; `retratos.cjs` y `portada.py`, imágenes generadas desde los modelos).
- `tests/`: Vitest.
- Logros: las reglas son puras y viven en `src/engine/achievements.ts` (se calculan sobre el `Debrief`); lo que se
  guarda en el navegador y los textos están en `src/app/achievements.ts` y `src/ui/Achievements.tsx`.

### Determinismo

- Toda la aleatoriedad pasa por el RNG con semilla (`sfc32`), con **flujos independientes por subsistema** (`rng.fork('admissions')`, etc.). Así el contrafactual comparte números aleatorios comunes con la partida.
- Misma semilla + mismo log `{tick, action}` = mismo resultado. No se usa el reloj real dentro del motor.
- 1 tick = 1 hora de juego. Las acciones enviadas se aplican en el siguiente tick.

### Verdad frente a vigilancia

El motor guarda el estado real (`truth`) y lo conocido (`known`). La UI y la vista **solo** reciben lo conocido. Nunca se muestra el estado real de un paciente no detectado, salvo en el debrief. Lo que se dibuja de los bundles sale de los dispositivos conocidos y de lo que ha decidido el jugador, nunca del riesgo real.

## Regla de i18n

- **Ningún texto visible** se escribe en el código: todo pasa por `t('clave.jerarquica', params)`. ESLint (`i18next/no-literal-string`) lo comprueba en `src/ui` y `src/game`.
- Cada clave nueva se añade **a la vez** en `ca.json`, `es.json` y `en.json`. `tests/i18n.test.ts` falla si falta una clave, si hay un texto vacío o si los `{param}` no coinciden.
- Plurales: objeto `{ "one": ..., "other": ... }` con `params.count`.
- Terminología: ES «infección relacionada con la asistencia sanitaria», «precauciones de contacto», «pacientes-día»; CA «infecció relacionada amb l'atenció sanitària», «precaucions de contacte», «pacients-dia»; EN «healthcare-associated infection», «contact precautions», «patient-days».
- Los nombres de los idiomas se escriben en su propia lengua (Català, Español, English).

## Regla de referencias y parámetros

- **Nunca inventar cifras ni referencias** presentándolas como reales.
- Cada parámetro epidemiológico lleva un comentario con su fuente verificable o `// REF_TODO: valor orientativo, verificar`.
- Al final de la Fase 1 se genera `PARAMETERS.md` con todos los parámetros, su valor y su fuente o REF_TODO.
- Las referencias comprobadas (PMID, cita y qué aporta el resumen) están en `REFERENCES.md`, por bloques del modelo.
  Un parámetro tomado de una fuente lleva `// CALIBRADO:` con su PMID y la conversión; `tests/evidence.test.ts`
  comprueba que todos los PMID citados en el código están en `REFERENCES.md`.
- Todo es sintético: ni datos reales de pacientes ni hospitales identificables.

## Arte y contenido

- Sprites, personajes y nombres 100% originales. Nada de assets con copyright de terceros (ni siquiera CC0: se imita el estilo, no se copian modelos).
- Vista 3D: estilo diorama low-poly. Los símbolos de estado van en la capa 1 (nunca se desenfocan) y con movimiento reducido no hay vuelos de cámara ni día y noche. El ambiente y la vista de investigación dependen solo de lo conocido. Todo se genera por código: primitivas biseladas (`view3d/kit.ts`), anatomía de perfiles (`anatomy.ts`), texturas procedurales (`finishes.ts`) y equipamiento por zonas (`wardFitout.ts`, `amenities.ts`). Los colores de la planta salen de `view3d/palette.ts` (tokens `--ward-*`). Personajes de muñeco macizo: media altura es cabeza, pelo en mechones esculpidos, ojos ovalados oscuros y ropa en campana (`godot/fuentes/taller.py`). Los retratos de la UI son bustos 3D con las mismas cabezas (`view3d/portraits.ts`).
- Interfaz: mismo lenguaje que el diorama (petróleo y marfil, cantos inferiores, degradados mates). Todo color, radio, espacio y sombra sale de los tokens de `src/styles.css`; los iconos son propios (`src/ui/Icon.tsx`) y los símbolos de estado se comparten con la planta (`game/logic/statusGlyphs.ts`).
- Identidad: señalética de hospital y placa de cultivo. Letra de rótulo propia (`--font-sign`, `src/assets/fuente/noso.woff2`), dibujada
  por código en `tools/fuente.py` (`pip install fonttools brotli shapely`; avisa si falta algún signo de los textos): solo títulos, cifras y
  botones. Es un rótulo técnico de cortes rectos: nada que recuerde a Comic Sans ni a letra a mano; el texto corrido va con la del sistema. Cada planta tiene número y color (`WardPlate`, `data-ward`, tokens `--sign-*`), iguales en
  el inicio, el ascensor, el encargo y el informe. Las líneas guía (`--guide`) coronan la tarjeta de inicio, el encargo, el final y el informe.
  La espera es la placa de cultivo (`Dish`). En el hospital 3D, lo mismo: puertas, barandilla y rótulos en el color de la planta, el número
  pintado en el suelo, las líneas guía hasta los ascensores y un directorio junto a ellos (`signage.ts`, `SIGNS` y `GUIDE` en `planta.gd`).
  Los colores para lienzos están en `game/logic/wardSigns.ts`; `tests/identity.test.ts` comprueba que son los mismos en los tres sitios.
  La imagen para compartir (`ui/shareCard.ts`) lleva una colonia por adquisición. «Ahora», en Acciones, usa la misma lectura que Vigilancia.
- Tono: motor riguroso, personajes con humor; la mortalidad se trata con sobriedad.

## Estilo

- TypeScript `strict` y `noUncheckedIndexedAccess`. Prettier (comillas simples, 110 columnas).
- Comentarios y nombres de dominio pueden ir en castellano; los identificadores de código, en inglés.
- `localStorage` solo a través de `src/app/storage.ts` (siempre con try/catch).
- Un commit por hito, con un mensaje claro. Al cerrar un hito: tests + lint + build en verde y explicar cómo probarlo.
