# Balance — escenario `cirugia-isq`

Monte Carlo headless con **100 semillas** (1–100) × 7 estrategias, 84 días por partida. Generado con `npm run balance -- --n 100`.

> Todos los parámetros epidemiológicos son orientativos (`REF_TODO`): este informe mide el **equilibrio del juego**, no estima nada del mundo real. Los costes, medidores y puntuación son parámetros de diseño.

## Criterios de SPEC §7

| Criterio | Medida | Resultado |
| --- | --- | --- |
| (a) No hacer nada pierde casi siempre (≤ 1 estrella) | 96% de las semillas (umbral 80%) | ✅ |
| (b) Todo al máximo también sale mal (cese o presupuesto negativo) | 100% de las semillas (umbral 80%) | ✅ |
| (c) La razonable gana con 2–3 estrellas en la mayoría de semillas | 79% con ≥ 2 estrellas (umbral 60%); cesada en 1% (máx. 10%) | ✅ |
| (d) El azar importa, pero no decide | CV de la puntuación 0,39 (mín. 0.05); estrella más frecuente 76% (máx. 95%); razonable > nada en 98% de las semillas (mín. 90%) | ✅ |

## Resultado por estrategia

Media y, entre paréntesis, percentiles 10–90 entre semillas.

| Estrategia | Puntuación | Estrellas 0/1/2/3 | Cesado | € gastados | Presupuesto final < 0 |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 542 (454–604) | 96% / 0% / 3% / 1% | 0% | 0 (0–0) | 0% |
| Todo al máximo | 744 (429–1069) | 100% / 0% / 0% / 0% | 100% (confianza 100%, reputación 0%) | 16.761 (14.040–19.822) | 0% |
| Razonable rápida | 1466 (891–2239) | 21% / 0% / 3% / 76% | 1% (confianza 1%, reputación 0%) | 46.198 (38.430–52.978) | 0% |
| Respuesta tardía | 982 (549–1510) | 63% / 0% / 11% / 26% | 0% | 31.819 (27.226–37.354) | 0% |
| Ciega a la vigilancia | 873 (386–1583) | 60% / 0% / 10% / 30% | 25% (confianza 25%, reputación 0%) | 19.405 (17.970–20.570) | 0% |
| Atención habitual | 599 (440–812) | 93% / 0% / 3% / 4% | 1% (confianza 1%, reputación 0%) | 1442 (852–2088) | 0% |
| Experta | 1484 (909–2457) | 20% / 0% / 1% / 79% | 8% (confianza 8%, reputación 0%) | 55.655 (49.744–62.426) | 0% |

## Salud: la partida frente a su contrafactual (verdad)

Colonizaciones **adquiridas en la unidad** (manos, entorno y desagües), infecciones y muertes atribuibles, frente a la misma semilla sin intervenir. En las partidas con cese, el contrafactual se corta en el mismo día.

| Estrategia | Adquiridas | Contrafactual | Evitadas | Infecciones (cf.) | Muertes atribuibles (cf.) | Días-cama perdidos |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 10,8 (5,0–20,0) | 10,8 (5,0–20,0) | 0,0 | 21,2 (21,2) | 0,41 (0,41) | 0,0 |
| Todo al máximo | 0,1 (0,0–0,0) | 4,2 (1,0–8,0) | 4,1 | 2,1 (7,3) | 0,02 (0,07) | 645,6 |
| Razonable rápida | 3,8 (1,0–7,0) | 10,8 (5,0–20,0) | 7,0 | 10,2 (21,2) | 0,12 (0,41) | 256,5 |
| Respuesta tardía | 6,9 (3,0–12,0) | 10,8 (5,0–20,0) | 3,9 | 15,5 (21,2) | 0,25 (0,41) | 186,9 |
| Ciega a la vigilancia | 5,7 (3,0–9,0) | 10,4 (5,0–19,0) | 4,8 | 18,1 (20,5) | 0,19 (0,39) | 0,0 |
| Atención habitual | 10,3 (4,0–18,0) | 10,7 (5,0–20,0) | 0,5 | 21,0 (21,2) | 0,21 (0,41) | 0,0 |
| Experta | 2,8 (1,0–5,0) | 10,7 (5,0–20,0) | 7,9 | 8,9 (21,1) | 0,12 (0,40) | 381,9 |

