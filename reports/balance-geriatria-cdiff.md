# Balance — escenario `geriatria-cdiff`

Monte Carlo headless con **150 semillas** (1–150) × 7 estrategias, 84 días por partida, con la misión dentro del hospital completo. Generado con `npm run balance -- --n 150`.

> Las tasas principales están calibradas con estudios publicados (ver `reports/calibration.md`); el resto de parámetros epidemiológicos son orientativos (`REF_TODO`). Este informe mide el **equilibrio del juego**, no estima nada del mundo real. Los costes, medidores y puntuación son parámetros de diseño.

## Criterios de SPEC §7

| Criterio | Medida | Resultado |
| --- | --- | --- |
| (a) No hacer nada pierde casi siempre (≤ 1 estrella) | 100% de las semillas (umbral 80%) | ✅ |
| (b) Todo al máximo también sale mal (cese o presupuesto negativo) | 100% de las semillas (umbral 80%) | ✅ |
| (c) La razonable gana con 2–3 estrellas en la mayoría de semillas | 80% con ≥ 2 estrellas (umbral 60%); cesada en 9% (máx. 10%) | ✅ |
| (d) El azar importa, pero no decide | CV de la puntuación 0,25 (mín. 0.05); estrella más frecuente 57% (máx. 95%); razonable con ≥ estrellas que nada en 100% (mín. 90%), con más puntuación en 100% (mín. 70%); diferencia pareada 2642,8 (IC 95 % desde 2525,9, debe ser > 0) | ✅ |

## Resultado por estrategia

Media y, entre paréntesis, percentiles 10–90 entre semillas.

| Estrategia | Puntuación | Estrellas 0/1/2/3 | Cesado | € gastados | Presupuesto final < 0 |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 238 (0–430) | 100% / 0% / 0% / 0% | 81% (confianza 81%, reputación 0%) | 0 (0–0) | 0% |
| Todo al máximo | 870 (372–1455) | 100% / 0% / 0% / 0% | 100% (confianza 100%, reputación 0%) | 11.681 (9370–15.115) | 0% |
| Razonable rápida | 2881 (2023–3823) | 14% / 6% / 57% / 23% | 9% (confianza 9%, reputación 0%) | 38.273 (30.650–46.855) | 0% |
| Respuesta tardía | 1519 (794–2223) | 81% / 2% / 12% / 5% | 47% (confianza 47%, reputación 0%) | 31.537 (23.860–37.685) | 0% |
| Ciega a la vigilancia | 2158 (1284–3085) | 67% / 0% / 23% / 10% | 14% (confianza 14%, reputación 0%) | 19.648 (18.540–20.710) | 0% |
| Atención habitual | 459 (11–871) | 100% / 0% / 0% / 0% | 81% (confianza 81%, reputación 0%) | 4839 (3960–5950) | 0% |
| Experta | 3141 (2306–4105) | 27% / 5% / 46% / 23% | 27% (confianza 27%, reputación 0%) | 42.598 (36.320–48.570) | 0% |

## Salud: la partida frente a su contrafactual (verdad)

Colonizaciones **adquiridas en la unidad** (manos, entorno y desagües), infecciones y muertes atribuibles, frente a la misma semilla sin intervenir. En las partidas con cese, el contrafactual se corta en el mismo día.

| Estrategia | Adquiridas | Contrafactual | Evitadas | Infecciones (cf.) | Muertes atribuibles (cf.) | Días-cama perdidos |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 61,9 (49,0–77,0) | 61,9 (49,0–77,0) | 0,0 | 21,5 (21,5) | 1,20 (1,20) | 0,0 |
| Todo al máximo | 0,3 (0,0–1,0) | 15,1 (6,0–25,0) | 14,8 | 0,9 (4,8) | 0,03 (0,15) | 348,2 |
| Razonable rápida | 23,1 (13,0–34,0) | 72,2 (59,0–86,0) | 49,1 | 10,7 (25,2) | 0,41 (1,47) | 170,0 |
| Respuesta tardía | 40,2 (29,0–51,0) | 68,1 (54,0–83,0) | 27,9 | 16,7 (23,8) | 0,82 (1,33) | 128,1 |
| Ciega a la vigilancia | 40,8 (24,0–55,0) | 71,8 (59,0–86,0) | 31,0 | 13,0 (25,1) | 0,43 (1,45) | 0,0 |
| Atención habitual | 57,8 (45,0–70,0) | 60,8 (48,0–73,0) | 3,0 | 20,1 (21,1) | 0,65 (1,15) | 0,0 |
| Experta | 17,5 (10,0–25,0) | 70,5 (55,0–85,0) | 53,0 | 8,0 (24,5) | 0,29 (1,40) | 199,1 |

