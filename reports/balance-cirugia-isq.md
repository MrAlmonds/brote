# Balance — escenario `cirugia-isq`

Monte Carlo headless con **200 semillas** (1–200) × 7 estrategias, 84 días por partida, con la misión dentro del hospital completo. Generado con `npm run balance -- --n 200`.

> Las tasas principales están calibradas con estudios publicados (ver `reports/calibration.md`); el resto de parámetros epidemiológicos son orientativos (`REF_TODO`). Este informe mide el **equilibrio del juego**, no estima nada del mundo real. Los costes, medidores y puntuación son parámetros de diseño.

## Criterios de SPEC §7

| Criterio | Medida | Resultado |
| --- | --- | --- |
| (a) No hacer nada pierde casi siempre (≤ 1 estrella) | 100% de las semillas (umbral 80%) | ✅ |
| (b) Todo al máximo también sale mal (cese o presupuesto negativo) | 100% de las semillas (umbral 80%) | ✅ |
| (c) La razonable gana con 2–3 estrellas en la mayoría de semillas | 78% con ≥ 2 estrellas (umbral 60%); cesada en 0% (máx. 10%) | ✅ |
| (d) El azar importa, pero no decide | CV de la puntuación 0,37 (mín. 0.05); estrella más frecuente 65% (máx. 95%); razonable con ≥ estrellas que nada en 100% (mín. 90%), con más puntuación en 96% (mín. 70%); diferencia pareada 764,6 (IC 95 % desde 693,6, debe ser > 0) | ✅ |

## Resultado por estrategia

Media y, entre paréntesis, percentiles 10–90 entre semillas.

| Estrategia | Puntuación | Estrellas 0/1/2/3 | Cesado | € gastados | Presupuesto final < 0 |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 573 (473–606) | 100% / 0% / 0% / 0% | 0% | 0 (0–0) | 0% |
| Todo al máximo | 615 (356–971) | 100% / 0% / 0% / 0% | 100% (confianza 100%, reputación 0%) | 17.268 (15.020–20.330) | 0% |
| Razonable rápida | 1338 (771–2004) | 23% / 0% / 13% / 65% | 0% | 48.827 (40.946–57.184) | 0% |
| Respuesta tardía | 946 (527–1477) | 70% / 0% / 13% / 18% | 0% | 34.534 (28.336–40.768) | 0% |
| Ciega a la vigilancia | 967 (481–1546) | 56% / 0% / 14% / 30% | 6% (confianza 6%, reputación 0%) | 19.685 (18.170–20.570) | 0% |
| Atención habitual | 635 (455–864) | 98% / 0% / 1% / 2% | 0% | 1276 (764–1872) | 0% |
| Experta | 1329 (721–1957) | 20% / 0% / 6% / 75% | 6% (confianza 6%, reputación 0%) | 59.402 (52.722–66.506) | 0% |

## Salud: la partida frente a su contrafactual (verdad)

Colonizaciones **adquiridas en la unidad** (manos, entorno y desagües), infecciones y muertes atribuibles, frente a la misma semilla sin intervenir. En las partidas con cese, el contrafactual se corta en el mismo día.

| Estrategia | Adquiridas | Contrafactual | Evitadas | Infecciones (cf.) | Muertes atribuibles (cf.) | Días-cama perdidos |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 14,5 (8,0–23,0) | 14,5 (8,0–23,0) | 0,0 | 16,2 (16,2) | 0,19 (0,19) | 0,0 |
| Todo al máximo | 0,2 (0,0–1,0) | 4,9 (1,0–10,0) | 4,7 | 1,3 (4,6) | 0,00 (0,03) | 646,8 |
| Razonable rápida | 5,1 (2,0–9,0) | 14,5 (8,0–23,0) | 9,4 | 7,5 (16,2) | 0,06 (0,19) | 323,4 |
| Respuesta tardía | 9,2 (4,0–16,0) | 14,5 (8,0–23,0) | 5,2 | 11,4 (16,2) | 0,13 (0,19) | 227,8 |
| Ciega a la vigilancia | 7,7 (4,0–12,0) | 14,3 (8,0–23,0) | 6,6 | 13,5 (16,1) | 0,11 (0,19) | 0,0 |
| Atención habitual | 13,5 (6,0–21,0) | 14,5 (8,0–23,0) | 0,9 | 16,0 (16,2) | 0,11 (0,19) | 0,0 |
| Experta | 4,3 (1,0–7,0) | 14,4 (7,0–23,0) | 10,1 | 6,7 (16,1) | 0,06 (0,18) | 415,2 |