## Medidores al final

| Estrategia | Confianza | Moral | Reputación |
| --- | --- | --- | --- |
| No hacer nada | 32 (17–45) | 60 (56–64) | 49 (48–48) |
| Todo al máximo | 0 (0–0) | 41 (31–49) | 68 (64–70) |
| Razonable rápida | 35 (20–48) | 47 (41–54) | 68 (63–74) |
| Respuesta tardía | 38 (23–53) | 49 (44–56) | 62 (55–71) |
| Ciega a la vigilancia | 10 (0–23) | 55 (52–60) | 60 (58–60) |
| Atención habitual | 31 (19–43) | 57 (52–63) | 48 (48–48) |
| Experta | 17 (3–33) | 48 (43–53) | 68 (61–73) |

## Detección y alertas (lo que ve el jugador)

| Estrategia | Portadores reales | Detectados | Día de detección del brote (mediana) | Alertas / partida | Falsas alarmas | SIR conocido final |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 41,3 | 28% | 4 (sin detectar: 0%) | 1,96 | 52% | 1,36 |
| Todo al máximo | 4,1 | 91% | 0 (sin detectar: 91%) | 0,17 | 100% | 3,53 |
| Razonable rápida | 31,2 | 87% | 0 (sin detectar: 2%) | 1,53 | 74% | 1,14 |
| Respuesta tardía | 35,1 | 66% | 4 (sin detectar: 1%) | 2,13 | 59% | 1,77 |
| Ciega a la vigilancia | 35,4 | 48% | 4 (sin detectar: 2%) | 3,59 | 77% | 2,11 |
| Atención habitual | 40,8 | 30% | 4 (sin detectar: 0%) | 2,00 | 54% | 1,42 |
| Experta | 28,9 | 92% | 0 (sin detectar: 9%) | 1,24 | 77% | 1,17 |

## Objetivos de estrellas cumplidos

| Estrategia | controlTransmission | earlyDetection | noClosure |
| --- | --- | --- | --- |
| No hacer nada | 4% | 76% | 100% |
| Todo al máximo | 100% | 100% | 0% |
| Razonable rápida | 80% | 95% | 100% |
| Respuesta tardía | 37% | 78% | 100% |
| Ciega a la vigilancia | 54% | 81% | 100% |
| Atención habitual | 7% | 76% | 100% |
| Experta | 87% | 99% | 100% |

## Vías de adquisición (verdad)

Reparto de las colonizaciones adquiridas en la unidad por vía, y colonizados importados por partida.

| Estrategia | Manos | Entorno | Desagües | Importados / partida |
| --- | --- | --- | --- | --- |
| No hacer nada | 88% | 12% | 0% | 30,6 |
| Todo al máximo | 100% | 0% | 0% | 4,0 |
| Razonable rápida | 59% | 41% | 0% | 27,9 |
| Respuesta tardía | 79% | 21% | 0% | 28,5 |
| Ciega a la vigilancia | 79% | 21% | 0% | 29,8 |
| Atención habitual | 87% | 13% | 0% | 30,5 |
| Experta | 77% | 23% | 0% | 26,6 |

## Comparaciones pareadas (misma semilla)

| Comparación | Gana la primera | Diferencia media de puntuación |
| --- | --- | --- |
| Razonable rápida frente a No hacer nada | 98% | 923 |
| Experta frente a Razonable rápida | 55% | 18 |
| Razonable rápida frente a Respuesta tardía | 92% | 484 |
| Razonable rápida frente a Ciega a la vigilancia | 97% | 593 |
| Razonable rápida frente a Todo al máximo | 98% | 722 |

_Tiempo: 93.9 s en 3 hilos; 363 ms por partida (incluido el debrief)._