## Medidores al final

| Estrategia | Confianza | Moral | Reputación |
| --- | --- | --- | --- |
| No hacer nada | 1 (0–6) | 45 (41–49) | 37 (32–40) |
| Todo al máximo | 0 (0–0) | 36 (28–43) | 63 (55–68) |
| Razonable rápida | 25 (4–48) | 27 (19–35) | 71 (58–77) |
| Respuesta tardía | 7 (0–22) | 26 (16–34) | 55 (45–64) |
| Ciega a la vigilancia | 16 (0–33) | 42 (39–46) | 58 (56–64) |
| Atención habitual | 1 (0–5) | 30 (23–39) | 38 (32–42) |
| Experta | 15 (0–36) | 28 (21–36) | 66 (56–75) |

## Detección y alertas (lo que ve el jugador)

| Estrategia | Portadores reales | Detectados | Día de detección del brote (mediana) | Alertas / partida | Falsas alarmas | SIR conocido final |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 77,9 | 25% | 6 (sin detectar: 0%) | 4,55 | 5% | 7,54 |
| Todo al máximo | 4,4 | 79% | 2 (sin detectar: 3%) | 0,03 | 100% | 7,18 |
| Razonable rápida | 41,0 | 68% | 2 (sin detectar: 0%) | 1,79 | 19% | 7,32 |
| Respuesta tardía | 57,8 | 54% | 6 (sin detectar: 0%) | 3,50 | 10% | 10,10 |
| Ciega a la vigilancia | 60,0 | 28% | 10 (sin detectar: 0%) | 2,63 | 12% | 5,49 |
| Atención habitual | 73,9 | 26% | 6 (sin detectar: 0%) | 4,50 | 6% | 7,52 |
| Experta | 34,9 | 74% | 1 (sin detectar: 0%) | 1,29 | 23% | 7,31 |

## Objetivos de estrellas cumplidos

| Estrategia | controlTransmission | earlyDetection | sustainableCare |
| --- | --- | --- | --- |
| No hacer nada | 0% | 56% | 99% |
| Todo al máximo | 100% | 88% | 0% |
| Razonable rápida | 93% | 82% | 38% |
| Respuesta tardía | 21% | 56% | 51% |
| Ciega a la vigilancia | 34% | 44% | 100% |
| Atención habitual | 0% | 57% | 77% |
| Experta | 99% | 91% | 25% |

## Vías de adquisición (verdad)

Reparto de las colonizaciones adquiridas en la unidad por vía, y colonizados importados por partida.

| Estrategia | Manos | Entorno | Desagües | Material compartido | Importados / partida |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 96% | 3% | 0% | 2% | 10,8 |
| Todo al máximo | 40% | 0% | 0% | 60% | 3,2 |
| Razonable rápida | 90% | 4% | 0% | 6% | 11,7 |
| Respuesta tardía | 94% | 3% | 0% | 3% | 11,0 |
| Ciega a la vigilancia | 96% | 0% | 0% | 4% | 12,3 |
| Atención habitual | 95% | 3% | 0% | 2% | 10,7 |
| Experta | 90% | 3% | 0% | 7% | 11,3 |

## Comparaciones pareadas (misma semilla)

| Comparación | Gana la primera | Diferencia media de puntuación |
| --- | --- | --- |
| Razonable rápida frente a No hacer nada | 100% | 2643 |
| Experta frente a Razonable rápida | 67% | 261 |
| Razonable rápida frente a Respuesta tardía | 95% | 1362 |
| Razonable rápida frente a Ciega a la vigilancia | 85% | 722 |
| Razonable rápida frente a Todo al máximo | 100% | 2011 |

_Tiempo: 395.6 s en 4 hilos; 1318 ms por partida (incluido el debrief)._
