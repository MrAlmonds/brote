# Balance — escenario `cirugia-isq`

Monte Carlo headless con **200 semillas** (1–200) × 7 estrategias, 84 días por partida, con la misión dentro del hospital completo. Generado con `npm run balance -- --n 200`.

> Las tasas principales están calibradas con estudios publicados (ver `reports/calibration.md`); el resto de parámetros epidemiológicos son orientativos (`REF_TODO`). Este informe mide el **equilibrio del juego**, no estima nada del mundo real. Los costes, medidores y puntuación son parámetros de diseño.

## Criterios de SPEC §7

| Criterio | Medida | Resultado |
| --- | --- | --- |
| (a) No hacer nada pierde casi siempre (≤ 1 estrella) | 100% de las semillas (umbral 80%) | ✅ |
| (b) Todo al máximo también sale mal (cese o presupuesto negativo) | 100% de las semillas (umbral 80%) | ✅ |
| (c) La razonable gana con 2–3 estrellas en la mayoría de semillas | 78% con ≥ 2 estrellas (umbral 60%); cesada en 0% (máx. 10%) | ✅ |
| (d) El azar importa, pero no decide | CV de la puntuación 0,35 (mín. 0.05); estrella más frecuente 66% (máx. 95%); razonable con ≥ estrellas que nada en 100% (mín. 90%), con más puntuación en 96% (mín. 70%); diferencia pareada 847,5 (IC 95 % desde 776,1, debe ser > 0) | ✅ |

## Resultado por estrategia

Media y, entre paréntesis, percentiles 10–90 entre semillas.

| Estrategia | Puntuación | Estrellas 0/1/2/3 | Cesado | € gastados | Presupuesto final < 0 |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 574 (474–607) | 100% / 0% / 0% / 0% | 0% | 0 (0–0) | 0% |
| Todo al máximo | 648 (358–1013) | 100% / 0% / 0% / 0% | 100% (confianza 100%, reputación 0%) | 17.639 (15.096–21.124) | 0% |
| Razonable rápida | 1422 (805–2087) | 22% / 0% / 13% / 66% | 0% | 49.414 (41.388–57.242) | 0% |
| Respuesta tardía | 1004 (552–1499) | 68% / 0% / 12% / 21% | 0% | 35.637 (29.022–42.018) | 0% |
| Ciega a la vigilancia | 1066 (582–1643) | 54% / 0% / 18% / 29% | 6% (confianza 6%, reputación 0%) | 20.334 (18.870–21.470) | 0% |
| Atención habitual | 637 (427–871) | 98% / 0% / 2% / 1% | 0% | 1257 (788–1808) | 0% |
| Experta | 1438 (785–2203) | 22% / 0% / 6% / 73% | 7% (confianza 7%, reputación 0%) | 60.151 (53.210–67.390) | 0% |

## Salud: la partida frente a su contrafactual (verdad)

Colonizaciones **adquiridas en la unidad** (manos, entorno y desagües), infecciones y muertes atribuibles, frente a la misma semilla sin intervenir. En las partidas con cese, el contrafactual se corta en el mismo día.

| Estrategia | Adquiridas | Contrafactual | Evitadas | Infecciones (cf.) | Muertes atribuibles (cf.) | Días-cama perdidos |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 16,3 (9,0–25,0) | 16,3 (9,0–25,0) | 0,0 | 16,9 (16,9) | 0,20 (0,20) | 0,0 |
| Todo al máximo | 0,2 (0,0–1,0) | 5,4 (2,0–10,0) | 5,2 | 1,3 (4,8) | 0,00 (0,03) | 654,2 |
| Razonable rápida | 5,6 (2,0–9,0) | 16,3 (9,0–25,0) | 10,7 | 7,8 (16,9) | 0,06 (0,20) | 308,7 |
| Respuesta tardía | 10,0 (5,0–16,0) | 16,3 (9,0–25,0) | 6,3 | 11,8 (16,9) | 0,11 (0,20) | 236,2 |
| Ciega a la vigilancia | 8,5 (4,0–13,0) | 16,2 (9,0–25,0) | 7,7 | 13,5 (16,7) | 0,10 (0,20) | 0,0 |
| Atención habitual | 15,4 (8,0–23,0) | 16,3 (9,0–25,0) | 0,9 | 16,6 (16,9) | 0,11 (0,20) | 0,0 |
| Experta | 4,5 (1,0–8,0) | 16,2 (8,0–25,0) | 11,7 | 6,8 (16,8) | 0,05 (0,20) | 414,6 |

