# Balance — escenario `cirugia-isq`

Monte Carlo headless con **100 semillas** (1–100) × 7 estrategias, 84 días por partida. Generado con `npm run balance -- --n 100`.

> Todos los parámetros epidemiológicos son orientativos (`REF_TODO`): este informe mide el **equilibrio del juego**, no estima nada del mundo real. Los costes, medidores y puntuación son parámetros de diseño.

## Criterios de SPEC §7

| Criterio | Medida | Resultado |
| --- | --- | --- |
| (a) No hacer nada pierde casi siempre (≤ 1 estrella) | 95% de las semillas (umbral 80%) | ✅ |
| (b) Todo al máximo también sale mal (cese o presupuesto negativo) | 100% de las semillas (umbral 80%) | ✅ |
| (c) La razonable gana con 2–3 estrellas en la mayoría de semillas | 88% con ≥ 2 estrellas (umbral 60%); cesada en 0% (máx. 10%) | ✅ |
| (d) El azar importa, pero no decide | CV de la puntuación 0,33 (mín. 0.05); estrella más frecuente 82% (máx. 95%); razonable > nada en 100% de las semillas (mín. 90%) | ✅ |

## Resultado por estrategia

Media y, entre paréntesis, percentiles 10–90 entre semillas.

| Estrategia | Puntuación | Estrellas 0/1/2/3 | Cesado | € gastados | Presupuesto final < 0 |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 547 (442–604) | 95% / 0% / 1% / 4% | 0% | 0 (0–0) | 0% |
| Todo al máximo | 703 (432–1028) | 100% / 0% / 0% / 0% | 100% (confianza 100%, reputación 0%) | 16.095 (13.836–18.380) | 0% |
| Razonable rápida | 1503 (859–2137) | 12% / 0% / 6% / 82% | 0% | 43.151 (36.478–50.824) | 0% |
| Respuesta tardía | 1028 (625–1512) | 48% / 0% / 8% / 44% | 0% | 29.527 (24.392–35.100) | 0% |
| Ciega a la vigilancia | 953 (457–1474) | 37% / 0% / 18% / 45% | 16% (confianza 16%, reputación 0%) | 18.615 (17.470–19.470) | 0% |
| Atención habitual | 624 (458–841) | 91% / 0% / 2% / 7% | 0% | 535 (240–904) | 0% |
| Experta | 1500 (821–2286) | 22% / 0% / 1% / 77% | 8% (confianza 8%, reputación 0%) | 48.850 (42.242–55.920) | 0% |

## Salud: la partida frente a su contrafactual (verdad)

Colonizaciones **adquiridas en la unidad** (manos, entorno y desagües), infecciones y muertes atribuibles, frente a la misma semilla sin intervenir. En las partidas con cese, el contrafactual se corta en el mismo día.

| Estrategia | Adquiridas | Contrafactual | Evitadas | Infecciones (cf.) | Muertes atribuibles (cf.) | Días-cama perdidos |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 10,3 (5,0–17,0) | 10,3 (5,0–17,0) | 0,0 | 21,3 (21,3) | 0,38 (0,38) | 0,0 |
| Todo al máximo | 0,1 (0,0–1,0) | 3,8 (1,0–7,0) | 3,7 | 2,1 (7,0) | 0,03 (0,09) | 646,3 |
| Razonable rápida | 2,8 (1,0–5,0) | 10,3 (5,0–17,0) | 7,5 | 9,9 (21,3) | 0,25 (0,38) | 261,4 |
| Respuesta tardía | 5,9 (3,0–10,0) | 10,3 (5,0–17,0) | 4,4 | 15,3 (21,3) | 0,31 (0,38) | 187,3 |
| Ciega a la vigilancia | 4,4 (2,0–8,0) | 10,1 (5,0–16,0) | 5,7 | 17,6 (20,7) | 0,34 (0,36) | 0,0 |
| Atención habitual | 9,4 (4,0–15,0) | 10,3 (5,0–17,0) | 0,9 | 20,8 (21,3) | 0,38 (0,38) | 0,0 |
| Experta | 2,5 (0,0–5,0) | 10,2 (5,0–16,0) | 7,8 | 8,8 (21,1) | 0,24 (0,37) | 371,4 |

