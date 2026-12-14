# Balance — escenario `geriatria-cdiff`

Monte Carlo headless con **100 semillas** (1–100) × 7 estrategias, 84 días por partida. Generado con `npm run balance -- --n 100`.

> Todos los parámetros epidemiológicos son orientativos (`REF_TODO`): este informe mide el **equilibrio del juego**, no estima nada del mundo real. Los costes, medidores y puntuación son parámetros de diseño.

## Criterios de SPEC §7

| Criterio | Medida | Resultado |
| --- | --- | --- |
| (a) No hacer nada pierde casi siempre (≤ 1 estrella) | 100% de las semillas (umbral 80%) | ✅ |
| (b) Todo al máximo también sale mal (cese o presupuesto negativo) | 100% de las semillas (umbral 80%) | ✅ |
| (c) La razonable gana con 2–3 estrellas en la mayoría de semillas | 95% con ≥ 2 estrellas (umbral 60%); cesada en 4% (máx. 10%) | ✅ |
| (d) El azar importa, pero no decide | CV de la puntuación 0,23 (mín. 0.05); estrella más frecuente 79% (máx. 95%); razonable > nada en 100% de las semillas (mín. 90%) | ✅ |

## Resultado por estrategia

Media y, entre paréntesis, percentiles 10–90 entre semillas.

| Estrategia | Puntuación | Estrellas 0/1/2/3 | Cesado | € gastados | Presupuesto final < 0 |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 417 (216–569) | 100% / 0% / 0% / 0% | 32% (confianza 32%, reputación 0%) | 0 (0–0) | 0% |
| Todo al máximo | 972 (390–1534) | 100% / 0% / 0% / 0% | 100% (confianza 100%, reputación 0%) | 16.629 (15.115–19.425) | 0% |
| Razonable rápida | 2884 (2004–3696) | 5% / 0% / 16% / 79% | 4% (confianza 4%, reputación 0%) | 36.142 (26.640–45.240) | 0% |
| Respuesta tardía | 1968 (1381–2513) | 54% / 0% / 27% / 19% | 4% (confianza 4%, reputación 0%) | 29.592 (23.240–34.790) | 0% |
| Ciega a la vigilancia | 2451 (1289–3582) | 49% / 0% / 29% / 22% | 6% (confianza 6%, reputación 0%) | 18.719 (18.010–19.510) | 0% |
| Atención habitual | 735 (311–1333) | 99% / 0% / 1% / 0% | 30% (confianza 30%, reputación 0%) | 4699 (3440–5780) | 0% |
| Experta | 3182 (2276–4149) | 8% / 0% / 6% / 86% | 8% (confianza 8%, reputación 0%) | 39.991 (33.080–47.395) | 0% |

## Salud: la partida frente a su contrafactual (verdad)

Colonizaciones **adquiridas en la unidad** (manos, entorno y desagües), infecciones y muertes atribuibles, frente a la misma semilla sin intervenir. En las partidas con cese, el contrafactual se corta en el mismo día.

| Estrategia | Adquiridas | Contrafactual | Evitadas | Infecciones (cf.) | Muertes atribuibles (cf.) | Días-cama perdidos |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 62,7 (50,0–77,0) | 62,7 (50,0–77,0) | 0,0 | 20,4 (20,4) | 1,19 (1,19) | 0,0 |
| Todo al máximo | 0,1 (0,0–0,0) | 19,2 (10,0–29,0) | 19,1 | 0,8 (6,1) | 0,05 (0,22) | 563,5 |
| Razonable rápida | 16,6 (9,0–25,0) | 64,6 (50,0–80,0) | 48,0 | 8,5 (21,0) | 0,34 (1,22) | 130,8 |
| Respuesta tardía | 32,3 (21,0–43,0) | 64,5 (51,0–79,0) | 32,2 | 12,9 (21,0) | 0,66 (1,23) | 135,2 |
| Ciega a la vigilancia | 31,2 (18,0–48,0) | 64,4 (51,0–80,0) | 33,2 | 9,6 (21,0) | 0,33 (1,22) | 0,0 |
| Atención habitual | 56,9 (42,0–71,0) | 61,8 (47,0–75,0) | 4,9 | 18,7 (20,1) | 0,64 (1,18) | 0,0 |
| Experta | 11,1 (5,0–16,0) | 63,7 (50,0–80,0) | 52,6 | 5,4 (20,8) | 0,28 (1,21) | 166,5 |