## Medidores al final

| Estrategia | Confianza | Moral | Reputación |
| --- | --- | --- | --- |
| No hacer nada | 41 (31–49) | 57 (54–61) | 46 (38–56) |
| Todo al máximo | 0 (0–0) | 38 (28–45) | 70 (67–74) |
| Razonable rápida | 35 (21–49) | 45 (40–51) | 73 (67–79) |
| Respuesta tardía | 39 (27–54) | 46 (42–51) | 64 (51–75) |
| Ciega a la vigilancia | 20 (2–34) | 53 (51–57) | 64 (60–70) |
| Atención habitual | 40 (30–49) | 55 (50–59) | 46 (38–56) |
| Experta | 19 (5–34) | 46 (41–50) | 73 (67–79) |

## Detección y alertas (lo que ve el jugador)

| Estrategia | Portadores reales | Detectados | Día de detección del brote (mediana) | Alertas / partida | Falsas alarmas | SIR conocido final |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 53,0 | 19% | 11 (sin detectar: 2%) | 1,17 | 56% | 1,05 |
| Todo al máximo | 5,3 | 86% | 0 (sin detectar: 85%) | 0,07 | 93% | 2,69 |
| Razonable rápida | 36,5 | 82% | 0 (sin detectar: 1%) | 1,04 | 75% | 1,01 |
| Respuesta tardía | 42,8 | 59% | 11 (sin detectar: 0%) | 1,58 | 59% | 1,66 |
| Ciega a la vigilancia | 44,7 | 34% | 9 (sin detectar: 2%) | 2,47 | 75% | 1,68 |
| Atención habitual | 52,0 | 20% | 11 (sin detectar: 1%) | 1,27 | 60% | 1,08 |
| Experta | 33,6 | 88% | 0 (sin detectar: 3%) | 0,75 | 81% | 1,27 |

## Objetivos de estrellas cumplidos

| Estrategia | controlTransmission | earlyDetection | noClosure |
| --- | --- | --- | --- |
| No hacer nada | 0% | 57% | 100% |
| Todo al máximo | 100% | 95% | 0% |
| Razonable rápida | 78% | 87% | 100% |
| Respuesta tardía | 32% | 59% | 100% |
| Ciega a la vigilancia | 50% | 67% | 100% |
| Atención habitual | 3% | 64% | 100% |
| Experta | 84% | 94% | 100% |

## Vías de adquisición (verdad)

Reparto de las colonizaciones adquiridas en la unidad por vía, y colonizados importados por partida.

| Estrategia | Manos | Entorno | Desagües | Material compartido | Importados / partida |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 80% | 11% | 0% | 9% | 28,3 |
| Todo al máximo | 45% | 2% | 0% | 52% | 3,6 |
| Razonable rápida | 51% | 28% | 0% | 21% | 24,9 |
| Respuesta tardía | 72% | 16% | 0% | 12% | 25,5 |
| Ciega a la vigilancia | 67% | 16% | 0% | 17% | 28,1 |
| Atención habitual | 80% | 11% | 0% | 9% | 28,3 |
| Experta | 61% | 14% | 0% | 25% | 23,6 |

## Comparaciones pareadas (misma semilla)

| Comparación | Gana la primera | Diferencia media de puntuación |
| --- | --- | --- |
| Razonable rápida frente a No hacer nada | 96% | 847 |
| Experta frente a Razonable rápida | 54% | 16 |
| Razonable rápida frente a Respuesta tardía | 84% | 418 |
| Razonable rápida frente a Ciega a la vigilancia | 87% | 355 |
| Razonable rápida frente a Todo al máximo | 96% | 774 |

_Tiempo: 446.5 s en 3 hilos; 845 ms por partida (incluido el debrief)._
