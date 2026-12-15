# Balance — escenario `uci-kpc`

Monte Carlo headless con **200 semillas** (1–200) × 7 estrategias, 84 días por partida, con la misión dentro del hospital completo. Generado con `npm run balance -- --n 200`.

> Las tasas principales están calibradas con estudios publicados (ver `reports/calibration.md`); el resto de parámetros epidemiológicos son orientativos (`REF_TODO`). Este informe mide el **equilibrio del juego**, no estima nada del mundo real. Los costes, medidores y puntuación son parámetros de diseño.

## Criterios de SPEC §7

| Criterio | Medida | Resultado |
| --- | --- | --- |
| (a) No hacer nada pierde casi siempre (≤ 1 estrella) | 89% de las semillas (umbral 80%) | ✅ |
| (b) Todo al máximo también sale mal (cese o presupuesto negativo) | 100% de las semillas (umbral 80%) | ✅ |
| (c) La razonable gana con 2–3 estrellas en la mayoría de semillas | 74% con ≥ 2 estrellas (umbral 60%); cesada en 0% (máx. 10%) | ✅ |
| (d) El azar importa, pero no decide | CV de la puntuación 0,55 (mín. 0.05); estrella más frecuente 65% (máx. 95%); razonable con ≥ estrellas que nada en 98% (mín. 90%), con más puntuación en 81% (mín. 70%); diferencia pareada 553,4 (IC 95 % desde 462,6, debe ser > 0) | ✅ |

## Resultado por estrategia

Media y, entre paréntesis, percentiles 10–90 entre semillas.

| Estrategia | Puntuación | Estrellas 0/1/2/3 | Cesado | € gastados | Presupuesto final < 0 |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 561 (482–626) | 89% / 0% / 9% / 3% | 0% | 0 (0–0) | 0% |
| Todo al máximo | 101 (0–311) | 100% / 0% / 0% / 0% | 100% (confianza 100%, reputación 0%) | 17.889 (16.760–18.870) | 100% |
| Razonable rápida | 1115 (469–2045) | 26% / 0% / 10% / 65% | 0% | 16.160 (10.890–22.810) | 0% |
| Respuesta tardía | 806 (464–1278) | 72% / 0% / 23% / 6% | 0% | 13.235 (7400–17.570) | 0% |
| Ciega a la vigilancia | 1023 (404–1941) | 37% / 0% / 48% / 16% | 0% | 20.840 (19.350–21.350) | 0% |
| Atención habitual | 673 (488–859) | 83% / 0% / 13% / 5% | 0% | 445 (0–880) | 0% |
| Experta | 1220 (554–2144) | 16% / 0% / 6% / 79% | 0% | 22.641 (18.520–26.810) | 0% |

## Salud: la partida frente a su contrafactual (verdad)

Colonizaciones **adquiridas en la unidad** (manos, entorno y desagües), infecciones y muertes atribuibles, frente a la misma semilla sin intervenir. En las partidas con cese, el contrafactual se corta en el mismo día.

| Estrategia | Adquiridas | Contrafactual | Evitadas | Infecciones (cf.) | Muertes atribuibles (cf.) | Días-cama perdidos |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 10,4 (2,0–20,0) | 10,4 (2,0–20,0) | 0,0 | 2,3 (2,3) | 0,48 (0,48) | 0,0 |
| Todo al máximo | 0,1 (0,0–1,0) | 2,2 (0,0–5,0) | 2,1 | 0,4 (0,9) | 0,00 (0,01) | 162,4 |
| Razonable rápida | 4,0 (0,0–10,0) | 10,4 (2,0–20,0) | 6,4 | 1,3 (2,3) | 0,28 (0,48) | 0,0 |
| Respuesta tardía | 7,3 (1,0–14,0) | 10,4 (2,0–20,0) | 3,1 | 1,9 (2,3) | 0,42 (0,48) | 0,0 |
| Ciega a la vigilancia | 4,9 (1,0–10,0) | 10,4 (2,0–20,0) | 5,5 | 1,3 (2,3) | 0,23 (0,48) | 0,0 |
| Atención habitual | 9,2 (2,0–19,0) | 10,4 (2,0–20,0) | 1,2 | 2,1 (2,3) | 0,46 (0,48) | 0,0 |
| Experta | 2,8 (0,0–6,0) | 10,4 (2,0–20,0) | 7,6 | 1,0 (2,3) | 0,19 (0,48) | 0,3 |

