# Balance — escenario `cirugia-isq`

Monte Carlo headless con **150 semillas** (1–150) × 7 estrategias, 84 días por partida, con la misión dentro del hospital completo. Generado con `npm run balance -- --n 150`.

> Las tasas principales están calibradas con estudios publicados (ver `reports/calibration.md`); el resto de parámetros epidemiológicos son orientativos (`REF_TODO`). Este informe mide el **equilibrio del juego**, no estima nada del mundo real. Los costes, medidores y puntuación son parámetros de diseño.

## Criterios de SPEC §7

| Criterio | Medida | Resultado |
| --- | --- | --- |
| (a) No hacer nada pierde casi siempre (≤ 1 estrella) | 100% de las semillas (umbral 80%) | ✅ |
| (b) Todo al máximo también sale mal (cese o presupuesto negativo) | 100% de las semillas (umbral 80%) | ✅ |
| (c) La razonable gana con 2–3 estrellas en la mayoría de semillas | 74% con ≥ 2 estrellas (umbral 60%); cesada en 0% (máx. 10%) | ✅ |
| (d) El azar importa, pero no decide | CV de la puntuación 0,39 (mín. 0.05); estrella más frecuente 37% (máx. 95%); razonable con ≥ estrellas que nada en 100% (mín. 90%), con más puntuación en 99% (mín. 70%); diferencia pareada 1022,8 (IC 95 % desde 935,0, debe ser > 0) | ✅ |

## Resultado por estrategia

Media y, entre paréntesis, percentiles 10–90 entre semillas.

| Estrategia | Puntuación | Estrellas 0/1/2/3 | Cesado | € gastados | Presupuesto final < 0 |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 350 (166–579) | 100% / 0% / 0% / 0% | 0% | 0 (0–0) | 0% |
| Todo al máximo | 525 (330–766) | 100% / 0% / 0% / 0% | 100% (confianza 100%, reputación 0%) | 11.737 (9308–14.964) | 0% |
| Razonable rápida | 1373 (643–2067) | 22% / 4% / 37% / 37% | 0% | 45.926 (39.282–52.952) | 0% |
| Respuesta tardía | 811 (290–1359) | 71% / 0% / 11% / 18% | 1% (confianza 1%, reputación 0%) | 33.015 (26.526–38.750) | 0% |
| Ciega a la vigilancia | 919 (238–1583) | 45% / 0% / 13% / 41% | 11% (confianza 11%, reputación 0%) | 20.313 (18.480–21.570) | 0% |
| Atención habitual | 418 (103–743) | 99% / 0% / 0% / 1% | 0% | 1272 (784–1836) | 0% |
| Experta | 1446 (709–2215) | 13% / 3% / 59% / 24% | 1% (confianza 1%, reputación 0%) | 55.458 (48.720–61.486) | 0% |

## Salud: la partida frente a su contrafactual (verdad)

Colonizaciones **adquiridas en la unidad** (manos, entorno y desagües), infecciones y muertes atribuibles, frente a la misma semilla sin intervenir. En las partidas con cese, el contrafactual se corta en el mismo día.

| Estrategia | Adquiridas | Contrafactual | Evitadas | Infecciones (cf.) | Muertes atribuibles (cf.) | Días-cama perdidos |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 17,3 (9,0–26,0) | 17,3 (9,0–26,0) | 0,0 | 17,2 (17,2) | 0,21 (0,21) | 0,0 |
| Todo al máximo | 0,2 (0,0–1,0) | 3,2 (0,0–7,0) | 3,0 | 1,1 (2,7) | 0,00 (0,01) | 434,5 |
| Razonable rápida | 6,2 (2,0–10,0) | 17,3 (9,0–26,0) | 11,1 | 8,3 (17,2) | 0,04 (0,21) | 272,3 |
| Respuesta tardía | 10,8 (5,0–17,0) | 17,3 (9,0–26,0) | 6,5 | 12,2 (17,2) | 0,13 (0,21) | 202,0 |
| Ciega a la vigilancia | 8,3 (4,0–13,0) | 17,2 (9,0–26,0) | 8,9 | 13,9 (17,0) | 0,09 (0,21) | 0,0 |
| Atención habitual | 16,8 (9,0–26,0) | 17,3 (9,0–26,0) | 0,5 | 16,9 (17,2) | 0,11 (0,21) | 0,0 |
| Experta | 5,1 (2,0–10,0) | 17,3 (9,0–26,0) | 12,2 | 7,2 (17,2) | 0,04 (0,21) | 374,1 |

