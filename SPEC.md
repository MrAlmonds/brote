# NOSO — Especificación para Claude Code

> Pega este documento en la raíz de un repositorio vacío como `SPEC.md` y pídele a Claude Code:
> **"Lee SPEC.md entero. Entra en plan mode, propón la arquitectura y el plan de la Fase 1, hazme las preguntas que necesites y no escribas código hasta que apruebe el plan."**

---

## 0. Contexto y rol

Eres el desarrollador principal de **NOSO** (título provisional), un juego de gestión sobre **prevención y control de infecciones (PCI) hospitalarias**. El jugador dirige el equipo de PCI de un hospital y debe detectar y controlar infecciones relacionadas con la asistencia sanitaria **a partir de datos de vigilancia imperfectos**.

El autor del proyecto es estadístico y epidemiólogo de un programa de vigilancia de infecciones nosocomiales. Prioriza el **rigor epidemiológico** del motor, pero el juego tiene que ser **divertido** antes que didáctico: no queremos un e-learning disfrazado.

**Público objetivo:** primero, alumnos de máster en PCI y profesionales sanitarios (uso en clase y formación continuada). Más adelante, el público general en las tiendas de apps.

**Concepto diferencial:** el jugador no ve la realidad, solo ve su vigilancia. Hay retraso del laboratorio, colonizados asintomáticos invisibles, ruido de Poisson y falsas alarmas. Es una "niebla de guerra estadística". Tres casos en UCI pueden ser un brote o mala suerte: si actúas pronto, gastas camas y paciencia de Dirección; si actúas tarde, el brote explota.

---

## 1. Decisiones de diseño ya tomadas

| Aspecto | Decisión |
|---|---|
| Vista | Pixel art **cenital** (estilo RPG clásico de 16 bits). **Sprites, personajes y nombres 100% originales**: no se puede usar ningún asset ni personaje de Pokémon ni de otra franquicia. |
| Interacción | **Vista de simulación**: el personal, los pacientes y las visitas se mueven solos. El jugador actúa con clics o toques sobre camas y salas, y con paneles. No hay avatar controlable en esta versión. |
| Tiempo | **Tiempo real pausable**, con velocidades ×1, ×2 y ×4 (pausa con barra espaciadora o botón). |
| Tono | **Equilibrado**: motor riguroso y personajes con humor (Dirección obsesionada con las camas, cirujano escéptico, supervisora quemada, periodista local). |
| Idiomas | **Selector de idioma: catalán, castellano e inglés**. Todos los textos van en ficheros de traducción y ninguno se escribe directamente en el código. |
| Plataforma | Web **responsive**, en ordenador y móvil (táctil). |
| Victoria / derrota | **Puntuación final** + **1 a 3 estrellas por objetivos** de cada escenario + **game over** (cese del jugador) si la confianza de Dirección o la reputación pública llegan a cero. |
| Vigilancia | Curvas de incidencia, **SIR y funnel plot**, **alertas automáticas** (que a veces son falsas) y **mapa de calor** de colonización por cama, visible solo donde se ha cribado. |
| Escenarios | Cuatro, que se construyen por fases (ver §8). |

---

## 2. Stack técnico (propuesta; justifícala o mejórala en plan mode)

- **TypeScript + Vite**.
- **Three.js** para la vista del hospital: diorama 3D low-poly con modelos generados por código, cámara libre en perspectiva y planos de cine. (La propuesta inicial era Phaser 3 con pixel art; se sustituyó en la Fase 1.)
- **Interfaz de paneles en HTML/CSS** sobre el canvas, con Preact o con DOM a mano. Así es accesible, fácil de traducir y responsive.
- **Gráficos** del panel con uPlot o canvas propio: ligeros y sin dependencias pesadas.
- **Vitest** para los tests del motor.
- **RNG con semilla** (p. ej. mulberry32 o sfc32): toda la aleatoriedad pasa por él.
- Sin backend. Las partidas y ajustes se guardan en `localStorage`, siempre dentro de try/catch. La partida se guarda como semilla + registro de acciones (y una huella del estado para detectar versiones incompatibles) y se continúa desde el menú.
- Debe poder desplegarse como sitio estático (GitHub Pages o Netlify).

### Principio de arquitectura clave
**El motor de simulación (`/src/engine`) es TypeScript puro, sin dependencias de Phaser ni del DOM.**
- Tiene que poder ejecutarse sin interfaz (headless) en Node para tests y para equilibrar el juego con Monte Carlo.
- Renderizado e interfaz solo **leen** el estado y **envían acciones** al motor.
- Es determinista: misma semilla + mismas acciones en el mismo tick = mismo resultado. Esto permite repetir una partida, que toda una clase juegue el mismo escenario y calcular el contrafactual del debrief.