## Medidores al final

| Estrategia | Confianza | Moral | Reputación |
| --- | --- | --- | --- |
| No hacer nada | 50 (42–58) | 68 (66–69) | 62 (48–70) |
| Todo al máximo | 0 (0–0) | 45 (41–49) | 70 (70–70) |
| Razonable rápida | 61 (53–70) | 63 (60–66) | 71 (64–75) |
| Respuesta tardía | 62 (53–72) | 62 (59–66) | 70 (62–75) |
| Ciega a la vigilancia | 41 (34–47) | 64 (62–65) | 69 (60–72) |
| Atención habitual | 50 (42–58) | 67 (65–69) | 62 (50–70) |
| Experta | 60 (49–71) | 62 (60–64) | 72 (66–75) |

## Detección y alertas (lo que ve el jugador)

| Estrategia | Portadores reales | Detectados | Día de detección del brote (mediana) | Alertas / partida | Falsas alarmas | SIR conocido final |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 14,8 | 21% | 8 (sin detectar: 10%) | 0,27 | 4% | 1,51 |
| Todo al máximo | 1,7 | 77% | 2 (sin detectar: 2%) | 0,01 | 100% | 1,91 |
| Razonable rápida | 8,3 | 51% | 2 (sin detectar: 3%) | 0,22 | 27% | 1,02 |
| Respuesta tardía | 11,8 | 43% | 8 (sin detectar: 8%) | 0,58 | 8% | 2,24 |
| Ciega a la vigilancia | 9,2 | 23% | 9 (sin detectar: 17%) | 0,15 | 14% | 1,01 |
| Atención habitual | 13,5 | 21% | 8 (sin detectar: 10%) | 0,23 | 4% | 1,38 |
| Experta | 7,0 | 60% | 1 (sin detectar: 0%) | 0,26 | 31% | 1,53 |

## Objetivos de estrellas cumplidos

| Estrategia | controlTransmission | earlyDetection | noClosure |
| --- | --- | --- | --- |
| No hacer nada | 11% | 28% | 100% |
| Todo al máximo | 100% | 93% | 1% |
| Razonable rápida | 74% | 88% | 100% |
| Respuesta tardía | 28% | 28% | 100% |
| Ciega a la vigilancia | 63% | 26% | 100% |
| Atención habitual | 17% | 28% | 100% |
| Experta | 85% | 94% | 100% |

## Vías de adquisición (verdad)

Reparto de las colonizaciones adquiridas en la unidad por vía, y colonizados importados por partida.

| Estrategia | Manos | Entorno | Desagües | Material compartido | Importados / partida |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 63% | 5% | 30% | 3% | 2,8 |
| Todo al máximo | 70% | 17% | 9% | 4% | 1,3 |
| Razonable rápida | 53% | 9% | 31% | 7% | 2,8 |
| Respuesta tardía | 56% | 7% | 33% | 4% | 2,8 |
| Ciega a la vigilancia | 50% | 3% | 41% | 6% | 2,8 |
| Atención habitual | 60% | 5% | 31% | 3% | 2,8 |
| Experta | 52% | 9% | 29% | 10% | 2,8 |

## Comparaciones pareadas (misma semilla)

| Comparación | Gana la primera | Diferencia media de puntuación |
| --- | --- | --- |
| Razonable rápida frente a No hacer nada | 81% | 553 |
| Experta frente a Razonable rápida | 54% | 106 |
| Razonable rápida frente a Respuesta tardía | 74% | 309 |
| Razonable rápida frente a Ciega a la vigilancia | 68% | 92 |
| Razonable rápida frente a Todo al máximo | 97% | 1013 |

_Tiempo: 351.8 s en 15 hilos; 3111 ms por partida (incluido el debrief)._