## Medidores al final

| Estrategia | Confianza | Moral | Reputación |
| --- | --- | --- | --- |
| No hacer nada | 26 (15–35) | 57 (55–60) | 39 (32–50) |
| Todo al máximo | 0 (0–0) | 43 (33–50) | 63 (58–70) |
| Razonable rápida | 36 (20–52) | 46 (42–52) | 71 (63–77) |
| Respuesta tardía | 27 (11–41) | 47 (42–53) | 54 (43–64) |
| Ciega a la vigilancia | 17 (0–31) | 53 (51–56) | 58 (54–64) |
| Atención habitual | 25 (14–35) | 55 (50–59) | 39 (32–50) |
| Experta | 25 (8–41) | 46 (42–51) | 69 (58–77) |

## Detección y alertas (lo que ve el jugador)

| Estrategia | Portadores reales | Detectados | Día de detección del brote (mediana) | Alertas / partida | Falsas alarmas | SIR conocido final |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 54,0 | 20% | 9 (sin detectar: 0%) | 1,23 | 58% | 1,11 |
| Todo al máximo | 4,6 | 85% | 0 (sin detectar: 89%) | 0,03 | 100% | 3,08 |
| Razonable rápida | 37,4 | 81% | 1 (sin detectar: 1%) | 1,27 | 68% | 1,07 |
| Respuesta tardía | 44,0 | 59% | 9 (sin detectar: 1%) | 1,66 | 62% | 1,72 |
| Ciega a la vigilancia | 43,9 | 34% | 8 (sin detectar: 0%) | 2,65 | 74% | 1,72 |
| Atención habitual | 53,3 | 20% | 9 (sin detectar: 1%) | 1,39 | 57% | 1,13 |
| Experta | 34,8 | 86% | 0 (sin detectar: 3%) | 0,87 | 78% | 1,26 |

## Objetivos de estrellas cumplidos

| Estrategia | controlTransmission | earlyDetection | sustainableCare |
| --- | --- | --- | --- |
| No hacer nada | 0% | 64% | 100% |
| Todo al máximo | 100% | 97% | 0% |
| Razonable rápida | 78% | 88% | 55% |
| Respuesta tardía | 29% | 67% | 83% |
| Ciega a la vigilancia | 60% | 75% | 100% |
| Atención habitual | 1% | 70% | 100% |
| Experta | 87% | 94% | 27% |

## Vías de adquisición (verdad)

Reparto de las colonizaciones adquiridas en la unidad por vía, y colonizados importados por partida.

| Estrategia | Manos | Entorno | Desagües | Material compartido | Importados / partida |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 81% | 11% | 0% | 8% | 28,5 |
| Todo al máximo | 50% | 0% | 0% | 50% | 3,5 |
| Razonable rápida | 55% | 25% | 0% | 20% | 25,2 |
| Respuesta tardía | 72% | 16% | 0% | 12% | 26,0 |
| Ciega a la vigilancia | 65% | 17% | 0% | 18% | 28,1 |
| Atención habitual | 80% | 11% | 0% | 9% | 28,5 |
| Experta | 63% | 12% | 0% | 25% | 24,1 |

## Comparaciones pareadas (misma semilla)

| Comparación | Gana la primera | Diferencia media de puntuación |
| --- | --- | --- |
| Razonable rápida frente a No hacer nada | 99% | 1023 |
| Experta frente a Razonable rápida | 63% | 73 |
| Razonable rápida frente a Respuesta tardía | 88% | 562 |
| Razonable rápida frente a Ciega a la vigilancia | 87% | 454 |
| Razonable rápida frente a Todo al máximo | 95% | 849 |

_Tiempo: 728.9 s en 2 hilos; 1227 ms por partida (incluido el debrief)._
