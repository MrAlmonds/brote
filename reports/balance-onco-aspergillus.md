# Balance — escenario `onco-aspergillus`

Monte Carlo headless con **100 semillas** (1–100) × 7 estrategias, 84 días por partida, con la misión dentro del hospital completo. Generado con `npm run balance -- --n 100`.

> Las tasas principales están calibradas con estudios publicados (ver `reports/calibration.md`); el resto de parámetros epidemiológicos son orientativos (`REF_TODO`). Este informe mide el **equilibrio del juego**, no estima nada del mundo real. Los costes, medidores y puntuación son parámetros de diseño.

## Criterios de SPEC §7

| Criterio | Medida | Resultado |
| --- | --- | --- |
| (a) No hacer nada pierde casi siempre (≤ 1 estrella) | 99% de las semillas (umbral 80%) | ✅ |
| (b) Todo al máximo también sale mal (cese o presupuesto negativo) | 100% de las semillas (umbral 80%) | ✅ |
| (c) La razonable gana con 2–3 estrellas en la mayoría de semillas | 85% con ≥ 2 estrellas (umbral 60%); cesada en 0% (máx. 10%) | ✅ |
| (d) El azar importa, pero no decide | CV de la puntuación 0,41 (mín. 0.05); estrella más frecuente 43% (máx. 95%); razonable con ≥ estrellas que nada en 99% (mín. 90%), con más puntuación en 99% (mín. 70%); diferencia pareada 1628,7 (IC 95 % desde 1469,8, debe ser > 0) | ✅ |

## Resultado por estrategia

Media y, entre paréntesis, percentiles 10–90 entre semillas.

| Estrategia | Puntuación | Estrellas 0/1/2/3 | Cesado | € gastados | Presupuesto final < 0 |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 195 (0–453) | 99% / 0% / 0% / 1% | 12% (confianza 12%, reputación 0%) | 0 (0–0) | 0% |
| Todo al máximo | 639 (377–1047) | 100% / 0% / 0% / 0% | 100% (confianza 100%, reputación 0%) | 13.510 (9866–17.840) | 0% |
| Razonable rápida | 1824 (818–2811) | 7% / 8% / 42% / 43% | 0% | 29.528 (23.386–36.270) | 0% |
| Respuesta tardía | 1162 (490–1753) | 59% / 6% / 18% / 17% | 0% | 26.422 (20.340–31.946) | 0% |
| Ciega a la vigilancia | 1579 (662–2458) | 29% / 0% / 40% / 31% | 0% | 18.765 (16.830–19.930) | 0% |
| Atención habitual | 443 (0–1041) | 98% / 0% / 1% / 1% | 11% (confianza 11%, reputación 0%) | 2063 (1300–2920) | 0% |
| Experta | 1993 (1107–2954) | 4% / 3% / 52% / 41% | 0% | 38.711 (32.402–43.452) | 0% |

## Salud: la partida frente a su contrafactual (verdad)

Colonizaciones **adquiridas en la unidad** (manos, entorno y desagües), infecciones y muertes atribuibles, frente a la misma semilla sin intervenir. En las partidas con cese, el contrafactual se corta en el mismo día.

| Estrategia | Adquiridas | Contrafactual | Evitadas | Infecciones (cf.) | Muertes atribuibles (cf.) | Días-cama perdidos |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 31,4 (16,0–45,0) | 31,4 (16,0–45,0) | 0,0 | 9,8 (9,8) | 1,94 (1,94) | 0,0 |
| Todo al máximo | 0,2 (0,0–1,0) | 4,5 (0,0–11,0) | 4,4 | 0,2 (1,4) | 0,01 (0,13) | 272,4 |
| Razonable rápida | 9,1 (3,0–17,0) | 31,9 (16,0–45,0) | 22,8 | 4,8 (9,9) | 0,66 (2,00) | 62,7 |
| Respuesta tardía | 16,9 (6,0–27,0) | 31,9 (16,0–45,0) | 15,0 | 6,5 (9,9) | 1,03 (2,00) | 77,1 |
| Ciega a la vigilancia | 13,5 (5,0–23,0) | 31,9 (16,0–45,0) | 18,3 | 5,2 (9,9) | 0,58 (2,00) | 0,0 |
| Atención habitual | 29,4 (17,0–43,0) | 31,4 (16,0–45,0) | 2,0 | 9,3 (9,7) | 0,95 (1,94) | 0,0 |
| Experta | 6,9 (2,0–12,0) | 31,9 (16,0–45,0) | 25,0 | 4,0 (9,9) | 0,54 (2,00) | 132,5 |

