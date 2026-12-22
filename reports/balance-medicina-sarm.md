# Balance — escenario `medicina-sarm`

Monte Carlo headless con **150 semillas** (1–150) × 7 estrategias, 84 días por partida, con la misión dentro del hospital completo. Generado con `npm run balance -- --n 150`.

> Las tasas principales están calibradas con estudios publicados (ver `reports/calibration.md`); el resto de parámetros epidemiológicos son orientativos (`REF_TODO`). Este informe mide el **equilibrio del juego**, no estima nada del mundo real. Los costes, medidores y puntuación son parámetros de diseño.

## Criterios de SPEC §7

| Criterio | Medida | Resultado |
| --- | --- | --- |
| (a) No hacer nada pierde casi siempre (≤ 1 estrella) | 98% de las semillas (umbral 80%) | ✅ |
| (b) Todo al máximo también sale mal (cese o presupuesto negativo) | 100% de las semillas (umbral 80%) | ✅ |
| (c) La razonable gana con 2–3 estrellas en la mayoría de semillas | 80% con ≥ 2 estrellas (umbral 60%); cesada en 3% (máx. 10%) | ✅ |
| (d) El azar importa, pero no decide | CV de la puntuación 0,57 (mín. 0.05); estrella más frecuente 43% (máx. 95%); razonable con ≥ estrellas que nada en 100% (mín. 90%), con más puntuación en 98% (mín. 70%); diferencia pareada 1481,5 (IC 95 % desde 1322,7, debe ser > 0) | ✅ |

## Resultado por estrategia

Media y, entre paréntesis, percentiles 10–90 entre semillas.

| Estrategia | Puntuación | Estrellas 0/1/2/3 | Cesado | € gastados | Presupuesto final < 0 |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 251 (115–430) | 98% / 0% / 1% / 1% | 0% | 0 (0–0) | 0% |
| Todo al máximo | 517 (230–875) | 100% / 0% / 0% / 0% | 100% (confianza 100%, reputación 0%) | 14.443 (11.684–17.448) | 0% |
| Razonable rápida | 1733 (556–3149) | 20% / 0% / 11% / 43% | 3% (confianza 3%, reputación 0%) | 34.607 (26.300–43.722) | 0% |
| Respuesta tardía | 1004 (321–1759) | 57% / 7% / 19% / 15% | 1% (confianza 1%, reputación 0%) | 26.883 (16.605–34.044) | 0% |
| Ciega a la vigilancia | 1348 (258–2562) | 28% / 0% / 23% / 40% | 0% | 22.670 (21.060–24.260) | 0% |
| Atención habitual | 380 (0–1032) | 93% / 0% / 5% / 2% | 0% | 4044 (3064–5158) | 0% |
| Experta | 1735 (615–3180) | 18% / 0% / 5% / 67% | 12% (confianza 12%, reputación 0%) | 45.877 (38.818–52.235) | 0% |

## Salud: la partida frente a su contrafactual (verdad)

Colonizaciones **adquiridas en la unidad** (manos, entorno y desagües), infecciones y muertes atribuibles, frente a la misma semilla sin intervenir. En las partidas con cese, el contrafactual se corta en el mismo día.

| Estrategia | Adquiridas | Contrafactual | Evitadas | Infecciones (cf.) | Muertes atribuibles (cf.) | Días-cama perdidos |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 21,5 (7,0–39,0) | 21,5 (7,0–39,0) | 0,0 | 3,6 (3,6) | 0,47 (0,47) | 0,0 |
| Todo al máximo | 0,3 (0,0–1,0) | 3,4 (0,0–7,0) | 3,1 | 0,3 (0,8) | 0,03 (0,09) | 369,0 |
| Razonable rápida | 5,5 (2,0–10,0) | 21,4 (7,0–38,0) | 15,9 | 1,1 (3,6) | 0,05 (0,47) | 180,0 |
| Respuesta tardía | 11,5 (3,0–23,0) | 21,5 (7,0–39,0) | 10,0 | 2,0 (3,6) | 0,23 (0,47) | 158,7 |
| Ciega a la vigilancia | 8,0 (3,0–15,0) | 21,5 (7,0–39,0) | 13,4 | 2,7 (3,6) | 0,11 (0,47) | 0,0 |
| Atención habitual | 21,0 (7,0–39,0) | 21,5 (7,0–39,0) | 0,4 | 3,7 (3,6) | 0,27 (0,47) | 0,0 |
| Experta | 4,1 (1,0–8,0) | 21,1 (7,0–39,0) | 17,1 | 1,0 (3,6) | 0,05 (0,45) | 315,6 |

