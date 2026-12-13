# Balance — escenario `uci-kpc`

Monte Carlo headless con **500 semillas** (1–500) × 7 estrategias, 84 días por partida. Generado con `npm run balance -- --n 500`.

> Todos los parámetros epidemiológicos son orientativos (`REF_TODO`): este informe mide el **equilibrio del juego**, no estima nada del mundo real. Los costes, medidores y puntuación son parámetros de diseño.

## Criterios de SPEC §7

| Criterio | Medida | Resultado |
| --- | --- | --- |
| (a) No hacer nada pierde casi siempre (≤ 1 estrella) | 94% de las semillas (umbral 80%) | ✅ |
| (b) Todo al máximo también sale mal (cese o presupuesto negativo) | 100% de las semillas (umbral 80%) | ✅ |
| (c) La razonable gana con 2–3 estrellas en la mayoría de semillas | 80% con ≥ 2 estrellas (umbral 60%); cesada en 0% (máx. 10%) | ✅ |
| (d) El azar importa, pero no decide | CV de la puntuación 0,47 (mín. 0.05); estrella más frecuente 68% (máx. 95%); razonable > nada en 85% de las semillas (mín. 90%) | ❌ |

## Resultado por estrategia

Media y, entre paréntesis, percentiles 10–90 entre semillas.

| Estrategia | Puntuación | Estrellas 0/1/2/3 | Cesado | € gastados | Presupuesto final < 0 |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 536 (368–625) | 94% / 0% / 6% / 0% | 0% | 0 (0–0) | 0% |
| Todo al máximo | 69 (0–246) | 100% / 0% / 0% / 0% | 100% (confianza 100%, reputación 0%) | 17.745 (16.430–18.720) | 100% |
| Razonable rápida | 1180 (558–1952) | 20% / 0% / 12% / 68% | 0% | 16.889 (10.600–23.530) | 0% |
| Respuesta tardía | 812 (476–1313) | 72% / 0% / 23% / 5% | 0% | 14.399 (8370–19.790) | 0% |
| Ciega a la vigilancia | 1126 (519–1898) | 20% / 0% / 63% / 17% | 0% | 20.806 (19.350–21.350) | 0% |
| Atención habitual | 683 (481–980) | 86% / 0% / 11% / 3% | 0% | 657 (60–1420) | 0% |
| Experta | 1258 (564–2057) | 11% / 0% / 8% / 81% | 0% | 22.840 (18.780–27.450) | 0% |

## Salud: la partida frente a su contrafactual (verdad)

Colonizaciones **adquiridas en la unidad** (manos, entorno y desagües), infecciones y muertes atribuibles, frente a la misma semilla sin intervenir. En las partidas con cese, el contrafactual se corta en el mismo día.

| Estrategia | Adquiridas | Contrafactual | Evitadas | Infecciones (cf.) | Muertes atribuibles (cf.) | Días-cama perdidos |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 19,6 (4,0–37,0) | 19,6 (4,0–37,0) | 0,0 | 3,6 (3,6) | 0,66 (0,66) | 0,0 |
| Todo al máximo | 0,1 (0,0–1,0) | 4,0 (1,0–9,0) | 3,9 | 0,4 (1,0) | 0,00 (0,02) | 169,6 |
| Razonable rápida | 5,6 (0,0–13,0) | 19,6 (4,0–37,0) | 14,0 | 1,6 (3,6) | 0,34 (0,66) | 0,1 |
| Respuesta tardía | 12,9 (3,0–25,0) | 19,6 (4,0–37,0) | 6,7 | 2,6 (3,6) | 0,52 (0,66) | 0,5 |
| Ciega a la vigilancia | 6,4 (1,0–14,0) | 19,6 (4,0–37,0) | 13,2 | 1,4 (3,6) | 0,28 (0,66) | 0,0 |
| Atención habitual | 16,6 (3,0–31,0) | 19,6 (4,0–37,0) | 3,0 | 3,1 (3,6) | 0,61 (0,66) | 0,0 |
| Experta | 3,7 (0,0–9,0) | 19,6 (4,0–37,0) | 15,9 | 1,1 (3,6) | 0,23 (0,66) | 1,4 |

