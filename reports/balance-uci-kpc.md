# Balance — escenario `uci-kpc`

Monte Carlo headless con **200 semillas** (1–200) × 7 estrategias, 84 días por partida, con la misión dentro del hospital completo. Generado con `npm run balance -- --n 200`.

> Las tasas principales están calibradas con estudios publicados (ver `reports/calibration.md`); el resto de parámetros epidemiológicos son orientativos (`REF_TODO`). Este informe mide el **equilibrio del juego**, no estima nada del mundo real. Los costes, medidores y puntuación son parámetros de diseño.

## Criterios de SPEC §7

| Criterio | Medida | Resultado |
| --- | --- | --- |
| (a) No hacer nada pierde casi siempre (≤ 1 estrella) | 91% de las semillas (umbral 80%) | ✅ |
| (b) Todo al máximo también sale mal (cese o presupuesto negativo) | 100% de las semillas (umbral 80%) | ✅ |
| (c) La razonable gana con 2–3 estrellas en la mayoría de semillas | 71% con ≥ 2 estrellas (umbral 60%); cesada en 0% (máx. 10%) | ✅ |
| (d) El azar importa, pero no decide | CV de la puntuación 0,56 (mín. 0.05); estrella más frecuente 59% (máx. 95%); razonable con ≥ estrellas que nada en 99% (mín. 90%), con más puntuación en 79% (mín. 70%); diferencia pareada 608,2 (IC 95 % desde 512,4, debe ser > 0) | ✅ |

## Resultado por estrategia

Media y, entre paréntesis, percentiles 10–90 entre semillas.

| Estrategia | Puntuación | Estrellas 0/1/2/3 | Cesado | € gastados | Presupuesto final < 0 |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 551 (475–622) | 91% / 0% / 9% / 1% | 0% | 0 (0–0) | 0% |
| Todo al máximo | 128 (0–356) | 100% / 0% / 0% / 0% | 100% (confianza 100%, reputación 0%) | 17.911 (16.700–19.220) | 100% |
| Razonable rápida | 1159 (447–2028) | 29% / 0% / 13% / 59% | 0% | 19.166 (14.070–25.930) | 0% |
| Respuesta tardía | 811 (460–1337) | 69% / 0% / 26% / 5% | 0% | 15.229 (8690–20.430) | 0% |
| Ciega a la vigilancia | 1065 (452–1914) | 36% / 0% / 51% / 14% | 0% | 24.220 (22.500–25.550) | 0% |
| Atención habitual | 698 (245–1286) | 76% / 0% / 20% / 5% | 0% | 3375 (2340–4710) | 0% |
| Experta | 1239 (529–2175) | 17% / 0% / 8% / 75% | 0% | 26.027 (22.030–30.120) | 0% |

## Salud: la partida frente a su contrafactual (verdad)

Colonizaciones **adquiridas en la unidad** (manos, entorno y desagües), infecciones y muertes atribuibles, frente a la misma semilla sin intervenir. En las partidas con cese, el contrafactual se corta en el mismo día.

| Estrategia | Adquiridas | Contrafactual | Evitadas | Infecciones (cf.) | Muertes atribuibles (cf.) | Días-cama perdidos |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 10,7 (3,0–20,0) | 10,7 (3,0–20,0) | 0,0 | 2,5 (2,5) | 0,50 (0,50) | 0,0 |
| Todo al máximo | 0,1 (0,0–0,0) | 2,2 (0,0–5,0) | 2,1 | 0,4 (0,8) | 0,00 (0,01) | 155,1 |
| Razonable rápida | 3,9 (0,0–10,0) | 10,7 (3,0–20,0) | 6,8 | 1,3 (2,5) | 0,15 (0,50) | 0,0 |
| Respuesta tardía | 7,7 (1,0–15,0) | 10,7 (3,0–20,0) | 3,0 | 2,0 (2,5) | 0,29 (0,50) | 0,1 |
| Ciega a la vigilancia | 4,8 (1,0–11,0) | 10,7 (3,0–20,0) | 6,0 | 1,3 (2,5) | 0,15 (0,50) | 0,0 |
| Atención habitual | 9,5 (2,0–20,0) | 10,7 (3,0–20,0) | 1,2 | 2,3 (2,5) | 0,26 (0,50) | 0,0 |
| Experta | 2,8 (0,0–8,0) | 10,7 (3,0–20,0) | 7,9 | 1,1 (2,5) | 0,13 (0,50) | 1,0 |