Estructura orientativa:
```
/src
  /engine        # simulación pura: agentes, transmisión, laboratorio, vigilancia, eventos, puntuación
  /scenarios     # definición de cada escenario (JSON/TS): mapa, parámetros, objetivos, eventos guionizados
  /game          # escenas Phaser, sprites, animación, input sobre el mapa
  /ui            # paneles, dashboard, diálogos, menús, debrief
  /i18n          # ca.json, es.json, en.json + helper t()
  /assets        # tilesets y sprites
/tools
  balance.ts     # Monte Carlo headless: N semillas × estrategias -> distribución de resultados
/tests
```

---

## 3. Motor de simulación

### 3.1 Tiempo
- Tick base = 1 hora de juego. A ×1, un día de juego dura unos 48 s reales (12 s a ×2 y 6 s a ×4) (ajustable).
- La lógica epidemiológica avanza por ticks. La animación de los sprites es solo visual e interpola entre ticks.

### 3.2 Agentes
**Pacientes**
- Estado por patógeno: `susceptible | colonizado | infectado` (y `descolonizado` cuando proceda).
- Atributos: días de estancia, dispositivos (catéter venoso central, sonda urinaria, ventilación mecánica), cirugía (tipo, fecha), exposición antibiótica (días, amplio espectro sí/no), gravedad o comorbilidad (índice simple), cama asignada, precauciones activas.
- Ingresos según un proceso de Poisson por servicio, con **prevalencia de importación** del patógeno al ingreso (parámetro del escenario). Traslados interhospitalarios con mayor riesgo.
- Altas según una distribución de estancia (lognormal por servicio). Hay mortalidad atribuible para la puntuación, tratada con sobriedad.

**Personal** (enfermería, medicina, auxiliares, limpieza, celadores)
- Rondas por las camas siguiendo rutas por el mapa.
- Estado de las manos: limpias o contaminadas (por patógeno).
- **Cumplimiento de higiene de manos** por momento OMS (antes y después del contacto), que baja con la **fatiga** y la **carga asistencial** y sube con campañas, auditorías y feedback (con efecto que decae en el tiempo).
- Cumplimiento de las precauciones de contacto: guantes y bata.

**Entorno**
- Contaminación de superficies por cama o habitación (más persistente para C. difficile), con limpieza diaria, limpieza terminal tras el alta y desinfección UV.

### 3.3 Transmisión (modelo base; parametrizable por patógeno)
- Contacto paciente → manos: probabilidad p_adq si el paciente está colonizado o infectado (reducida si se usan guantes y bata).
- Manos → paciente: probabilidad p_trans si las manos están contaminadas y no hubo higiene previa.
- Paciente ↔ entorno: depósito y adquisición desde las superficies.
- Paso de colonizado a infectado: riesgo instantáneo modulado por dispositivos, antibióticos, cirugía y gravedad.
- **Presión de colonización** emergente: no se impone, sale del modelo.
- Todos los parámetros van en un fichero por patógeno **con un comentario que cite la fuente bibliográfica**. ⚠️ **No inventes referencias.** Si no tienes una fuente verificable, deja `// REF_TODO: valor orientativo, verificar` y el autor la completará.

### 3.4 Laboratorio y detección (la "niebla de guerra")
- **Cultivo clínico**: se pide cuando un paciente desarrolla infección clínica (con probabilidad <1). El resultado llega en 48–72 h (distribución), con sensibilidad <1.
- **Cribado** (frotis rectal o nasal según patógeno): solo si el jugador lo activa (al ingreso, semanal, o puntual en una planta). Tiene coste, retraso y sensibilidad <1.
- **Tipado molecular** (acción de investigación): tarda días y revela si los casos son del mismo clon. Apoya la transmisión cruzada, pero no la demuestra.
- **Negativo conocido**: solo un frotis de cribado negativo marca al paciente como negativo, y deja de valer a los 7 días. Un cultivo clínico negativo no descarta la colonización. Los cribados tardan 24–48 h.
- **Cultivo o PCR** (palanca del cribado): el cultivo es más barato, pero el laboratorio solo siembra un cupo diario de frotis por planta (los demás esperan al día siguiente) y no lee los cultivos de vigilancia en fin de semana (salen el lunes). La PCR da el resultado en horas, todos los días y sin cupo, con más sensibilidad y a un precio mayor. Los cultivos clínicos se procesan todos los días. La interfaz muestra cuántos frotis retiene el laboratorio y por qué.
- **Avería del laboratorio** (evento a mitad de partida): durante una semana todo lo que se envía (muestras y tipados) tarda más. Se puede pagar un laboratorio externo, pedir que prioricen los cultivos clínicos, o esperar a la reparación. Ataca a la información justo cuando más hace falta.
- El jugador **solo** ve en el panel los casos **detectados**. El estado real se guarda para el debrief.

