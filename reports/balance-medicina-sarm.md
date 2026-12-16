# Balance — escenario `medicina-sarm`

Monte Carlo headless con **200 semillas** (1–200) × 7 estrategias, 84 días por partida, con la misión dentro del hospital completo. Generado con `npm run balance -- --n 200`.

> Las tasas principales están calibradas con estudios publicados (ver `reports/calibration.md`); el resto de parámetros epidemiológicos son orientativos (`REF_TODO`). Este informe mide el **equilibrio del juego**, no estima nada del mundo real. Los costes, medidores y puntuación son parámetros de diseño.

## Criterios de SPEC §7

| Criterio | Medida | Resultado |
| --- | --- | --- |
| (a) No hacer nada pierde casi siempre (≤ 1 estrella) | 97% de las semillas (umbral 80%) | ✅ |
| (b) Todo al máximo también sale mal (cese o presupuesto negativo) | 100% de las semillas (umbral 80%) | ✅ |
| (c) La razonable gana con 2–3 estrellas en la mayoría de semillas | 72% con ≥ 2 estrellas (umbral 60%); cesada en 2% (máx. 10%) | ✅ |
| (d) El azar importa, pero no decide | CV de la puntuación 0,53 (mín. 0.05); estrella más frecuente 65% (máx. 95%); razonable con ≥ estrellas que nada en 99% (mín. 90%), con más puntuación en 86% (mín. 70%); diferencia pareada 687,3 (IC 95 % desde 592,6, debe ser > 0) | ✅ |

## Resultado por estrategia

Media y, entre paréntesis, percentiles 10–90 entre semillas.

| Estrategia | Puntuación | Estrellas 0/1/2/3 | Cesado | € gastados | Presupuesto final < 0 |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 587 (486–608) | 97% / 0% / 3% / 1% | 0% | 0 (0–0) | 0% |
| Todo al máximo | 622 (215–1186) | 100% / 0% / 0% / 0% | 100% (confianza 100%, reputación 0%) | 21.346 (18.938–24.416) | 0% |
| Razonable rápida | 1274 (534–2057) | 28% / 0% / 7% / 65% | 2% (confianza 2%, reputación 0%) | 34.651 (24.604–45.642) | 0% |
| Respuesta tardía | 1013 (516–1649) | 56% / 0% / 36% / 8% | 0% | 25.759 (15.534–33.552) | 0% |
| Ciega a la vigilancia | 1271 (536–2103) | 37% / 0% / 52% / 12% | 0% | 20.920 (19.260–22.310) | 0% |
| Atención habitual | 657 (344–1026) | 95% / 0% / 5% / 1% | 0% | 2154 (1408–2964) | 0% |
| Experta | 1318 (553–2256) | 21% / 0% / 3% / 77% | 14% (confianza 14%, reputación 0%) | 45.988 (39.474–52.442) | 0% |

## Salud: la partida frente a su contrafactual (verdad)

Colonizaciones **adquiridas en la unidad** (manos, entorno y desagües), infecciones y muertes atribuibles, frente a la misma semilla sin intervenir. En las partidas con cese, el contrafactual se corta en el mismo día.

| Estrategia | Adquiridas | Contrafactual | Evitadas | Infecciones (cf.) | Muertes atribuibles (cf.) | Días-cama perdidos |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 16,5 (6,0–27,0) | 16,5 (6,0–27,0) | 0,0 | 1,7 (1,7) | 0,13 (0,13) | 0,0 |
| Todo al máximo | 0,3 (0,0–1,0) | 6,1 (1,0–13,0) | 5,8 | 0,2 (0,7) | 0,01 (0,04) | 662,7 |
| Razonable rápida | 6,0 (2,0–12,0) | 16,5 (6,0–27,0) | 10,5 | 1,0 (1,7) | 0,04 (0,13) | 181,4 |
| Respuesta tardía | 9,5 (3,0–17,0) | 16,5 (6,0–27,0) | 7,0 | 1,4 (1,7) | 0,08 (0,13) | 142,5 |
| Ciega a la vigilancia | 7,4 (3,0–13,0) | 16,5 (6,0–27,0) | 9,1 | 1,3 (1,7) | 0,06 (0,13) | 0,0 |
| Atención habitual | 15,7 (6,0–26,0) | 16,5 (6,0–27,0) | 0,8 | 1,7 (1,7) | 0,07 (0,13) | 0,0 |
| Experta | 3,5 (1,0–7,0) | 16,2 (6,0–27,0) | 12,7 | 0,8 (1,7) | 0,03 (0,13) | 336,3 |

