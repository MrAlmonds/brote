# Balance — escenario `cirugia-isq`

Monte Carlo headless con **200 semillas** (1–200) × 7 estrategias, 84 días por partida, con la misión dentro del hospital completo. Generado con `npm run balance -- --n 200`.

> Las tasas principales están calibradas con estudios publicados (ver `reports/calibration.md`); el resto de parámetros epidemiológicos son orientativos (`REF_TODO`). Este informe mide el **equilibrio del juego**, no estima nada del mundo real. Los costes, medidores y puntuación son parámetros de diseño.

## Criterios de SPEC §7

| Criterio | Medida | Resultado |
| --- | --- | --- |
| (a) No hacer nada pierde casi siempre (≤ 1 estrella) | 99% de las semillas (umbral 80%) | ✅ |
| (b) Todo al máximo también sale mal (cese o presupuesto negativo) | 100% de las semillas (umbral 80%) | ✅ |
| (c) La razonable gana con 2–3 estrellas en la mayoría de semillas | 81% con ≥ 2 estrellas (umbral 60%); cesada en 0% (máx. 10%) | ✅ |
| (d) El azar importa, pero no decide | CV de la puntuación 0,36 (mín. 0.05); estrella más frecuente 68% (máx. 95%); razonable con ≥ estrellas que nada en 100% (mín. 90%), con más puntuación en 95% (mín. 70%); diferencia pareada 710,3 (IC 95 % desde 645,3, debe ser > 0) | ✅ |

## Resultado por estrategia

Media y, entre paréntesis, percentiles 10–90 entre semillas.

| Estrategia | Puntuación | Estrellas 0/1/2/3 | Cesado | € gastados | Presupuesto final < 0 |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 568 (472–606) | 99% / 0% / 0% / 2% | 0% | 0 (0–0) | 0% |
| Todo al máximo | 619 (328–949) | 100% / 0% / 0% / 0% | 100% (confianza 100%, reputación 0%) | 16.848 (14.716–19.408) | 0% |
| Razonable rápida | 1278 (692–1864) | 20% / 0% / 13% / 68% | 0% | 45.362 (37.232–52.304) | 0% |
| Respuesta tardía | 919 (547–1438) | 64% / 0% / 14% / 22% | 0% | 32.735 (27.386–38.834) | 0% |
| Ciega a la vigilancia | 986 (510–1496) | 43% / 0% / 25% / 33% | 4% (confianza 4%, reputación 0%) | 18.878 (17.470–19.470) | 0% |
| Atención habitual | 629 (484–744) | 97% / 0% / 2% / 2% | 0% | 456 (160–776) | 0% |
| Experta | 1230 (652–1786) | 22% / 0% / 5% / 74% | 5% (confianza 5%, reputación 0%) | 52.846 (46.234–59.488) | 0% |

## Salud: la partida frente a su contrafactual (verdad)

Colonizaciones **adquiridas en la unidad** (manos, entorno y desagües), infecciones y muertes atribuibles, frente a la misma semilla sin intervenir. En las partidas con cese, el contrafactual se corta en el mismo día.

| Estrategia | Adquiridas | Contrafactual | Evitadas | Infecciones (cf.) | Muertes atribuibles (cf.) | Días-cama perdidos |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 13,1 (7,0–20,0) | 13,1 (7,0–20,0) | 0,0 | 16,0 (16,0) | 0,24 (0,24) | 0,0 |
| Todo al máximo | 0,2 (0,0–1,0) | 4,6 (1,0–8,0) | 4,4 | 1,3 (4,8) | 0,01 (0,04) | 646,9 |
| Razonable rápida | 4,5 (1,0–8,0) | 13,1 (7,0–20,0) | 8,6 | 7,7 (16,0) | 0,13 (0,24) | 306,8 |
| Respuesta tardía | 7,9 (3,0–13,0) | 13,1 (7,0–20,0) | 5,2 | 11,4 (16,0) | 0,21 (0,24) | 231,6 |
| Ciega a la vigilancia | 6,1 (3,0–10,0) | 13,0 (7,0–20,0) | 6,8 | 13,1 (15,8) | 0,21 (0,24) | 0,0 |
| Atención habitual | 12,2 (6,0–19,0) | 13,1 (7,0–20,0) | 0,9 | 15,6 (16,0) | 0,22 (0,24) | 0,0 |
| Experta | 4,3 (1,0–8,0) | 13,0 (6,0–20,0) | 8,7 | 7,1 (15,8) | 0,10 (0,24) | 424,2 |