### 3.5 Vigilancia (lo que ve el jugador)
El panel de vigilancia reproduce el trabajo de un equipo de PCI de un hospital, de lo urgente a lo analítico. Todo sale de los resultados entregados por el laboratorio; nunca del estado real.
- **Situación** (semáforo): «sin señal», «vigila» o «señal de brote», con los motivos escritos en claro y las acciones que se pueden hacer ahora con su coste. Criterios: alerta automática reciente, dos o más casos adquiridos en 14 días (posible agregado), un clon con dos o más pacientes según el tipado, tres semanas seguidas por encima de la tasa de referencia, poca cobertura de cribado y retraso del laboratorio. La luz verde nunca dice «todo bien»: con poca cobertura, la ausencia de casos es ignorancia.
- **Calidad de la vigilancia**: cobertura de cribado, retraso medio del laboratorio, muestras pendientes y retenidas, horas de PCI que quedan. Se muestran por separado, sin resumirlos en una cifra.
- **Listado de casos** (*line list*): una fila por caso conocido, con resultado, cama, origen (adquirido en la unidad si la muestra se tomó pasadas 48 h del ingreso, o importado), tipo (portador o infección) y clon (solo si se ha tipado). Filtrable; un clic abre al paciente.
- **Curva epidémica diaria** (42 días): casos por día de toma de la muestra, adquiridos frente a importados, media móvil de 7 días y alertas. Los últimos días se rayan como incompletos según el retraso del laboratorio, porque una caída reciente puede ser solo retraso de notificación.
- **Gráfico de control** de la tasa semanal de adquisiciones (u-chart): línea central = tasa de referencia y límites de Poisson al 95 % y al 99,8 % que cambian cada semana con los pacientes-día; la semana en curso se marca hueca y tres semanas completas por encima de la referencia se avisan como tendencia.
- **Mapa de casos** de la planta: cada cama coloreada por lo que se sabe (adquirido, importado, negativo, sin cribar) y el número de casos en esa cama en 28 días. Las camas sin cribar se ven con borde discontinuo, nunca con el estado real.
- **Alertas automáticas** (pestaña propia): regla configurable (umbral sobre la incidencia basal, o CUSUM sencillo). Genera **falsos positivos realistas**: el jugador tiene que aprender a distinguirlos.
- **Comparación con otros hospitales** (plegada): SIR con IC exactos de Poisson, funnel plot frente a ~30–50 hospitales simulados con límites al 95 % y al 99,8 %, y mapa de calor de adquisiciones por cama y semana.

### 3.6 Recursos y medidores
- **Presupuesto** mensual (en €).
- **Horas del equipo PCI** por semana: cada acción consume horas.
- **Camas operativas**: los aislamientos y cierres las reducen.
- **Confianza de Dirección** (0–100): baja con el gasto, los cierres de camas y las cancelaciones quirúrgicas, y con las infecciones y muertes conocidas. **Dirección recuerda**: cerrar ingresos sin casos conocidos ni alerta que lo respalden resta confianza de golpe, cada cierre anterior encarece el siguiente día con los ingresos cerrados y aumenta la probabilidad de filtración a la prensa mientras sigan cerrados. Cada semana sube si se estudia la alerta de la semana anterior y baja si se ignora; una semana tranquila solo suma si se ha cribado lo suficiente para saberlo (no hacer nada no se premia).
- **Moral y fatiga del personal** (0–100): afecta al cumplimiento de todas las medidas.
- **Reputación pública** (0–100): cae si un brote se filtra a la prensa.
- **Game over** si la confianza de Dirección o la reputación llegan a 0 (te cesan), con una pantalla de cese con humor y el debrief igualmente disponible.

