# NOSO

Juego de prevención y control de infecciones (PCI) hospitalarias. Doce semanas al frente de la PCI de
un hospital: un traslado puede traer una enterobacteria productora de carbapenemasa (KPC) y lo que no
se cultiva o se criba no se ve. Al final, un informe compara la partida con la misma semilla sin
intervención, con la atención habitual y con una estrategia experta.

**Jugar:** https://mralmonds.github.io/brote/ (escritorio y móvil; catalán, castellano e inglés).
Con `?seed=N` en la URL, toda la clase juega la misma partida. Se puede instalar como aplicación y
seguir jugando sin conexión.

> Todo es sintético: ni datos reales de pacientes ni hospitales identificables. Los parámetros con
> fuente llevan su PMID ([REFERENCES.md](REFERENCES.md)); el resto son **orientativos** y están
> pendientes de referencia (`REF_TODO`, ver [PARAMETERS.md](PARAMETERS.md)). El juego enseña
> razonamiento de vigilancia y control, no cifras.

## Qué hay dentro

- **Cuatro escenarios**, todos abiertos desde el principio, con 1 a 3 estrellas cada uno: KPC en una UCI,
  SARM en medicina interna (con vías, bacteriemias y endocarditis), _C. difficile_ en geriatría e
  infección de localización quirúrgica en cirugía.
- **Hospital de varias plantas**: la planta de la misión es la que tiene los medidores, pero las demás
  siguen vivas y se cruzan por traslados, reingresos, material compartido y bajas del personal.
- **Niebla de guerra estadística**: el motor guarda la verdad y el jugador solo ve su vigilancia
  (retraso del laboratorio, colonizados invisibles, ruido de Poisson y falsas alarmas).
- **Planta en 3D** (Godot) con **recorrido a pie en primera persona**: pasar por las habitaciones,
  hablar con el personal, lavarse las manos, acompañar a quien olvida hacerlo y revisar la limpieza
  con la **linterna de luz ultravioleta**.
- **Decisiones que vuelven**: reunión del equipo cada lunes para elegir en qué insistir esa semana, y
  avisos encadenados (el residente al que formaste, la residencia a la que no avisaste…).
- **Herramientas a pie de cama**: bundles de catéter, cultivos, tipado, descolonización, aislamiento y
  cohorte, con sus costes en camas, dinero y horas del equipo.
- **Informe final**: puntuación y objetivos, **la película del brote** (quién contagió a quién, con la
  verdad al descubierto), el contrafactual, las muertes por causa, las vías y los estudios en los que
  se apoya cada mecánica.
- **Quince logros** repartidos por la campaña y una visita guiada para quien empieza.

## Documentación

- [SPEC.md](SPEC.md): especificación del juego (el encargo original y el estado de la fase 1).
- [REFERENCES.md](REFERENCES.md): referencias verificadas en PubMed, por bloques del modelo.
- [PARAMETERS.md](PARAMETERS.md): todos los parámetros, con su valor y su fuente o REF_TODO (generado).
- [reports/](reports/): balance Monte Carlo y calibración frente a cifras publicadas.
- [CLAUDE.md](CLAUDE.md): arquitectura y convenciones del código.
- [godot/LEEME.md](godot/LEEME.md): proyecto de Godot y cómo se exporta la vista.

## Desarrollo

Requiere Node ≥ 22.12.

```
npm install
npm run dev          # servidor de desarrollo
npm test             # tests (Vitest)
npm run lint         # ESLint (arquitectura e i18n incluidas)
npm run build        # typecheck + build estático en dist/
npm run balance -- --n 500   # Monte Carlo headless → reports/balance-*.md
npm run calibrate    # compara el motor sin intervenir con las cifras publicadas
npm run sensitivity  # cuánto pesa cada parámetro en el resultado
npm run parameters   # regenera PARAMETERS.md
npm run partida      # juega los cuatro escenarios enteros en la web compilada (con npm run preview; pide Playwright)
```

El motor (`src/engine`) es TypeScript puro y determinista: misma semilla y mismas acciones, mismo
resultado. La vista (Godot) y los paneles (Preact) solo leen lo que la vigilancia conoce; la verdad
solo aparece en el informe final.

## Derechos

© 2026 Alexander Almendral González. Todos los derechos reservados: ver [LICENSE](LICENSE).
