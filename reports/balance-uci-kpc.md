# Balance — escenario `uci-kpc`

Monte Carlo headless con **100 semillas** (1–100) × 7 estrategias, 84 días por partida, con la misión dentro del hospital completo. Generado con `npm run balance -- --n 100`.

> Las tasas principales están calibradas con estudios publicados (ver `reports/calibration.md`); el resto de parámetros epidemiológicos son orientativos (`REF_TODO`). Este informe mide el **equilibrio del juego**, no estima nada del mundo real. Los costes, medidores y puntuación son parámetros de diseño.

## Criterios de SPEC §7

| Criterio | Medida | Resultado |
| --- | --- | --- |
| (a) No hacer nada pierde casi siempre (≤ 1 estrella) | 88% de las semillas (umbral 80%) | ✅ |
| (b) Todo al máximo también sale mal (cese o presupuesto negativo) | 100% de las semillas (umbral 80%) | ✅ |
| (c) La razonable gana con 2–3 estrellas en la mayoría de semillas | 74% con ≥ 2 estrellas (umbral 60%); cesada en 0% (máx. 10%) | ✅ |
| (d) El azar importa, pero no decide | CV de la puntuación 0,60 (mín. 0.05); estrella más frecuente 60% (máx. 95%); razonable con ≥ estrellas que nada en 99% (mín. 90%), con más puntuación en 92% (mín. 70%); diferencia pareada 815,3 (IC 95 % desde 675,9, debe ser > 0) | ✅ |

## Resultado por estrategia

Media y, entre paréntesis, percentiles 10–90 entre semillas.

| Estrategia | Puntuación | Estrellas 0/1/2/3 | Cesado | € gastados | Presupuesto final < 0 |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 314 (135–537) | 88% / 0% / 10% / 2% | 0% | 0 (0–0) | 0% |
| Todo al máximo | 110 (0–345) | 100% / 0% / 0% / 0% | 100% (confianza 100%, reputación 0%) | 15.872 (14.270–17.260) | 79% |
| Razonable rápida | 1129 (440–2105) | 26% / 0% / 14% / 60% | 0% | 19.090 (14.400–24.900) | 0% |
| Respuesta tardía | 553 (132–1037) | 76% / 0% / 20% / 4% | 0% | 15.448 (9840–20.050) | 0% |
| Ciega a la vigilancia | 870 (105–1858) | 40% / 0% / 44% / 16% | 0% | 24.041 (22.350–25.550) | 0% |
| Atención habitual | 444 (0–838) | 87% / 0% / 10% / 3% | 0% | 3337 (2250–4550) | 0% |
| Experta | 1181 (436–2163) | 19% / 0% / 5% / 76% | 0% | 26.367 (22.020–30.310) | 0% |

## Salud: la partida frente a su contrafactual (verdad)

Colonizaciones **adquiridas en la unidad** (manos, entorno y desagües), infecciones y muertes atribuibles, frente a la misma semilla sin intervenir. En las partidas con cese, el contrafactual se corta en el mismo día.

| Estrategia | Adquiridas | Contrafactual | Evitadas | Infecciones (cf.) | Muertes atribuibles (cf.) | Días-cama perdidos |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 11,3 (2,0–23,0) | 11,3 (2,0–23,0) | 0,0 | 2,7 (2,7) | 0,61 (0,61) | 0,0 |
| Todo al máximo | 0,1 (0,0–1,0) | 1,6 (0,0–4,0) | 1,5 | 0,6 (0,9) | 0,00 (0,02) | 129,0 |
| Razonable rápida | 3,8 (1,0–8,0) | 11,3 (2,0–23,0) | 7,6 | 1,6 (2,7) | 0,19 (0,61) | 0,0 |
| Respuesta tardía | 8,6 (2,0–17,0) | 11,3 (2,0–23,0) | 2,8 | 2,2 (2,7) | 0,40 (0,61) | 0,0 |
| Ciega a la vigilancia | 4,9 (1,0–9,0) | 11,3 (2,0–23,0) | 6,4 | 1,4 (2,7) | 0,16 (0,61) | 0,0 |
| Atención habitual | 10,7 (3,0–23,0) | 11,3 (2,0–23,0) | 0,6 | 2,8 (2,7) | 0,37 (0,61) | 0,0 |
| Experta | 3,5 (0,0–9,0) | 11,3 (2,0–23,0) | 7,9 | 1,2 (2,7) | 0,11 (0,61) | 0,4 |