## Medidores al final

| Estrategia | Confianza | Moral | Reputación |
| --- | --- | --- | --- |
| No hacer nada | 42 (30–55) | 68 (66–69) | 57 (42–70) |
| Todo al máximo | 0 (0–0) | 45 (40–49) | 69 (64–73) |
| Razonable rápida | 54 (45–64) | 63 (60–66) | 74 (69–78) |
| Respuesta tardía | 54 (42–65) | 63 (59–66) | 69 (59–76) |
| Ciega a la vigilancia | 39 (28–48) | 64 (62–65) | 68 (57–75) |
| Atención habitual | 40 (28–52) | 67 (65–68) | 58 (42–68) |
| Experta | 54 (42–65) | 62 (59–64) | 74 (66–78) |

## Detección y alertas (lo que ve el jugador)

| Estrategia | Portadores reales | Detectados | Día de detección del brote (mediana) | Alertas / partida | Falsas alarmas | SIR conocido final |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 15,4 | 21% | 8 (sin detectar: 11%) | 0,31 | 5% | 1,55 |
| Todo al máximo | 1,7 | 81% | 2 (sin detectar: 0%) | 0,01 | 100% | 2,22 |
| Razonable rápida | 8,4 | 50% | 2 (sin detectar: 4%) | 0,23 | 28% | 1,05 |
| Respuesta tardía | 12,2 | 42% | 8 (sin detectar: 11%) | 0,71 | 13% | 2,36 |
| Ciega a la vigilancia | 9,3 | 26% | 8 (sin detectar: 19%) | 0,20 | 30% | 1,15 |
| Atención habitual | 14,2 | 23% | 8 (sin detectar: 11%) | 0,34 | 3% | 1,56 |
| Experta | 7,2 | 62% | 2 (sin detectar: 0%) | 0,33 | 37% | 1,78 |

## Objetivos de estrellas cumplidos

| Estrategia | controlTransmission | earlyDetection | noClosure |
| --- | --- | --- | --- |
| No hacer nada | 10% | 27% | 100% |
| Todo al máximo | 100% | 94% | 0% |
| Razonable rápida | 71% | 82% | 100% |
| Respuesta tardía | 31% | 27% | 100% |
| Ciega a la vigilancia | 64% | 27% | 100% |
| Atención habitual | 25% | 29% | 100% |
| Experta | 83% | 92% | 100% |

## Vías de adquisición (verdad)

Reparto de las colonizaciones adquiridas en la unidad por vía, y colonizados importados por partida.

| Estrategia | Manos | Entorno | Desagües | Material compartido | Importados / partida |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 65% | 4% | 27% | 4% | 2,8 |
| Todo al máximo | 71% | 29% | 0% | 0% | 1,3 |
| Razonable rápida | 51% | 9% | 33% | 7% | 2,8 |
| Respuesta tardía | 58% | 7% | 31% | 4% | 2,8 |
| Ciega a la vigilancia | 51% | 2% | 42% | 6% | 2,8 |
| Atención habitual | 62% | 4% | 30% | 3% | 2,8 |
| Experta | 46% | 12% | 34% | 9% | 2,8 |

## Comparaciones pareadas (misma semilla)

| Comparación | Gana la primera | Diferencia media de puntuación |
| --- | --- | --- |
| Razonable rápida frente a No hacer nada | 79% | 608 |
| Experta frente a Razonable rápida | 57% | 81 |
| Razonable rápida frente a Respuesta tardía | 72% | 348 |
| Razonable rápida frente a Ciega a la vigilancia | 65% | 93 |
| Razonable rápida frente a Todo al máximo | 98% | 1030 |

_Tiempo: 627.2 s en 3 hilos; 1180 ms por partida (incluido el debrief)._
