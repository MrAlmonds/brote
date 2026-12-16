# Balance — escenario `medicina-sarm`

Monte Carlo headless con **200 semillas** (1–200) × 7 estrategias, 84 días por partida, con la misión dentro del hospital completo. Generado con `npm run balance -- --n 200`.

> Las tasas principales están calibradas con estudios publicados (ver `reports/calibration.md`); el resto de parámetros epidemiológicos son orientativos (`REF_TODO`). Este informe mide el **equilibrio del juego**, no estima nada del mundo real. Los costes, medidores y puntuación son parámetros de diseño.

## Criterios de SPEC §7

| Criterio | Medida | Resultado |
| --- | --- | --- |
| (a) No hacer nada pierde casi siempre (≤ 1 estrella) | 97% de las semillas (umbral 80%) | ✅ |
| (b) Todo al máximo también sale mal (cese o presupuesto negativo) | 100% de las semillas (umbral 80%) | ✅ |
| (c) La razonable gana con 2–3 estrellas en la mayoría de semillas | 69% con ≥ 2 estrellas (umbral 60%); cesada en 2% (máx. 10%) | ✅ |
| (d) El azar importa, pero no decide | CV de la puntuación 0,51 (mín. 0.05); estrella más frecuente 61% (máx. 95%); razonable con ≥ estrellas que nada en 100% (mín. 90%), con más puntuación en 79% (mín. 70%); diferencia pareada 481,7 (IC 95 % desde 405,7, debe ser > 0) | ✅ |

## Resultado por estrategia

Media y, entre paréntesis, percentiles 10–90 entre semillas.

| Estrategia | Puntuación | Estrellas 0/1/2/3 | Cesado | € gastados | Presupuesto final < 0 |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 584 (482–603) | 97% / 0% / 3% / 1% | 0% | 0 (0–0) | 0% |
| Todo al máximo | 528 (214–942) | 100% / 0% / 0% / 0% | 100% (confianza 100%, reputación 0%) | 20.317 (18.364–22.402) | 0% |
| Razonable rápida | 1066 (440–1874) | 31% / 0% / 8% / 61% | 2% (confianza 2%, reputación 0%) | 33.867 (24.616–43.862) | 0% |
| Respuesta tardía | 856 (478–1315) | 62% / 0% / 32% / 7% | 0% | 25.199 (15.542–32.130) | 0% |
| Ciega a la vigilancia | 1135 (525–1859) | 38% / 0% / 52% / 11% | 0% | 20.263 (18.660–21.410) | 0% |
| Atención habitual | 620 (354–906) | 96% / 0% / 4% / 0% | 0% | 2135 (1366–2924) | 0% |
| Experta | 1084 (491–1873) | 26% / 0% / 3% / 72% | 18% (confianza 18%, reputación 0%) | 45.023 (38.564–52.010) | 0% |

## Salud: la partida frente a su contrafactual (verdad)

Colonizaciones **adquiridas en la unidad** (manos, entorno y desagües), infecciones y muertes atribuibles, frente a la misma semilla sin intervenir. En las partidas con cese, el contrafactual se corta en el mismo día.

| Estrategia | Adquiridas | Contrafactual | Evitadas | Infecciones (cf.) | Muertes atribuibles (cf.) | Días-cama perdidos |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 13,3 (5,0–23,0) | 13,3 (5,0–23,0) | 0,0 | 1,6 (1,6) | 0,12 (0,12) | 0,0 |
| Todo al máximo | 0,3 (0,0–1,0) | 4,8 (1,0–10,0) | 4,5 | 0,2 (0,6) | 0,01 (0,02) | 639,2 |
| Razonable rápida | 5,3 (2,0–10,0) | 13,3 (5,0–23,0) | 8,0 | 1,0 (1,6) | 0,04 (0,12) | 181,8 |
| Respuesta tardía | 8,2 (3,0–14,0) | 13,3 (5,0–23,0) | 5,1 | 1,3 (1,6) | 0,06 (0,12) | 146,6 |
| Ciega a la vigilancia | 5,9 (2,0–10,0) | 13,3 (5,0–23,0) | 7,3 | 1,1 (1,6) | 0,05 (0,12) | 0,0 |
| Atención habitual | 12,9 (5,0–21,0) | 13,3 (5,0–23,0) | 0,4 | 1,6 (1,6) | 0,05 (0,12) | 0,0 |
| Experta | 3,2 (0,0–6,0) | 13,0 (5,0–23,0) | 9,9 | 0,8 (1,5) | 0,05 (0,12) | 344,3 |

