# Balance — escenario `uci-kpc`

Monte Carlo headless con **150 semillas** (1–150) × 7 estrategias, 84 días por partida, con la misión dentro del hospital completo. Generado con `npm run balance -- --n 150`.

> Las tasas principales están calibradas con estudios publicados (ver `reports/calibration.md`); el resto de parámetros epidemiológicos son orientativos (`REF_TODO`). Este informe mide el **equilibrio del juego**, no estima nada del mundo real. Los costes, medidores y puntuación son parámetros de diseño.

## Criterios de SPEC §7

| Criterio | Medida | Resultado |
| --- | --- | --- |
| (a) No hacer nada pierde casi siempre (≤ 1 estrella) | 89% de las semillas (umbral 80%) | ✅ |
| (b) Todo al máximo también sale mal (cese o presupuesto negativo) | 100% de las semillas (umbral 80%) | ✅ |
| (c) La razonable gana con 2–3 estrellas en la mayoría de semillas | 77% con ≥ 2 estrellas (umbral 60%); cesada en 0% (máx. 10%) | ✅ |
| (d) El azar importa, pero no decide | CV de la puntuación 0,60 (mín. 0.05); estrella más frecuente 66% (máx. 95%); razonable con ≥ estrellas que nada en 97% (mín. 90%), con más puntuación en 94% (mín. 70%); diferencia pareada 863,2 (IC 95 % desde 746,2, debe ser > 0) | ✅ |

## Resultado por estrategia

Media y, entre paréntesis, percentiles 10–90 entre semillas.

| Estrategia | Puntuación | Estrellas 0/1/2/3 | Cesado | € gastados | Presupuesto final < 0 |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 307 (133–515) | 89% / 0% / 11% / 0% | 0% | 0 (0–0) | 0% |
| Todo al máximo | 86 (0–288) | 100% / 0% / 0% / 0% | 100% (confianza 100%, reputación 0%) | 15.894 (13.400–17.690) | 76% |
| Razonable rápida | 1170 (378–2104) | 23% / 1% / 11% / 66% | 0% | 18.681 (13.890–24.830) | 0% |
| Respuesta tardía | 626 (166–1201) | 68% / 0% / 25% / 7% | 0% | 15.196 (8930–20.600) | 0% |
| Ciega a la vigilancia | 893 (183–1850) | 31% / 0% / 55% / 13% | 0% | 24.143 (22.350–25.550) | 0% |
| Atención habitual | 485 (4–1117) | 77% / 0% / 17% / 6% | 0% | 3293 (2240–4360) | 0% |
| Experta | 1233 (501–2172) | 17% / 0% / 11% / 73% | 0% | 25.822 (22.040–29.930) | 0% |

## Salud: la partida frente a su contrafactual (verdad)

Colonizaciones **adquiridas en la unidad** (manos, entorno y desagües), infecciones y muertes atribuibles, frente a la misma semilla sin intervenir. En las partidas con cese, el contrafactual se corta en el mismo día.

| Estrategia | Adquiridas | Contrafactual | Evitadas | Infecciones (cf.) | Muertes atribuibles (cf.) | Días-cama perdidos |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 11,3 (2,0–23,0) | 11,3 (2,0–23,0) | 0,0 | 3,0 (3,0) | 0,61 (0,61) | 0,0 |
| Todo al máximo | 0,1 (0,0–0,0) | 1,5 (0,0–4,0) | 1,4 | 0,5 (0,8) | 0,00 (0,00) | 134,8 |
| Razonable rápida | 3,5 (1,0–8,0) | 11,3 (2,0–23,0) | 7,7 | 1,5 (3,0) | 0,17 (0,61) | 0,0 |
| Respuesta tardía | 7,8 (2,0–16,0) | 11,3 (2,0–23,0) | 3,4 | 2,2 (3,0) | 0,34 (0,61) | 0,1 |
| Ciega a la vigilancia | 4,7 (1,0–10,0) | 11,3 (2,0–23,0) | 6,6 | 1,6 (3,0) | 0,13 (0,61) | 0,0 |
| Atención habitual | 10,0 (2,0–22,0) | 11,3 (2,0–23,0) | 1,2 | 2,7 (3,0) | 0,29 (0,61) | 0,0 |
| Experta | 2,9 (0,0–7,0) | 11,3 (2,0–23,0) | 8,4 | 1,2 (3,0) | 0,12 (0,61) | 0,6 |