## Medidores al final

| Estrategia | Confianza | Moral | Reputación |
| --- | --- | --- | --- |
| No hacer nada | 39 (28–48) | 57 (54–60) | 50 (48–58) |
| Todo al máximo | 0 (0–0) | 39 (30–45) | 69 (64–70) |
| Razonable rápida | 34 (20–49) | 45 (40–51) | 69 (61–75) |
| Respuesta tardía | 39 (27–52) | 45 (40–51) | 62 (53–72) |
| Ciega a la vigilancia | 21 (5–34) | 53 (50–57) | 61 (58–66) |
| Atención habitual | 39 (29–47) | 55 (50–60) | 50 (48–58) |
| Experta | 18 (4–35) | 45 (41–50) | 69 (63–75) |

## Detección y alertas (lo que ve el jugador)

| Estrategia | Portadores reales | Detectados | Día de detección del brote (mediana) | Alertas / partida | Falsas alarmas | SIR conocido final |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 49,4 | 21% | 8 (sin detectar: 1%) | 1,05 | 58% | 1,01 |
| Todo al máximo | 5,1 | 87% | 0 (sin detectar: 88%) | 0,07 | 100% | 2,80 |
| Razonable rápida | 35,0 | 83% | 0 (sin detectar: 4%) | 0,84 | 80% | 0,96 |
| Respuesta tardía | 40,3 | 61% | 7 (sin detectar: 2%) | 1,30 | 65% | 1,52 |
| Ciega a la vigilancia | 42,0 | 34% | 10 (sin detectar: 2%) | 2,11 | 82% | 1,58 |
| Atención habitual | 48,5 | 21% | 11 (sin detectar: 2%) | 1,04 | 60% | 0,99 |
| Experta | 33,3 | 89% | 0 (sin detectar: 2%) | 0,73 | 83% | 1,27 |

## Objetivos de estrellas cumplidos

| Estrategia | controlTransmission | earlyDetection | noClosure |
| --- | --- | --- | --- |
| No hacer nada | 2% | 69% | 100% |
| Todo al máximo | 100% | 96% | 0% |
| Razonable rápida | 81% | 85% | 100% |
| Respuesta tardía | 36% | 70% | 100% |
| Ciega a la vigilancia | 60% | 64% | 100% |
| Atención habitual | 4% | 62% | 100% |
| Experta | 81% | 95% | 100% |

## Vías de adquisición (verdad)

Reparto de las colonizaciones adquiridas en la unidad por vía, y colonizados importados por partida.

| Estrategia | Manos | Entorno | Desagües | Material compartido | Importados / partida |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 87% | 3% | 0% | 10% | 28,4 |
| Todo al máximo | 45% | 0% | 0% | 55% | 3,6 |
| Razonable rápida | 62% | 13% | 0% | 25% | 25,0 |
| Respuesta tardía | 79% | 6% | 0% | 15% | 25,6 |
| Ciega a la vigilancia | 78% | 1% | 0% | 21% | 28,3 |
| Atención habitual | 86% | 3% | 0% | 11% | 28,4 |
| Experta | 63% | 11% | 0% | 26% | 23,5 |

## Comparaciones pareadas (misma semilla)

| Comparación | Gana la primera | Diferencia media de puntuación |
| --- | --- | --- |
| Razonable rápida frente a No hacer nada | 95% | 710 |
| Experta frente a Razonable rápida | 42% | -48 |
| Razonable rápida frente a Respuesta tardía | 84% | 359 |
| Razonable rápida frente a Ciega a la vigilancia | 83% | 292 |
| Razonable rápida frente a Todo al máximo | 96% | 659 |

_Tiempo: 250.8 s en 15 hilos; 2312 ms por partida (incluido el debrief)._