### 3.7 Acciones del jugador (palancas)
Cada acción tiene **coste** (€ y/o horas), **retraso** hasta que hace efecto, **efecto** sobre los parámetros, **efectos secundarios** sobre los medidores y, cuando aplica, **decaimiento** en el tiempo.
1. Campaña de higiene de manos: sube el cumplimiento y el efecto decae en semanas. Rinde más si el personal ve los datos que la justifican (casos adquiridos conocidos o una alerta reciente) y menos si llega «porque sí».
2. Auditoría y observación directa con feedback.
3. Precauciones de contacto para un paciente: más coste y menos fatiga disponible.
4. Aislamiento en habitación individual o cohorte de pacientes y personal: cuesta camas.
5. Cribado: al ingreso (por servicio), periódico, o búsqueda activa puntual en una planta. Buscar casos no es gratis: el cribado semanal y el del ingreso consumen horas de PCI cada semana (leer frotis, localizar pacientes), y se suspenden si no quedan.
6. Limpieza: refuerzo diario (con horas semanales de supervisión), limpieza terminal de una habitación, desinfección UV.
7. PROA (optimización de antibióticos): reduce la exposición antibiótica y C. difficile, pero genera fricción con los clínicos.
8. Bundles: catéter venoso central, sonda urinaria, ventilación mecánica, infección de sitio quirúrgico (profilaxis, preparación de la piel, normotermia...).
9. Cerrar ingresos en una planta: muy eficaz y muy caro políticamente.
10. Investigación de brote: definición de caso, curva epidémica, tipado molecular.
11. Comunicar a Dirección o a Salud Pública: puede proteger la reputación o gastar confianza, según el momento. **Notificación obligatoria**: cuando lo conocido justifica sospechar un brote (dos casos adquiridos conocidos en 28 días o una alerta de vigilancia), empieza a correr un plazo para notificarlo a Salud Pública. Notificar a tiempo suma confianza; dejar vencer el plazo resta confianza y reputación. Un brote que nadie ha detectado no abre el plazo.
12. Descolonización (cuando proceda por patógeno, p. ej. SARM).

### 3.8 Eventos
Mezcla de eventos **guionizados por escenario** y **aleatorios**: traslado desde otro hospital con un patógeno multirresistente, auditoría externa, corte de prevalencia, ola de gripe que satura camas, rotura de stock de solución hidroalcohólica, periodista preguntando, residente nuevo que se salta todo, presión de cirugía para no cancelar quirófanos... También hay personajes de la organización que piden y deciden: la farmacéutica del PROA propone una ronda diaria de antibióticos, Microbiología ofrece tipar aislados parecidos a su cargo, la comisión de infecciones pide un informe (con datos propios, respalda las medidas) y un jefe de servicio escéptico cuestiona las precauciones de contacto. Los avisos que dependen de lo que se sabe (aislados sin tipar, precauciones activas, portadores conocidos) solo aparecen si se cumple esa condición. También hay una sacudida a mitad de partida, la avería del laboratorio. Se presentan como **diálogos con personajes** que ofrecen 2–3 opciones con consecuencias. Las opciones con coste (€ u horas) lo cobran y no se pueden elegir sin recursos. Rechazar el traslado no elimina el riesgo: la cepa puede llegar días después con otro paciente, sin aviso. Mientras haya un aviso sin responder, el reloj no avanza.

**Reunión del lunes**: desde la segunda semana, el equipo repasa los positivos nuevos y elige en qué insistir hasta el lunes siguiente (higiene de manos, antibióticos de amplio espectro o cuidar al equipo). Cuesta 2 h de PCI, el efecto es pequeño y repetir prioridad rinde la mitad. No para el reloj: queda como aviso pendiente y, si nadie la abre, la semana sigue igual.

**Casos encadenados** (`src/scenarios/shared/followups.ts`): algunas decisiones vuelven días después según la opción elegida. El residente formado se ofrece a ayudar, el que se dejó pasar contagia el mal hábito, el denunciado deja de preguntar; el jefe escéptico cambia de bando o sus médicos siguen sin bata; la residencia a la que no se avisó llama. El aviso recuerda de qué decisión viene. La opción por defecto de la reunión y de estos casos no hace nada, así que el contrafactual no cambia.

### 3.9 Puntuación y estrellas
- **Puntuación final**: combinación ponderada de infecciones evitadas (frente al contrafactual sin intervención con la misma semilla), mortalidad atribuible, coste, días-cama perdidos, **retraso en detectar el brote** (hasta un tope de días; un brote que nadie detecta cuenta el tope), confianza y moral finales. Detectar tarde se paga: la información es lo que permite actuar a tiempo.
- **Estrellas (1–3)**: tres objetivos por escenario que **chocan a propósito**: controlar la transmisión (como mucho la mitad de adquisiciones que sin intervenir), detectar el brote a tiempo y **cuidar sin paralizar el hospital** (pocos días-cama perdidos, moral del personal por encima de un mínimo y casi sin días con ingresos cerrados). La respuesta más contundente es la que más cuesta en camas y en personal.