## Medidores al final

| Estrategia | Confianza | Moral | Reputación |
| --- | --- | --- | --- |
| No hacer nada | 10 (0–28) | 49 (44–57) | 48 (48–48) |
| Todo al máximo | 0 (0–0) | 43 (39–47) | 69 (64–70) |
| Razonable rápida | 31 (8–54) | 34 (24–45) | 69 (64–73) |
| Respuesta tardía | 22 (6–38) | 32 (24–40) | 64 (55–71) |
| Ciega a la vigilancia | 25 (7–41) | 47 (41–54) | 61 (58–70) |
| Atención habitual | 10 (0–25) | 38 (28–49) | 48 (48–48) |
| Experta | 22 (2–40) | 34 (26–44) | 69 (60–75) |

## Detección y alertas (lo que ve el jugador)

| Estrategia | Portadores reales | Detectados | Día de detección del brote (mediana) | Alertas / partida | Falsas alarmas | SIR conocido final |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 73,8 | 23% | 7 (sin detectar: 0%) | 4,37 | 3% | 6,60 |
| Todo al máximo | 3,2 | 85% | 1 (sin detectar: 2%) | 0,01 | 100% | 7,16 |
| Razonable rápida | 29,5 | 67% | 2 (sin detectar: 0%) | 1,36 | 20% | 5,79 |
| Respuesta tardía | 44,5 | 51% | 7 (sin detectar: 0%) | 2,53 | 8% | 8,14 |
| Ciega a la vigilancia | 44,4 | 26% | 9 (sin detectar: 0%) | 1,72 | 8% | 4,37 |
| Atención habitual | 68,2 | 25% | 7 (sin detectar: 0%) | 4,38 | 3% | 6,48 |
| Experta | 23,9 | 76% | 1 (sin detectar: 0%) | 0,60 | 28% | 5,71 |

## Objetivos de estrellas cumplidos

| Estrategia | controlTransmission | earlyDetection | noClosure |
| --- | --- | --- | --- |
| No hacer nada | 0% | 53% | 100% |
| Todo al máximo | 100% | 91% | 0% |
| Razonable rápida | 99% | 83% | 100% |
| Respuesta tardía | 47% | 53% | 100% |
| Ciega a la vigilancia | 51% | 46% | 100% |
| Atención habitual | 1% | 53% | 100% |
| Experta | 100% | 94% | 100% |

## Vías de adquisición (verdad)

Reparto de las colonizaciones adquiridas en la unidad por vía, y colonizados importados por partida.

| Estrategia | Manos | Entorno | Desagües | Importados / partida |
| --- | --- | --- | --- | --- |
| No hacer nada | 98% | 2% | 0% | 13,3 |
| Todo al máximo | 100% | 0% | 0% | 3,1 |
| Razonable rápida | 96% | 4% | 0% | 13,2 |
| Respuesta tardía | 97% | 3% | 0% | 13,2 |
| Ciega a la vigilancia | 100% | 0% | 0% | 13,8 |
| Atención habitual | 98% | 2% | 0% | 13,1 |
| Experta | 96% | 4% | 0% | 13,0 |

## Comparaciones pareadas (misma semilla)

| Comparación | Gana la primera | Diferencia media de puntuación |
| --- | --- | --- |
| Razonable rápida frente a No hacer nada | 100% | 2467 |
| Experta frente a Razonable rápida | 72% | 298 |
| Razonable rápida frente a Respuesta tardía | 97% | 916 |
| Razonable rápida frente a Ciega a la vigilancia | 73% | 433 |
| Razonable rápida frente a Todo al máximo | 100% | 1912 |

_Tiempo: 100.2 s en 3 hilos; 375 ms por partida (incluido el debrief)._