## Medidores al final

| Estrategia | Confianza | Moral | Reputación |
| --- | --- | --- | --- |
| No hacer nada | 14 (0–28) | 65 (64–66) | 42 (40–50) |
| Todo al máximo | 0 (0–0) | 46 (41–50) | 63 (58–67) |
| Razonable rápida | 58 (46–71) | 44 (37–51) | 72 (63–78) |
| Respuesta tardía | 40 (24–59) | 44 (38–50) | 62 (54–74) |
| Ciega a la vigilancia | 35 (24–46) | 61 (60–63) | 61 (55–69) |
| Atención habitual | 15 (0–26) | 56 (50–61) | 44 (40–52) |
| Experta | 49 (32–64) | 44 (38–50) | 66 (57–76) |

## Detección y alertas (lo que ve el jugador)

| Estrategia | Portadores reales | Detectados | Día de detección del brote (mediana) | Alertas / partida | Falsas alarmas | SIR conocido final |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 41,1 | 30% | 7 (sin detectar: 0%) | 1,52 | 17% | 3,32 |
| Todo al máximo | 1,9 | 82% | 2 (sin detectar: 85%) | 0,00 | — | 8,93 |
| Razonable rápida | 19,9 | 72% | 1 (sin detectar: 1%) | 0,65 | 57% | 5,05 |
| Respuesta tardía | 27,3 | 63% | 7 (sin detectar: 0%) | 0,98 | 32% | 6,42 |
| Ciega a la vigilancia | 25,0 | 36% | 8 (sin detectar: 0%) | 0,73 | 51% | 2,69 |
| Atención habitual | 39,2 | 31% | 6 (sin detectar: 0%) | 1,56 | 23% | 3,18 |
| Experta | 17,4 | 82% | 0 (sin detectar: 0%) | 0,45 | 60% | 6,72 |

## Objetivos de estrellas cumplidos

| Estrategia | controlTransmission | earlyDetection | sustainableCare |
| --- | --- | --- | --- |
| No hacer nada | 1% | 51% | 100% |
| Todo al máximo | 100% | 90% | 0% |
| Razonable rápida | 93% | 78% | 59% |
| Respuesta tardía | 41% | 51% | 72% |
| Ciega a la vigilancia | 71% | 50% | 100% |
| Atención habitual | 2% | 56% | 100% |
| Experta | 96% | 89% | 51% |

## Vías de adquisición (verdad)

Reparto de las colonizaciones adquiridas en la unidad por vía, y colonizados importados por partida.

| Estrategia | Manos | Entorno | Desagües | Material compartido | Importados / partida |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 71% | 7% | 19% | 2% | 6,3 |
| Todo al máximo | 40% | 0% | 13% | 47% | 1,2 |
| Razonable rápida | 51% | 13% | 27% | 10% | 6,2 |
| Respuesta tardía | 62% | 9% | 24% | 5% | 6,2 |
| Ciega a la vigilancia | 57% | 2% | 35% | 6% | 6,6 |
| Atención habitual | 70% | 8% | 20% | 2% | 6,4 |
| Experta | 55% | 9% | 24% | 12% | 6,0 |

## Comparaciones pareadas (misma semilla)

| Comparación | Gana la primera | Diferencia media de puntuación |
| --- | --- | --- |
| Razonable rápida frente a No hacer nada | 99% | 1629 |
| Experta frente a Razonable rápida | 62% | 169 |
| Razonable rápida frente a Respuesta tardía | 86% | 662 |
| Razonable rápida frente a Ciega a la vigilancia | 68% | 245 |
| Razonable rápida frente a Todo al máximo | 95% | 1184 |

_Tiempo: 545.7 s en 3 hilos; 2032 ms por partida (incluido el debrief)._
