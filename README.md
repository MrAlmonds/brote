# Higiea

Juego de prevención y control de infecciones (PCI) hospitalarias. Doce semanas al frente de la
PCI de una UCI de 12 camas: un traslado puede traer una enterobacteria productora de carbapenemasa (KPC)
y lo que no se cultiva o se criba no se ve. Al final, un informe compara la partida con la misma
semilla sin intervención y con una estrategia experta.

**Jugar:** https://mralmonds.github.io/brote/ (escritorio y móvil; catalán, castellano e inglés).
Con `?seed=N` en la URL, toda la clase juega la misma partida.

> Todo es sintético: ni datos reales de pacientes ni hospitales identificables. Los parámetros
> epidemiológicos son **orientativos** y están pendientes de referencia (`REF_TODO`): consulta
> [PARAMETERS.md](PARAMETERS.md). El juego enseña razonamiento de vigilancia y control, no cifras.

## Documentación

- [SPEC.md](SPEC.md): especificación del juego.
- [PARAMETERS.md](PARAMETERS.md): todos los parámetros del escenario, con su valor y su fuente o REF_TODO (generado).
- [reports/balance-uci-kpc.md](reports/balance-uci-kpc.md): balance Monte Carlo de 500 semillas × 6 estrategias.
- [CLAUDE.md](CLAUDE.md): arquitectura y convenciones del código.

## Desarrollo

Requiere Node ≥ 22.12.

```
npm install
npm run dev          # servidor de desarrollo
npm test             # tests (Vitest)
npm run lint         # ESLint
npm run build        # build estático en dist/
npm run balance -- --n 500   # Monte Carlo headless → reports/
npm run parameters   # regenera PARAMETERS.md
```

El motor (`src/engine`) es TypeScript puro y determinista: misma semilla y mismas acciones, mismo
resultado. La vista 3D (Three.js) y los paneles (Preact) solo leen lo que la vigilancia conoce; la verdad
solo aparece en el informe final.

## Derechos

© 2026 Alexander Almendral González. Todos los derechos reservados: ver [LICENSE](LICENSE).