### 3.10 Debrief (crítico: es lo que lo hace formativo)
Al terminar (por victoria o game over):
- **Realidad frente a vigilancia**: línea temporal con los casos reales (incluidos los colonizados invisibles) superpuesta a lo que el jugador detectó.
- **Contrafactual**: misma semilla sin intervenciones, la **atención habitual** (precauciones solo tras un cultivo clínico, sin cribar) y una "estrategia experta" de referencia. Además, la partida sin intervenir se repite unas 40 veces con los mismos pacientes y otro azar dentro de la unidad, para mostrar el rango (5–95 %) frente al resultado del jugador: así se ve cuánto fue decisión y cuánto suerte. Todo se calcula en un Web Worker.
- **Tus decisiones** en la línea temporal y su efecto estimado.
- **Por qué funciona cada medida**: tarjetas breves con la evidencia (referencias marcadas `REF_TODO` si no están verificadas).
- **Lección estadística**: p. ej. "Esta alerta del día 12 era un falso positivo: el funnel plot mostraba que estaba dentro de los límites del 99,8%", con el desglose de sus casos (adquiridos, importados, sin colonización real), y el sesgo de detección: cribar más hace subir la tasa conocida aunque la transmisión no cambie.
- **El hospital entero** (bloque G): tabla por planta con ingresos, adquisiciones reales, positivos conocidos y fallecidos, y por dónde entró el microorganismo en cada planta (traslados de portadores, con o sin aviso; reingresos de portadores; contagios por material compartido que venía de otra planta). Si el microorganismo de la misión se transmitió en otras plantas, se nombran. La lección «el brote no se queda en una planta» explica las barreras: cribado al ingreso en la planta que recibe, alerta en la historia clínica y limpieza del material entre pacientes.
- Exportar el resumen de la partida (JSON y/o imagen) para usarlo en clase. El formato exportado (versión 2) incluye el resumen del hospital.

---

## 4. Vista del juego (Three.js)

> Actualización de la Fase 1: la vista es un diorama 3D low-poly en Three.js (modelos biselados generados por código, cámara libre, luz según la hora, vista de investigación). Lo que sigue describe la intención original; las reglas de fondo (solo lo conocido, nunca el estado real; feedback de la niebla de guerra) se mantienen.


- Plano del hospital con tilemap en pixel art de 16×16 (escalado ×3 o ×4, `pixelArt: true`, sin suavizado).
- Elementos: habitaciones, camas, control de enfermería, pasillos, almacén, puntos de solución hidroalcohólica (con sprite), lavabos, ascensor/entrada.
- **Sprites animados** (4 direcciones, 2–4 frames al andar) para cada tipo de personal (distinguible por color de uniforme), pacientes en cama, visitas y personal de limpieza.
- **Feedback visual de la niebla de guerra:**
  - Una partícula o icono de "manos sucias" sobre un sprite solo si el jugador ha activado una auditoría en esa planta (la observación directa revela el cumplimiento).
  - Halo de color sobre las camas según el **estado conocido**, nunca el real.
  - Icono de aislamiento o carro de precauciones en la puerta.
  - Animación de higiene de manos cuando un sprite pasa por un dispensador y la usa.