## Medidores al final

| Estrategia | Confianza | Moral | Reputación |
| --- | --- | --- | --- |
| No hacer nada | 53 (48–58) | 49 (47–52) | 62 (48–68) |
| Todo al máximo | 0 (0–0) | 25 (13–35) | 72 (70–74) |
| Razonable rápida | 43 (18–63) | 40 (35–45) | 75 (71–79) |
| Respuesta tardía | 50 (31–66) | 39 (35–44) | 74 (67–79) |
| Ciega a la vigilancia | 41 (35–49) | 46 (43–48) | 71 (64–75) |
| Atención habitual | 52 (47–56) | 48 (45–51) | 62 (48–68) |
| Experta | 22 (0–45) | 39 (34–43) | 77 (73–79) |

## Detección y alertas (lo que ve el jugador)

| Estrategia | Portadores reales | Detectados | Día de detección del brote (mediana) | Alertas / partida | Falsas alarmas | SIR conocido final |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 40,3 | 10% | 17 (sin detectar: 12%) | 0,32 | 29% | 0,84 |
| Todo al máximo | 6,3 | 72% | 1 (sin detectar: 2%) | 0,39 | 96% | 3,93 |
| Razonable rápida | 27,6 | 61% | 1 (sin detectar: 1%) | 0,81 | 59% | 1,21 |
| Respuesta tardía | 31,9 | 44% | 19 (sin detectar: 4%) | 1,40 | 48% | 2,04 |
| Ciega a la vigilancia | 30,9 | 16% | 23 (sin detectar: 14%) | 0,68 | 63% | 1,05 |
| Atención habitual | 39,6 | 11% | 16 (sin detectar: 13%) | 0,41 | 25% | 0,92 |
| Experta | 23,9 | 74% | 1 (sin detectar: 0%) | 1,51 | 75% | 2,47 |

## Objetivos de estrellas cumplidos

| Estrategia | controlTransmission | earlyDetection | noClosure |
| --- | --- | --- | --- |
| No hacer nada | 3% | 23% | 100% |
| Todo al máximo | 100% | 98% | 0% |
| Razonable rápida | 72% | 90% | 100% |
| Respuesta tardía | 44% | 23% | 100% |
| Ciega a la vigilancia | 63% | 19% | 100% |
| Atención habitual | 6% | 25% | 100% |
| Experta | 94% | 98% | 100% |

## Vías de adquisición (verdad)

Reparto de las colonizaciones adquiridas en la unidad por vía, y colonizados importados por partida.

| Estrategia | Manos | Entorno | Desagües | Material compartido | Importados / partida |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 93% | 1% | 0% | 6% | 12,5 |
| Todo al máximo | 57% | 2% | 0% | 41% | 2,8 |
| Razonable rápida | 79% | 6% | 0% | 15% | 11,7 |
| Respuesta tardía | 88% | 3% | 0% | 10% | 11,9 |
| Ciega a la vigilancia | 86% | 1% | 0% | 14% | 12,5 |
| Atención habitual | 92% | 2% | 0% | 7% | 12,5 |
| Experta | 70% | 5% | 0% | 25% | 10,8 |

## Comparaciones pareadas (misma semilla)

| Comparación | Gana la primera | Diferencia media de puntuación |
| --- | --- | --- |
| Razonable rápida frente a No hacer nada | 86% | 687 |
| Experta frente a Razonable rápida | 51% | 43 |
| Razonable rápida frente a Respuesta tardía | 72% | 261 |
| Razonable rápida frente a Ciega a la vigilancia | 54% | 3 |
| Razonable rápida frente a Todo al máximo | 91% | 652 |

_Tiempo: 430.3 s en 3 hilos; 812 ms por partida (incluido el debrief)._
