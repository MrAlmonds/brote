# Balance — escenario `geriatria-cdiff`

Monte Carlo headless con **100 semillas** (1–100) × 7 estrategias, 84 días por partida. Generado con `npm run balance -- --n 100`.

> Todos los parámetros epidemiológicos son orientativos (`REF_TODO`): este informe mide el **equilibrio del juego**, no estima nada del mundo real. Los costes, medidores y puntuación son parámetros de diseño.

## Criterios de SPEC §7

| Criterio | Medida | Resultado |
| --- | --- | --- |
| (a) No hacer nada pierde casi siempre (≤ 1 estrella) | 100% de las semillas (umbral 80%) | ✅ |
| (b) Todo al máximo también sale mal (cese o presupuesto negativo) | 100% de las semillas (umbral 80%) | ✅ |
| (c) La razonable gana con 2–3 estrellas en la mayoría de semillas | 95% con ≥ 2 estrellas (umbral 60%); cesada en 3% (máx. 10%) | ✅ |
| (d) El azar importa, pero no decide | CV de la puntuación 0,27 (mín. 0.05); estrella más frecuente 76% (máx. 95%); razonable > nada en 99% de las semillas (mín. 90%) | ✅ |

## Resultado por estrategia

Media y, entre paréntesis, percentiles 10–90 entre semillas.

| Estrategia | Puntuación | Estrellas 0/1/2/3 | Cesado | € gastados | Presupuesto final < 0 |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 428 (302–568) | 100% / 0% / 0% / 0% | 36% (confianza 36%, reputación 0%) | 0 (0–0) | 0% |
| Todo al máximo | 951 (390–1544) | 100% / 0% / 0% / 0% | 100% (confianza 100%, reputación 0%) | 16.184 (14.935–19.130) | 0% |
| Razonable rápida | 2814 (1889–3690) | 5% / 0% / 19% / 76% | 3% (confianza 3%, reputación 0%) | 33.836 (24.055–44.390) | 0% |
| Respuesta tardía | 1944 (1268–2624) | 46% / 0% / 31% / 23% | 3% (confianza 3%, reputación 0%) | 28.529 (22.745–33.590) | 0% |
| Ciega a la vigilancia | 2522 (1475–3573) | 42% / 0% / 32% / 26% | 2% (confianza 2%, reputación 0%) | 16.445 (16.510–16.510) | 0% |
| Atención habitual | 703 (394–1233) | 100% / 0% / 0% / 0% | 30% (confianza 30%, reputación 0%) | 2016 (1190–2790) | 0% |
| Experta | 3221 (2179–4204) | 7% / 0% / 5% / 88% | 7% (confianza 7%, reputación 0%) | 37.722 (31.050–43.200) | 0% |

## Salud: la partida frente a su contrafactual (verdad)

Colonizaciones **adquiridas en la unidad** (manos, entorno y desagües), infecciones y muertes atribuibles, frente a la misma semilla sin intervenir. En las partidas con cese, el contrafactual se corta en el mismo día.

| Estrategia | Adquiridas | Contrafactual | Evitadas | Infecciones (cf.) | Muertes atribuibles (cf.) | Días-cama perdidos |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 61,6 (47,0–77,0) | 61,6 (47,0–77,0) | 0,0 | 20,3 (20,3) | 1,09 (1,09) | 0,0 |
| Todo al máximo | 0,1 (0,0–0,0) | 18,8 (10,0–27,0) | 18,7 | 0,8 (6,1) | 0,07 (0,22) | 566,7 |
| Razonable rápida | 17,0 (8,0–28,0) | 64,1 (52,0–79,0) | 47,1 | 8,9 (21,2) | 0,61 (1,15) | 132,0 |
| Respuesta tardía | 32,2 (21,0–44,0) | 64,1 (52,0–79,0) | 31,9 | 13,1 (21,2) | 0,84 (1,16) | 132,8 |
| Ciega a la vigilancia | 29,8 (17,0–44,0) | 64,0 (52,0–79,0) | 34,2 | 9,2 (21,2) | 0,49 (1,14) | 0,0 |
| Atención habitual | 57,2 (44,0–70,0) | 62,1 (50,0–77,0) | 4,9 | 18,9 (20,5) | 1,09 (1,12) | 0,0 |
| Experta | 10,3 (4,0–19,0) | 63,5 (52,0–79,0) | 53,2 | 5,3 (21,0) | 0,45 (1,15) | 169,0 |