- Al hacer clic o tocar una cama se abre la ficha del paciente con lo conocido: días de ingreso, dispositivos, antibióticos, resultados y precauciones, y las acciones disponibles.
- Cámara con zoom (rueda o pellizco) y desplazamiento (arrastrar).
- **Exactitud clínica visible** (bloque F): los bundles se ven en la cama, cumplidos o no, según los dispositivos conocidos del paciente y lo que ha decidido el jugador (nunca el riesgo real): cabecero a 30° con ventilación mecánica, bolsa de orina colgada por debajo del colchón sin tocar el suelo (o tirada en el suelo) y apósito del catéter central limpio y fechado (o despegado). En su sitio: gel en el punto de atención (piecero), carro de precauciones con contenedor de residuos biosanitarios para el EPI, cortopunzantes junto a los lavabos, carro de limpieza durante las limpiezas y equipo de luz ultravioleta a los pies de la cama en la desinfección UV. La fricción de manos recorre los seis pasos de la OMS y, con el tiempo comprimido, guarda la proporción entre gestos (fricción 20–30 s, OMS 2009; bata y guantes algo más; limpieza terminal mucho más que la de rutina). Luz: fluorescente frío de día y lámparas cálidas de noche, pantallas con halo de noche (no se dibuja con calidad baja) y sombras de contacto bajo camas y carros.
- **Edificio con varias plantas** (bloque E del hospital multiplanta): un ascensor (lista de plantas en escritorio y control compacto en móvil, con Re Pág/Av Pág) lleva a cualquier planta con camas. Cada fila muestra lo que se sabe de la planta: ocupación, positivos conocidos, alertas abiertas y bajas del personal. Al cambiar de planta se cierran y se abren las puertas del ascensor (sin animación con movimiento reducido), la planta se monta sobre los pisos inferiores del edificio y la calle baja a su altura. Fuera de la planta de la misión, un aviso recuerda dónde está la misión, y las medidas de planta se aplican a la planta que se mira; el presupuesto, las horas y las medidas de todo el hospital (desinfección de equipos compartidos, vacunación del personal) son comunes. Las zonas comunes (sótano: laboratorio y farmacia; planta baja: vestíbulo, urgencias y cafetería) aparecen en el ascensor como resumen, aún sin planta propia en 3D.

### Assets
- **Fase 1: genera los sprites por código** (matrices de píxeles en TS → texturas en Phaser) con una paleta coherente de 16–32 colores. Así no dependemos de assets externos y todo es original.
- Todos los modelos, personajes y nombres son originales y se generan por código. **Nada de assets de terceros, ni siquiera CC0**: se imita un estilo, nunca se copia.

---

## 5. Interfaz y responsive

- **Escritorio:** mapa del hospital en el centro; barra superior con fecha, velocidad, presupuesto, horas y medidores; panel lateral derecho con pestañas (Vigilancia, Acciones, Alertas, Planta); diálogos de eventos en modal.
- **Móvil:** mapa a pantalla completa; barra superior compacta; barra inferior de pestañas que abre **bottom sheets** (Vigilancia, Acciones, Alertas); áreas táctiles de al menos 44 px; el juego se pausa automáticamente al abrir un diálogo importante.
- Accesibilidad básica: contraste suficiente, que la información de color tenga siempre icono o texto (el mapa de calor también usa patrón o icono), navegación por teclado en los paneles y tamaño de texto legible.
- Tipografía pixel solo para los títulos; texto de interfaz en una fuente legible.
- **Gráficos** del panel con estilo limpio: ejes etiquetados, unidades (por 1.000 pacientes-día) y tooltip al pasar el ratón o tocar.

---

## 6. Internacionalización

- `ca.json`, `es.json` y `en.json` con claves jerárquicas (`ui.speed.pause`, `events.transfer.title`...).
- Helper `t(key, params)` con interpolación y plurales.
- Selector de idioma en el menú principal y en ajustes. Por defecto se usa el idioma del navegador (ca/es/en; si no coincide, inglés) y se guarda la preferencia.
- **Todos** los textos, incluidos diálogos de eventos, tarjetas de evidencia y debrief, se escriben en los tres idiomas desde el principio. Terminología técnica correcta:
  - ES: "infección relacionada con la asistencia sanitaria", "precauciones de contacto", "pacientes-día".
  - CA: "infecció relacionada amb l'atenció sanitària", "precaucions de contacte", "pacients-dia".
  - EN: "healthcare-associated infection", "contact precautions", "patient-days".
- Un test que falle si a algún idioma le falta una clave.

---

## 7. Equilibrado (Monte Carlo headless)

`tools/balance.ts` debe:
- ejecutar cada escenario con N semillas (p. ej. 500) y varias **estrategias automáticas** (no hacer nada, todo al máximo, respuesta razonable rápida, respuesta tardía, ciega a la vigilancia);
- informar de la distribución de casos, SIR final, coste, probabilidad de game over y estrellas obtenidas;
- servir para comprobar que: (a) no hacer nada pierde casi siempre, (b) hacerlo todo al máximo **también** sale mal (te quedas sin presupuesto o Dirección te cesa), (c) la estrategia "razonable" gana con 2–3 estrellas en la mayoría de las semillas, y (d) **el azar importa, pero no decide** (con la misma semilla, la razonable no acaba con menos estrellas que no hacer nada en ≥ 90 % de las semillas, gana en puntuación en ≥ 70 % y la diferencia media pareada es positiva con IC 95 %; con las tasas calibradas hay pocas adquisiciones por partida y el ruido de Poisson impide exigir más). Además se juega la "atención habitual" como referencia.