## Medidores al final

| Estrategia | Confianza | Moral | Reputación |
| --- | --- | --- | --- |
| No hacer nada | 47 (35–57) | 68 (67–69) | 59 (48–70) |
| Todo al máximo | 0 (0–0) | 46 (42–50) | 70 (70–70) |
| Razonable rápida | 61 (52–70) | 63 (60–66) | 71 (63–76) |
| Respuesta tardía | 62 (52–72) | 62 (59–66) | 69 (60–75) |
| Ciega a la vigilancia | 41 (31–47) | 64 (63–65) | 69 (60–72) |
| Atención habitual | 48 (36–58) | 67 (64–69) | 60 (48–70) |
| Experta | 59 (47–71) | 62 (60–65) | 72 (66–75) |

## Detección y alertas (lo que ve el jugador)

| Estrategia | Portadores reales | Detectados | Día de detección del brote (mediana) | Alertas / partida | Falsas alarmas | SIR conocido final |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 22,4 | 20% | 9 (sin detectar: 6%) | 0,70 | 1% | 2,42 |
| Todo al máximo | 1,4 | 91% | 2 (sin detectar: 0%) | 0,03 | 53% | 2,26 |
| Razonable rápida | 8,5 | 54% | 1 (sin detectar: 2%) | 0,36 | 14% | 1,49 |
| Respuesta tardía | 15,8 | 41% | 9 (sin detectar: 6%) | 1,12 | 4% | 3,40 |
| Ciega a la vigilancia | 9,4 | 24% | 9 (sin detectar: 20%) | 0,21 | 9% | 1,17 |
| Atención habitual | 19,5 | 21% | 9 (sin detectar: 6%) | 0,60 | 2% | 2,12 |
| Experta | 6,6 | 69% | 1 (sin detectar: 0%) | 0,51 | 22% | 2,11 |

## Objetivos de estrellas cumplidos

| Estrategia | controlTransmission | earlyDetection | noClosure |
| --- | --- | --- | --- |
| No hacer nada | 6% | 28% | 100% |
| Todo al máximo | 100% | 90% | 0% |
| Razonable rápida | 80% | 84% | 100% |
| Respuesta tardía | 28% | 28% | 100% |
| Ciega a la vigilancia | 80% | 24% | 100% |
| Atención habitual | 14% | 27% | 100% |
| Experta | 89% | 92% | 100% |

## Vías de adquisición (verdad)

Reparto de las colonizaciones adquiridas en la unidad por vía, y colonizados importados por partida.

| Estrategia | Manos | Entorno | Desagües | Importados / partida |
| --- | --- | --- | --- | --- |
| No hacer nada | 78% | 4% | 18% | 3,0 |
| Todo al máximo | 92% | 5% | 3% | 1,3 |
| Razonable rápida | 70% | 7% | 22% | 3,0 |
| Respuesta tardía | 71% | 6% | 23% | 3,0 |
| Ciega a la vigilancia | 67% | 1% | 31% | 3,0 |
| Atención habitual | 76% | 4% | 20% | 3,0 |
| Experta | 69% | 8% | 24% | 3,0 |

## Comparaciones pareadas (misma semilla)

| Comparación | Gana la primera | Diferencia media de puntuación |
| --- | --- | --- |
| Razonable rápida frente a No hacer nada | 85% | 643 |
| Experta frente a Razonable rápida | 53% | 78 |
| Razonable rápida frente a Respuesta tardía | 83% | 367 |
| Razonable rápida frente a Ciega a la vigilancia | 66% | 54 |
| Razonable rápida frente a Todo al máximo | 99% | 1110 |

_Tiempo: 281.1 s en 15 hilos; 988 ms por partida (incluido el debrief)._