## Medidores al final

| Estrategia | Confianza | Moral | Reputación |
| --- | --- | --- | --- |
| No hacer nada | 40 (30–54) | 68 (66–69) | 54 (40–68) |
| Todo al máximo | 0 (0–0) | 46 (41–50) | 68 (64–73) |
| Razonable rápida | 52 (43–60) | 63 (60–66) | 73 (66–78) |
| Respuesta tardía | 50 (35–62) | 63 (60–66) | 65 (54–75) |
| Ciega a la vigilancia | 39 (28–47) | 64 (62–65) | 67 (57–75) |
| Atención habitual | 37 (22–52) | 66 (64–68) | 55 (40–68) |
| Experta | 55 (44–66) | 62 (60–64) | 75 (69–81) |

## Detección y alertas (lo que ve el jugador)

| Estrategia | Portadores reales | Detectados | Día de detección del brote (mediana) | Alertas / partida | Falsas alarmas | SIR conocido final |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 16,5 | 22% | 8 (sin detectar: 8%) | 0,36 | 6% | 1,68 |
| Todo al máximo | 1,7 | 81% | 2 (sin detectar: 1%) | 0,01 | 100% | 2,22 |
| Razonable rápida | 8,8 | 52% | 2 (sin detectar: 1%) | 0,19 | 11% | 0,93 |
| Respuesta tardía | 13,7 | 44% | 8 (sin detectar: 8%) | 0,70 | 7% | 2,44 |
| Ciega a la vigilancia | 10,0 | 24% | 10 (sin detectar: 12%) | 0,12 | 25% | 1,07 |
| Atención habitual | 16,0 | 24% | 7 (sin detectar: 7%) | 0,46 | 7% | 1,82 |
| Experta | 8,4 | 60% | 2 (sin detectar: 0%) | 0,39 | 36% | 1,95 |

## Objetivos de estrellas cumplidos

| Estrategia | controlTransmission | earlyDetection | sustainableCare |
| --- | --- | --- | --- |
| No hacer nada | 12% | 30% | 100% |
| Todo al máximo | 100% | 93% | 0% |
| Razonable rápida | 74% | 83% | 100% |
| Respuesta tardía | 24% | 30% | 100% |
| Ciega a la vigilancia | 60% | 25% | 100% |
| Atención habitual | 13% | 32% | 100% |
| Experta | 81% | 93% | 100% |

## Vías de adquisición (verdad)

Reparto de las colonizaciones adquiridas en la unidad por vía, y colonizados importados por partida.

| Estrategia | Manos | Entorno | Desagües | Material compartido | Importados / partida |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 62% | 7% | 27% | 4% | 2,9 |
| Todo al máximo | 45% | 9% | 18% | 27% | 1,3 |
| Razonable rápida | 49% | 9% | 31% | 11% | 2,8 |
| Respuesta tardía | 56% | 9% | 30% | 5% | 2,8 |
| Ciega a la vigilancia | 46% | 3% | 41% | 9% | 2,8 |
| Atención habitual | 60% | 8% | 28% | 4% | 2,8 |
| Experta | 44% | 13% | 30% | 13% | 2,8 |

## Comparaciones pareadas (misma semilla)

| Comparación | Gana la primera | Diferencia media de puntuación |
| --- | --- | --- |
| Razonable rápida frente a No hacer nada | 92% | 815 |
| Experta frente a Razonable rápida | 53% | 52 |
| Razonable rápida frente a Respuesta tardía | 91% | 576 |
| Razonable rápida frente a Ciega a la vigilancia | 78% | 259 |
| Razonable rápida frente a Todo al máximo | 99% | 1019 |

_Tiempo: 784.2 s en 3 hilos; 2932 ms por partida (incluido el debrief)._
