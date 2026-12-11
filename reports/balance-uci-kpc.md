# Balance — escenario `uci-kpc`

Monte Carlo headless con **500 semillas** (1–500) × 6 estrategias, 84 días por partida. Generado con `npm run balance -- --n 500`.

> Todos los parámetros epidemiológicos son orientativos (`REF_TODO`): este informe mide el **equilibrio del juego**, no estima nada del mundo real. Los costes, medidores y puntuación son parámetros de diseño.

## Criterios de SPEC §7

| Criterio | Medida | Resultado |
| --- | --- | --- |
| (a) No hacer nada pierde casi siempre (≤ 1 estrella) | 97% de las semillas (umbral 80%) | ✅ |
| (b) Todo al máximo también sale mal (cese o presupuesto negativo) | 100% de las semillas (umbral 80%) | ✅ |
| (c) La razonable gana con 2–3 estrellas en la mayoría de semillas | 82% con ≥ 2 estrellas (umbral 60%); cesada en 0% (máx. 10%) | ✅ |
| (d) El azar importa, pero no decide | CV de la puntuación 0,45 (mín. 0.05); estrella más frecuente 57% (máx. 95%); razonable > nada en 90% de las semillas (mín. 90%) | ✅ |

## Resultado por estrategia

Media y, entre paréntesis, percentiles 10–90 entre semillas.

| Estrategia | Puntuación | Estrellas 0/1/2/3 | Cesado | € gastados | Presupuesto final < 0 |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 521 (392–644) | 97% / 0% / 2% / 1% | 0% | 0 (0–0) | 0% |
| Todo al máximo | 110 (0–321) | 100% / 0% / 0% / 0% | 100% (confianza 100%, reputación 0%) | 18.408 (17.090–19.550) | 100% |
| Razonable rápida | 1500 (618–2396) | 18% / 0% / 26% / 57% | 0% | 17.316 (11.040–24.440) | 0% |
| Respuesta tardía | 1001 (539–1618) | 70% / 0% / 24% / 7% | 0% | 15.446 (9800–21.260) | 0% |
| Ciega a la vigilancia | 1210 (463–2093) | 45% / 0% / 44% / 11% | 0% | 24.956 (23.500–25.500) | 0% |
| Experta | 1599 (675–2546) | 9% / 0% / 26% / 64% | 0% | 23.071 (18.880–27.680) | 0% |

## Salud: la partida frente a su contrafactual (verdad)

Colonizaciones **adquiridas en la unidad** (manos, entorno y desagües), infecciones y muertes atribuibles, frente a la misma semilla sin intervenir. En las partidas con cese, el contrafactual se corta en el mismo día.

| Estrategia | Adquiridas | Contrafactual | Evitadas | Infecciones (cf.) | Muertes atribuibles (cf.) | Días-cama perdidos |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 27,6 (8,0–45,0) | 27,6 (8,0–45,0) | 0,0 | 5,3 (5,3) | 0,99 (0,99) | 0,0 |
| Todo al máximo | 0,2 (0,0–1,0) | 4,9 (1,0–10,0) | 4,7 | 0,6 (1,4) | 0,01 (0,03) | 160,8 |
| Razonable rápida | 7,5 (1,0–17,0) | 27,6 (8,0–45,0) | 20,1 | 1,9 (5,3) | 0,36 (0,99) | 0,0 |
| Respuesta tardía | 16,9 (5,0–30,0) | 27,6 (8,0–45,0) | 10,8 | 3,5 (5,3) | 0,71 (0,99) | 0,9 |
| Ciega a la vigilancia | 13,1 (2,0–26,0) | 27,6 (8,0–45,0) | 14,6 | 2,2 (5,3) | 0,39 (0,99) | 0,0 |
| Experta | 5,1 (0,0–12,0) | 27,6 (8,0–45,0) | 22,6 | 1,4 (5,3) | 0,24 (0,99) | 1,1 |

## Medidores al final

| Estrategia | Confianza | Moral | Reputación |
| --- | --- | --- | --- |
| No hacer nada | 71 (65–76) | 68 (67–69) | 57 (48–70) |
| Todo al máximo | 0 (0–0) | 46 (41–51) | 70 (70–70) |
| Razonable rápida | 56 (47–66) | 63 (60–66) | 68 (61–74) |
| Respuesta tardía | 64 (53–75) | 62 (59–66) | 66 (57–73) |
| Ciega a la vigilancia | 47 (39–56) | 64 (63–65) | 65 (58–70) |
| Experta | 49 (36–62) | 62 (60–65) | 69 (64–73) |

## Detección y alertas (lo que ve el jugador)

| Estrategia | Portadores reales | Detectados | Día de detección del brote (mediana) | Alertas / partida | Falsas alarmas | SIR conocido final |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 30,5 | 21% | 17 (sin detectar: 3%) | 1,01 | 1% | 3,23 |
| Todo al máximo | 1,5 | 89% | 13 (sin detectar: 0%) | 0,03 | 50% | 2,36 |
| Razonable rápida | 10,4 | 48% | 13 (sin detectar: 2%) | 0,48 | 6% | 1,71 |
| Respuesta tardía | 19,7 | 41% | 17 (sin detectar: 3%) | 1,44 | 3% | 4,05 |
| Ciega a la vigilancia | 16,0 | 19% | 17 (sin detectar: 10%) | 0,29 | 3% | 1,57 |
| Experta | 8,0 | 64% | 13 (sin detectar: 0%) | 0,60 | 15% | 2,35 |

## Objetivos de estrellas cumplidos

| Estrategia | controlTransmission | earlyDetection | noClosure |
| --- | --- | --- | --- |
| No hacer nada | 3% | 29% | 100% |
| Todo al máximo | 100% | 65% | 0% |
| Razonable rápida | 82% | 69% | 100% |
| Respuesta tardía | 30% | 29% | 100% |
| Ciega a la vigilancia | 55% | 22% | 100% |
| Experta | 91% | 71% | 100% |

## Vías de adquisición (verdad)

Reparto de las colonizaciones adquiridas en la unidad por vía, y colonizados importados por partida.

| Estrategia | Manos | Entorno | Desagües | Importados / partida |
| --- | --- | --- | --- | --- |
| No hacer nada | 80% | 0% | 20% | 2,9 |
| Todo al máximo | 95% | 0% | 5% | 1,3 |
| Razonable rápida | 75% | 0% | 24% | 3,0 |
| Respuesta tardía | 74% | 0% | 26% | 2,9 |
| Ciega a la vigilancia | 71% | 0% | 29% | 3,0 |
| Experta | 76% | 1% | 24% | 3,0 |

## Comparaciones pareadas (misma semilla)

| Comparación | Gana la primera | Diferencia media de puntuación |
| --- | --- | --- |
| Razonable rápida frente a No hacer nada | 90% | 979 |
| Experta frente a Razonable rápida | 54% | 100 |
| Razonable rápida frente a Respuesta tardía | 84% | 499 |
| Razonable rápida frente a Ciega a la vigilancia | 81% | 289 |
| Razonable rápida frente a Todo al máximo | 99% | 1390 |

_Tiempo: 176.3 s en 15 hilos; 788 ms por partida (incluido el debrief)._