## Medidores al final

| Estrategia | Confianza | Moral | Reputación |
| --- | --- | --- | --- |
| No hacer nada | 40 (31–49) | 49 (47–52) | 50 (34–66) |
| Todo al máximo | 0 (0–0) | 22 (11–32) | 62 (56–67) |
| Razonable rápida | 41 (17–63) | 39 (34–45) | 75 (69–79) |
| Respuesta tardía | 40 (20–58) | 40 (35–44) | 66 (55–77) |
| Ciega a la vigilancia | 36 (28–46) | 45 (43–49) | 63 (56–70) |
| Atención habitual | 38 (29–48) | 47 (43–51) | 50 (34–66) |
| Experta | 27 (0–51) | 39 (33–45) | 73 (64–79) |

## Detección y alertas (lo que ve el jugador)

| Estrategia | Portadores reales | Detectados | Día de detección del brote (mediana) | Alertas / partida | Falsas alarmas | SIR conocido final |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 42,2 | 11% | 18 (sin detectar: 9%) | 0,59 | 15% | 1,05 |
| Todo al máximo | 5,1 | 77% | 1 (sin detectar: 2%) | 0,41 | 93% | 4,41 |
| Razonable rápida | 24,4 | 60% | 1 (sin detectar: 1%) | 0,96 | 53% | 1,40 |
| Respuesta tardía | 31,0 | 45% | 21 (sin detectar: 7%) | 1,81 | 39% | 2,68 |
| Ciega a la vigilancia | 28,4 | 18% | 22 (sin detectar: 13%) | 0,81 | 60% | 1,26 |
| Atención habitual | 41,8 | 13% | 20 (sin detectar: 7%) | 0,61 | 15% | 1,21 |
| Experta | 21,6 | 73% | 1 (sin detectar: 0%) | 1,81 | 70% | 2,86 |

## Objetivos de estrellas cumplidos

| Estrategia | controlTransmission | earlyDetection | sustainableCare | safeLines |
| --- | --- | --- | --- | --- |
| No hacer nada | 2% | 19% | 100% | 38% |
| Todo al máximo | 100% | 94% | 0% | 96% |
| Razonable rápida | 83% | 86% | 39% | 95% |
| Respuesta tardía | 44% | 19% | 37% | 71% |
| Ciega a la vigilancia | 72% | 19% | 100% | 57% |
| Atención habitual | 7% | 21% | 99% | 39% |
| Experta | 93% | 97% | 11% | 93% |

## Vías de adquisición (verdad)

Reparto de las colonizaciones adquiridas en la unidad por vía, y colonizados importados por partida.

| Estrategia | Manos | Entorno | Desagües | Material compartido | Importados / partida |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 94% | 2% | 0% | 4% | 10,0 |
| Todo al máximo | 74% | 0% | 0% | 26% | 2,8 |
| Razonable rápida | 81% | 5% | 0% | 15% | 9,5 |
| Respuesta tardía | 90% | 3% | 0% | 7% | 9,5 |
| Ciega a la vigilancia | 89% | 1% | 0% | 11% | 10,1 |
| Atención habitual | 94% | 2% | 0% | 4% | 9,9 |
| Experta | 73% | 7% | 0% | 20% | 8,8 |

## Comparaciones pareadas (misma semilla)

| Comparación | Gana la primera | Diferencia media de puntuación |
| --- | --- | --- |
| Razonable rápida frente a No hacer nada | 98% | 1481 |
| Experta frente a Razonable rápida | 51% | 3 |
| Razonable rápida frente a Respuesta tardía | 91% | 728 |
| Razonable rápida frente a Ciega a la vigilancia | 83% | 385 |
| Razonable rápida frente a Todo al máximo | 93% | 1216 |

_Tiempo: 330.0 s en 4 hilos; 1097 ms por partida (incluido el debrief)._