## Medidores al final

| Estrategia | Confianza | Moral | Reputación |
| --- | --- | --- | --- |
| No hacer nada | 33 (19–45) | 60 (56–64) | 49 (48–48) |
| Todo al máximo | 0 (0–0) | 41 (31–49) | 68 (64–70) |
| Razonable rápida | 35 (20–51) | 47 (41–54) | 68 (60–74) |
| Respuesta tardía | 41 (29–55) | 48 (42–54) | 59 (52–69) |
| Ciega a la vigilancia | 14 (0–28) | 56 (52–60) | 60 (58–60) |
| Atención habitual | 33 (21–44) | 57 (52–62) | 49 (48–48) |
| Experta | 20 (5–39) | 48 (43–54) | 68 (63–73) |

## Detección y alertas (lo que ve el jugador)

| Estrategia | Portadores reales | Detectados | Día de detección del brote (mediana) | Alertas / partida | Falsas alarmas | SIR conocido final |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 40,9 | 28% | 3 (sin detectar: 1%) | 1,75 | 51% | 1,27 |
| Todo al máximo | 4,1 | 92% | 0 (sin detectar: 90%) | 0,15 | 100% | 3,69 |
| Razonable rápida | 30,3 | 87% | 0 (sin detectar: 9%) | 1,03 | 78% | 1,06 |
| Respuesta tardía | 34,3 | 67% | 3 (sin detectar: 1%) | 1,80 | 63% | 1,69 |
| Ciega a la vigilancia | 34,4 | 46% | 3 (sin detectar: 5%) | 2,95 | 83% | 1,93 |
| Atención habitual | 40,0 | 29% | 3 (sin detectar: 1%) | 1,67 | 55% | 1,24 |
| Experta | 28,6 | 92% | 0 (sin detectar: 16%) | 1,01 | 83% | 1,16 |

## Objetivos de estrellas cumplidos

| Estrategia | controlTransmission | earlyDetection | noClosure |
| --- | --- | --- | --- |
| No hacer nada | 5% | 78% | 100% |
| Todo al máximo | 100% | 100% | 0% |
| Razonable rápida | 88% | 93% | 100% |
| Respuesta tardía | 52% | 81% | 100% |
| Ciega a la vigilancia | 71% | 75% | 100% |
| Atención habitual | 9% | 75% | 100% |
| Experta | 86% | 99% | 100% |

## Vías de adquisición (verdad)

Reparto de las colonizaciones adquiridas en la unidad por vía, y colonizados importados por partida.

| Estrategia | Manos | Entorno | Desagües | Importados / partida |
| --- | --- | --- | --- | --- |
| No hacer nada | 98% | 2% | 0% | 30,6 |
| Todo al máximo | 100% | 0% | 0% | 4,0 |
| Razonable rápida | 77% | 23% | 0% | 27,9 |
| Respuesta tardía | 92% | 8% | 0% | 28,6 |
| Ciega a la vigilancia | 98% | 2% | 0% | 30,0 |
| Atención habitual | 97% | 3% | 0% | 30,6 |
| Experta | 76% | 24% | 0% | 26,7 |

## Comparaciones pareadas (misma semilla)

| Comparación | Gana la primera | Diferencia media de puntuación |
| --- | --- | --- |
| Razonable rápida frente a No hacer nada | 100% | 956 |
| Experta frente a Razonable rápida | 53% | -3 |
| Razonable rápida frente a Respuesta tardía | 91% | 474 |
| Razonable rápida frente a Ciega a la vigilancia | 96% | 550 |
| Razonable rápida frente a Todo al máximo | 96% | 800 |

_Tiempo: 46.0 s en 15 hilos; 837 ms por partida (incluido el debrief)._