## Medidores al final

| Estrategia | Confianza | Moral | Reputación |
| --- | --- | --- | --- |
| No hacer nada | 39 (28–48) | 57 (55–60) | 50 (48–58) |
| Todo al máximo | 0 (0–0) | 38 (29–45) | 69 (64–70) |
| Razonable rápida | 33 (20–48) | 45 (40–50) | 69 (63–75) |
| Respuesta tardía | 38 (26–51) | 46 (41–51) | 65 (55–73) |
| Ciega a la vigilancia | 18 (3–32) | 53 (51–57) | 61 (58–66) |
| Atención habitual | 38 (28–47) | 55 (51–59) | 50 (48–58) |
| Experta | 18 (3–33) | 46 (41–50) | 69 (63–75) |

## Detección y alertas (lo que ve el jugador)

| Estrategia | Portadores reales | Detectados | Día de detección del brote (mediana) | Alertas / partida | Falsas alarmas | SIR conocido final |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 51,1 | 20% | 11 (sin detectar: 1%) | 1,11 | 54% | 1,03 |
| Todo al máximo | 5,1 | 86% | 0 (sin detectar: 88%) | 0,07 | 93% | 2,69 |
| Razonable rápida | 35,7 | 82% | 0 (sin detectar: 3%) | 0,94 | 77% | 1,01 |
| Respuesta tardía | 41,6 | 60% | 11 (sin detectar: 0%) | 1,46 | 58% | 1,58 |
| Ciega a la vigilancia | 43,7 | 35% | 9 (sin detectar: 1%) | 2,44 | 75% | 1,70 |
| Atención habitual | 50,0 | 20% | 9 (sin detectar: 2%) | 1,28 | 58% | 1,05 |
| Experta | 33,0 | 89% | 0 (sin detectar: 6%) | 0,77 | 84% | 1,23 |

## Objetivos de estrellas cumplidos

| Estrategia | controlTransmission | earlyDetection | noClosure |
| --- | --- | --- | --- |
| No hacer nada | 0% | 59% | 100% |
| Todo al máximo | 100% | 95% | 0% |
| Razonable rápida | 78% | 84% | 100% |
| Respuesta tardía | 30% | 60% | 100% |
| Ciega a la vigilancia | 46% | 68% | 100% |
| Atención habitual | 3% | 62% | 100% |
| Experta | 85% | 94% | 100% |

## Vías de adquisición (verdad)

Reparto de las colonizaciones adquiridas en la unidad por vía, y colonizados importados por partida.

| Estrategia | Manos | Entorno | Desagües | Material compartido | Importados / partida |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 79% | 12% | 0% | 9% | 28,2 |
| Todo al máximo | 38% | 3% | 0% | 59% | 3,6 |
| Razonable rápida | 50% | 29% | 0% | 21% | 24,9 |
| Respuesta tardía | 70% | 18% | 0% | 13% | 25,5 |
| Ciega a la vigilancia | 66% | 17% | 0% | 17% | 28,1 |
| Atención habitual | 78% | 13% | 0% | 10% | 28,3 |
| Experta | 58% | 17% | 0% | 25% | 23,5 |

## Comparaciones pareadas (misma semilla)

| Comparación | Gana la primera | Diferencia media de puntuación |
| --- | --- | --- |
| Razonable rápida frente a No hacer nada | 96% | 765 |
| Experta frente a Razonable rápida | 48% | -9 |
| Razonable rápida frente a Respuesta tardía | 87% | 392 |
| Razonable rápida frente a Ciega a la vigilancia | 87% | 371 |
| Razonable rápida frente a Todo al máximo | 97% | 723 |

_Tiempo: 268.0 s en 15 hilos; 2474 ms por partida (incluido el debrief)._