Las tasas sin intervenir están calibradas frente a la literatura (`reports/calibration.md`; p. ej. en la UCI, de media unas 11 adquisiciones por 1.000 pacientes-día, dentro de la diana 5–13). Con tasas realistas hay pocas adquisiciones por partida y el ruido de Poisson es grande. Los parámetros que no se pueden calibrar siguen marcados `REF_TODO`.

---

## 8. Escenarios

Cada escenario se define en `/src/scenarios/<id>` con: mapa, servicios y camas, patógeno(s) y parámetros, prevalencia de importación, tasas de referencia, eventos guionizados, duración, objetivos de estrellas, personajes y textos en los tres idiomas.

1. **UCI – Enterobacteria productora de carbapenemasa (KPC)** — 12 camas, unas 12 semanas. Un traslado colonizado desencadena un brote lento con mucha transmisión cruzada y entorno (lavabos y desagües). Claves: cribado, cohortes, tipado, decidir si cerrar ingresos. *(Fase 1)*
2. **Planta de medicina – SARM** — unas 30 camas. Transmisión por manos, descolonización, precauciones de contacto frente a la fatiga del personal. *(Fase 2)*
3. **Geriatría – C. difficile** — esporas en el entorno (la solución hidroalcohólica no basta, hay que lavarse las manos con agua y jabón), lejía o esporicidas, PROA y presión antibiótica. *(Fase 2)*
4. **Cirugía – Infección de sitio quirúrgico** — bundles, profilaxis antibiótica (momento y duración), vigilancia postalta (casos detectados semanas después), cirujanos escépticos. Aquí la dinámica es menos de transmisión y más de cumplimiento de procesos. Incluye la **central de esterilización** del sótano 2: el control biológico de cada ciclo, liberar antes o esperar, y retirar el material de un lote fallido. *(Fase 2)*
5. **Oncohematología – Aspergillus y Legionella** — 16 camas, 6 con ambiente protegido. Tres microorganismos a la vez y solo uno va por las manos: los otros dos vienen del **edificio** (la obra de fuera y la red de agua caliente). Claves: sellar la obra, los filtros HEPA, purgar el agua y a quién se pone en ambiente protegido. *(ampliación)*

Además, dos mecánicas de hospital que se juegan desde la planta de la misión:

- **Urgencias y radiología** (en Medicina interna): la cola de la puerta, los que esperan cama en el pasillo, la prueba rápida al ingreso y el orden de la lista del TC del sótano.
- **Minijuegos** en los ordenadores y los carros del hospital (trazabilidad en esterilización, limpieza exprés, residuos y muestras), con un premio pequeño por semana de juego.

Menú de campaña con los escenarios desbloqueables y las estrellas obtenidas.

---

## 9. Fases y criterios de aceptación

### Fase 1 (empezar aquí)
- [x] Proyecto Vite + TS montado, desplegable como web estática (la vista es Godot, no Phaser: ver §11).
- [x] Motor headless con RNG con semilla, agentes, transmisión, laboratorio con retraso, cribado, vigilancia (curvas, SIR, funnel plot, alertas) y medidores.
- [x] Tests del motor: determinismo (misma semilla → mismo resultado), conservación del número de pacientes, IC de Poisson correctos, no hay detección sin cultivo o cribado.
- [x] Vista de la UCI con modelos generados por código y personal que se mueve haciendo rondas (diorama 3D en vez de pixel art).
- [x] Tiempo real con pausa y ×1/×2/×4.
- [x] Todas las acciones de §3.7 aplicables a la UCI.
- [x] Panel de vigilancia completo (las cuatro piezas de §3.5).
- [x] Al menos 6 eventos con diálogo (guionizados + aleatorios): hay 30, con la reunión semanal y seis encadenados.
- [x] Puntuación, estrellas, game over y **debrief con contrafactual**.
- [x] i18n ca/es/en completa con selector de idioma.
- [x] Responsive, probado en móvil y en escritorio (menú e informe, también a 320 px).
- [x] `tools/balance.ts` funcionando, con un informe del escenario de UCI.
- [x] Tutorial breve integrado (primeros 2–3 días guiados con globos de ayuda, que se pueden saltar). Incluye un paso para el ascensor: cambiar de planta y por qué el brote puede saltar entre plantas.