## Medidores al final

| Estrategia | Confianza | Moral | Reputación |
| --- | --- | --- | --- |
| No hacer nada | 49 (44–52) | 49 (47–52) | 64 (58–68) |
| Todo al máximo | 0 (0–0) | 26 (16–35) | 70 (70–70) |
| Razonable rápida | 41 (21–58) | 40 (35–45) | 71 (70–75) |
| Respuesta tardía | 47 (30–62) | 39 (34–43) | 72 (67–75) |
| Ciega a la vigilancia | 42 (35–49) | 45 (43–49) | 69 (64–72) |
| Atención habitual | 48 (43–52) | 48 (45–52) | 65 (58–68) |
| Experta | 20 (0–42) | 39 (34–43) | 73 (72–75) |

## Detección y alertas (lo que ve el jugador)

| Estrategia | Portadores reales | Detectados | Día de detección del brote (mediana) | Alertas / partida | Falsas alarmas | SIR conocido final |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 36,6 | 10% | 19 (sin detectar: 12%) | 0,33 | 34% | 0,78 |
| Todo al máximo | 5,9 | 73% | 1 (sin detectar: 1%) | 0,38 | 93% | 3,96 |
| Razonable rápida | 26,6 | 62% | 1 (sin detectar: 1%) | 0,67 | 64% | 1,17 |
| Respuesta tardía | 30,1 | 43% | 22 (sin detectar: 4%) | 1,23 | 51% | 2,00 |
| Ciega a la vigilancia | 29,0 | 16% | 19 (sin detectar: 24%) | 0,66 | 73% | 1,02 |
| Atención habitual | 36,3 | 11% | 19 (sin detectar: 13%) | 0,39 | 29% | 0,83 |
| Experta | 23,0 | 74% | 1 (sin detectar: 1%) | 1,58 | 77% | 2,56 |

## Objetivos de estrellas cumplidos

| Estrategia | controlTransmission | earlyDetection | noClosure |
| --- | --- | --- | --- |
| No hacer nada | 3% | 20% | 100% |
| Todo al máximo | 100% | 97% | 0% |
| Razonable rápida | 70% | 90% | 100% |
| Respuesta tardía | 38% | 19% | 100% |
| Ciega a la vigilancia | 62% | 19% | 100% |
| Atención habitual | 4% | 21% | 100% |
| Experta | 91% | 97% | 100% |

## Vías de adquisición (verdad)

Reparto de las colonizaciones adquiridas en la unidad por vía, y colonizados importados por partida.

| Estrategia | Manos | Entorno | Desagües | Material compartido | Importados / partida |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 91% | 2% | 0% | 7% | 12,7 |
| Todo al máximo | 60% | 2% | 0% | 38% | 2,7 |
| Razonable rápida | 77% | 6% | 0% | 17% | 11,6 |
| Respuesta tardía | 85% | 3% | 0% | 11% | 11,9 |
| Ciega a la vigilancia | 83% | 1% | 0% | 16% | 12,6 |
| Atención habitual | 90% | 2% | 0% | 8% | 12,6 |
| Experta | 66% | 8% | 0% | 27% | 10,8 |

## Comparaciones pareadas (misma semilla)

| Comparación | Gana la primera | Diferencia media de puntuación |
| --- | --- | --- |
| Razonable rápida frente a No hacer nada | 79% | 482 |
| Experta frente a Razonable rápida | 51% | 18 |
| Razonable rápida frente a Respuesta tardía | 67% | 210 |
| Razonable rápida frente a Ciega a la vigilancia | 44% | -69 |
| Razonable rápida frente a Todo al máximo | 89% | 538 |

_Tiempo: 266.8 s en 15 hilos; 2462 ms por partida (incluido el debrief)._