## Medidores al final

| Estrategia | Confianza | Moral | Reputación |
| --- | --- | --- | --- |
| No hacer nada | 39 (27–52) | 68 (66–69) | 55 (40–68) |
| Todo al máximo | 0 (0–0) | 46 (41–51) | 67 (62–73) |
| Razonable rápida | 52 (42–60) | 64 (61–66) | 73 (66–78) |
| Respuesta tardía | 50 (39–63) | 63 (60–66) | 65 (54–75) |
| Ciega a la vigilancia | 39 (28–48) | 64 (62–65) | 68 (57–75) |
| Atención habitual | 38 (25–52) | 67 (64–69) | 56 (40–70) |
| Experta | 56 (44–70) | 62 (60–65) | 75 (69–78) |

## Detección y alertas (lo que ve el jugador)

| Estrategia | Portadores reales | Detectados | Día de detección del brote (mediana) | Alertas / partida | Falsas alarmas | SIR conocido final |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 16,0 | 23% | 9 (sin detectar: 11%) | 0,41 | 5% | 1,73 |
| Todo al máximo | 1,7 | 79% | 2 (sin detectar: 3%) | 0,01 | 100% | 2,11 |
| Razonable rápida | 8,2 | 52% | 2 (sin detectar: 3%) | 0,27 | 15% | 0,95 |
| Respuesta tardía | 12,6 | 43% | 9 (sin detectar: 9%) | 0,62 | 14% | 2,40 |
| Ciega a la vigilancia | 9,5 | 26% | 8 (sin detectar: 16%) | 0,19 | 28% | 1,16 |
| Atención habitual | 14,9 | 24% | 7 (sin detectar: 11%) | 0,41 | 3% | 1,67 |
| Experta | 7,6 | 61% | 2 (sin detectar: 0%) | 0,33 | 47% | 1,73 |

## Objetivos de estrellas cumplidos

| Estrategia | controlTransmission | earlyDetection | sustainableCare |
| --- | --- | --- | --- |
| No hacer nada | 11% | 29% | 100% |
| Todo al máximo | 100% | 90% | 0% |
| Razonable rápida | 77% | 83% | 99% |
| Respuesta tardía | 32% | 29% | 99% |
| Ciega a la vigilancia | 69% | 22% | 100% |
| Atención habitual | 23% | 27% | 100% |
| Experta | 83% | 89% | 99% |

## Vías de adquisición (verdad)

Reparto de las colonizaciones adquiridas en la unidad por vía, y colonizados importados por partida.

| Estrategia | Manos | Entorno | Desagües | Material compartido | Importados / partida |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 64% | 7% | 25% | 3% | 2,9 |
| Todo al máximo | 79% | 7% | 7% | 7% | 1,3 |
| Razonable rápida | 47% | 9% | 34% | 10% | 2,8 |
| Respuesta tardía | 58% | 9% | 29% | 5% | 2,8 |
| Ciega a la vigilancia | 49% | 3% | 41% | 7% | 2,8 |
| Atención habitual | 61% | 8% | 27% | 4% | 2,9 |
| Experta | 43% | 10% | 34% | 13% | 2,9 |

## Comparaciones pareadas (misma semilla)

| Comparación | Gana la primera | Diferencia media de puntuación |
| --- | --- | --- |
| Razonable rápida frente a No hacer nada | 94% | 863 |
| Experta frente a Razonable rápida | 53% | 63 |
| Razonable rápida frente a Respuesta tardía | 88% | 543 |
| Razonable rápida frente a Ciega a la vigilancia | 83% | 277 |
| Razonable rápida frente a Todo al máximo | 99% | 1084 |

_Tiempo: 335.2 s en 4 hilos; 1112 ms por partida (incluido el debrief)._