### Fase 2
- [x] Escenarios 2, 3 y 4.
- [ ] Menú de campaña con estrellas y desbloqueos. Las estrellas están; los desbloqueos están programados pero desactivados (`UNLOCK_ALL_SCENARIOS` en `src/app/campaign.ts`): todos los escenarios salen abiertos.
- [x] Guardado y carga de partida (adelantado a la Fase 1).
- [x] Ajuste de equilibrio con los informes Monte Carlo.

### Ampliación (hecha después de la Fase 2)
- [x] Sótano 2 con la central de esterilización y el taller de mantenimiento, y la esterilización como cuello de botella del quirófano.
- [x] Minijuegos del hospital, que se encuentran tocando los objetos y dan un premio pequeño (una vez por semana de juego, nunca en modo docente).
- [x] Planta 5 de oncohematología, con ambiente protegido, la obra de fuera (Aspergillus) y la red de agua caliente (Legionella).
- [x] Urgencias con la cola de la puerta y radiología con el orden de la lista.
- [ ] Pediatría y neonatología, y el hospital de día. Quedan para más adelante.

### Futuro (no hacer ahora, pero que la arquitectura no lo impida)
- [x] Modo docente: el profesor comparte un código de escenario y semilla y luego compara los resultados de la clase (`src/app/challenge.ts`, «Modo docente» en el menú).
- [ ] Editor o modo libre de hospital.
- [x] Avatar caminable (modo híbrido): recorrido a pie en primera persona.
- [ ] Empaquetado móvil (Capacitor) para App Store y Google Play. Mientras tanto, se instala como aplicación web (PWA) y funciona sin conexión.

---

## 10. Forma de trabajar

1. Empieza en **plan mode**: propón la arquitectura, el modelo de datos del motor y el plan de la Fase 1 en hitos pequeños. Pregúntame lo que no esté claro. No escribas código hasta que apruebe el plan.
2. Crea un `CLAUDE.md` con las convenciones del proyecto (arquitectura, comandos, estilo, regla de que el motor no depende de Phaser, regla de i18n y regla de referencias).
3. Trabaja **por hitos verificables**: motor → tests → balance headless → vista → interfaz → contenido. Haz un commit por hito con un mensaje claro.
4. Al terminar cada hito: ejecuta los tests, levanta el servidor de desarrollo y dime cómo probarlo.
5. **Parámetros epidemiológicos y evidencia:** nunca inventes cifras ni referencias presentándolas como reales. Valor orientativo = comentario `REF_TODO`. Al final de la Fase 1, genera `PARAMETERS.md` con una tabla de todos los parámetros, su valor, su fuente o `REF_TODO`, para que el autor los revise.
6. No uses datos reales de pacientes ni de hospitales identificables. Todo es sintético.

---

## 11. Estado actual (diciembre de 2026)

Lo que se ha construido se aparta del encargo en tres cosas:

- **La vista es Godot 4, no Phaser ni pixel art.** La propuesta inicial de Phaser 3 se sustituyó por un
  diorama en Three.js, y este por Godot: el proyecto de Godot (`godot/`, exportado a `public/godot/`) dibuja la portada
  y la partida, y el diorama de Three.js (`src/game/view3d/`) se ha quedado solo para generar los
  retratos de la interfaz. El motor no conoce ninguna de las dos.
- **Hay recorrido a pie en primera persona**, que estaba en «futuro»: se entra desde el mapa, se anda
  por la planta, se habla con el personal, se usan el lavabo y el gel y se revisa la limpieza con una
  linterna de luz ultravioleta. No es un modo aparte: es la misma partida vista desde dentro.
- **El hospital tiene siete plantas** (S2, S1, baja y cinco de hospitalización). La del escenario es la de la misión; el resto siguen vivas y
  se comunican por traslados, reingresos, material compartido y bajas del personal. Los cruces reales
  de una cepa entre plantas solo se ven en el informe final.

Además del encargo: la película del brote en el informe (quién contagió a quién), logros, la revisión
de vías y bacteriemias en medicina interna, instalación como aplicación y juego sin conexión, y las
herramientas de rigor (`npm run calibrate` y `npm run sensitivity`, con `REFERENCES.md`).

Lo que **no** está hecho: los desbloqueos de campaña (desactivados), el editor o modo libre de hospital, el empaquetado para las tiendas, y la
revisión del autor de los parámetros que siguen con `REF_TODO` (ver `PARAMETERS.md`).