## Medidores al final

| Estrategia | Confianza | Moral | Reputación |
| --- | --- | --- | --- |
| No hacer nada | 9 (0–25) | 49 (44–56) | 48 (48–48) |
| Todo al máximo | 0 (0–0) | 43 (39–47) | 69 (64–70) |
| Razonable rápida | 31 (7–57) | 34 (23–47) | 69 (63–73) |
| Respuesta tardía | 23 (7–42) | 32 (24–44) | 65 (55–71) |
| Ciega a la vigilancia | 28 (15–43) | 47 (41–54) | 61 (58–70) |
| Atención habitual | 11 (0–29) | 39 (29–47) | 48 (48–48) |
| Experta | 22 (4–44) | 35 (24–44) | 68 (60–75) |

## Detección y alertas (lo que ve el jugador)

| Estrategia | Portadores reales | Detectados | Día de detección del brote (mediana) | Alertas / partida | Falsas alarmas | SIR conocido final |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 72,8 | 24% | 7 (sin detectar: 0%) | 4,41 | 3% | 6,71 |
| Todo al máximo | 3,2 | 84% | 2 (sin detectar: 5%) | 0,00 | — | 7,30 |
| Razonable rápida | 29,7 | 68% | 2 (sin detectar: 0%) | 1,26 | 19% | 6,18 |
| Respuesta tardía | 44,5 | 52% | 7 (sin detectar: 0%) | 2,48 | 6% | 8,30 |
| Ciega a la vigilancia | 43,0 | 24% | 10 (sin detectar: 0%) | 1,32 | 11% | 3,94 |
| Atención habitual | 68,8 | 24% | 7 (sin detectar: 0%) | 4,09 | 3% | 6,27 |
| Experta | 23,0 | 76% | 1 (sin detectar: 0%) | 0,54 | 24% | 5,55 |

## Objetivos de estrellas cumplidos

| Estrategia | controlTransmission | earlyDetection | noClosure |
| --- | --- | --- | --- |
| No hacer nada | 0% | 53% | 100% |
| Todo al máximo | 100% | 90% | 0% |
| Razonable rápida | 97% | 80% | 100% |
| Respuesta tardía | 55% | 53% | 100% |
| Ciega a la vigilancia | 58% | 46% | 100% |
| Atención habitual | 0% | 53% | 100% |
| Experta | 99% | 95% | 100% |

## Vías de adquisición (verdad)

Reparto de las colonizaciones adquiridas en la unidad por vía, y colonizados importados por partida.

| Estrategia | Manos | Entorno | Desagües | Importados / partida |
| --- | --- | --- | --- | --- |
| No hacer nada | 97% | 3% | 0% | 13,2 |
| Todo al máximo | 100% | 0% | 0% | 3,1 |
| Razonable rápida | 96% | 4% | 0% | 13,1 |
| Respuesta tardía | 97% | 3% | 0% | 13,2 |
| Ciega a la vigilancia | 100% | 0% | 0% | 13,8 |
| Atención habitual | 97% | 3% | 0% | 13,3 |
| Experta | 97% | 3% | 0% | 12,9 |

## Comparaciones pareadas (misma semilla)

| Comparación | Gana la primera | Diferencia media de puntuación |
| --- | --- | --- |
| Razonable rápida frente a No hacer nada | 99% | 2386 |
| Experta frente a Razonable rápida | 78% | 407 |
| Razonable rápida frente a Respuesta tardía | 91% | 870 |
| Razonable rápida frente a Ciega a la vigilancia | 66% | 292 |
| Razonable rápida frente a Todo al máximo | 100% | 1863 |

_Tiempo: 46.7 s en 15 hilos; 853 ms por partida (incluido el debrief)._
