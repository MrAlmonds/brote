# Balance — escenario `uci-kpc`

Monte Carlo headless con **200 semillas** (1–200) × 7 estrategias, 84 días por partida, con la misión dentro del hospital completo. Generado con `npm run balance -- --n 200`.

> Las tasas principales están calibradas con estudios publicados (ver `reports/calibration.md`); el resto de parámetros epidemiológicos son orientativos (`REF_TODO`). Este informe mide el **equilibrio del juego**, no estima nada del mundo real. Los costes, medidores y puntuación son parámetros de diseño.

## Criterios de SPEC §7

| Criterio | Medida | Resultado |
| --- | --- | --- |
| (a) No hacer nada pierde casi siempre (≤ 1 estrella) | 88% de las semillas (umbral 80%) | ✅ |
| (b) Todo al máximo también sale mal (cese o presupuesto negativo) | 100% de las semillas (umbral 80%) | ✅ |
| (c) La razonable gana con 2–3 estrellas en la mayoría de semillas | 70% con ≥ 2 estrellas (umbral 60%); cesada en 0% (máx. 10%) | ✅ |
| (d) El azar importa, pero no decide | CV de la puntuación 0,61 (mín. 0.05); estrella más frecuente 56% (máx. 95%); razonable con ≥ estrellas que nada en 97% (mín. 90%), con más puntuación en 89% (mín. 70%); diferencia pareada 665,5 (IC 95 % desde 577,3, debe ser > 0) | ✅ |

## Resultado por estrategia

Media y, entre paréntesis, percentiles 10–90 entre semillas.

| Estrategia | Puntuación | Estrellas 0/1/2/3 | Cesado | € gastados | Presupuesto final < 0 |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 326 (139–515) | 88% / 0% / 11% / 2% | 0% | 0 (0–0) | 0% |
| Todo al máximo | 89 (0–264) | 100% / 0% / 0% / 0% | 100% (confianza 100%, reputación 0%) | 15.986 (13.830–17.710) | 80% |
| Razonable rápida | 991 (328–1755) | 31% / 0% / 13% / 56% | 0% | 19.000 (14.070–25.710) | 0% |
| Respuesta tardía | 552 (174–1035) | 68% / 0% / 27% / 5% | 0% | 14.777 (8400–19.920) | 0% |
| Ciega a la vigilancia | 738 (109–1561) | 40% / 0% / 47% / 14% | 0% | 24.220 (22.500–25.550) | 0% |
| Atención habitual | 480 (0–996) | 73% / 0% / 22% / 6% | 0% | 3365 (2410–4660) | 0% |
| Experta | 1106 (494–1880) | 16% / 0% / 9% / 75% | 0% | 25.762 (21.910–30.240) | 0% |

## Salud: la partida frente a su contrafactual (verdad)

Colonizaciones **adquiridas en la unidad** (manos, entorno y desagües), infecciones y muertes atribuibles, frente a la misma semilla sin intervenir. En las partidas con cese, el contrafactual se corta en el mismo día.

| Estrategia | Adquiridas | Contrafactual | Evitadas | Infecciones (cf.) | Muertes atribuibles (cf.) | Días-cama perdidos |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 9,8 (2,0–19,0) | 9,8 (2,0–19,0) | 0,0 | 2,4 (2,4) | 0,47 (0,47) | 0,0 |
| Todo al máximo | 0,1 (0,0–0,0) | 1,5 (0,0–3,0) | 1,5 | 0,5 (0,8) | 0,00 (0,00) | 136,1 |
| Razonable rápida | 3,9 (0,0–10,0) | 9,8 (2,0–19,0) | 5,9 | 1,3 (2,4) | 0,14 (0,47) | 0,0 |
| Respuesta tardía | 7,1 (1,0–14,0) | 9,8 (2,0–19,0) | 2,7 | 1,9 (2,4) | 0,28 (0,47) | 0,0 |
| Ciega a la vigilancia | 4,9 (1,0–12,0) | 9,8 (2,0–19,0) | 4,9 | 1,3 (2,4) | 0,14 (0,47) | 0,0 |
| Atención habitual | 8,8 (1,0–18,0) | 9,8 (2,0–19,0) | 1,0 | 2,3 (2,4) | 0,25 (0,47) | 0,0 |
| Experta | 2,7 (0,0–7,0) | 9,8 (2,0–19,0) | 7,1 | 1,1 (2,4) | 0,12 (0,47) | 1,2 |

## Medidores al final

| Estrategia | Confianza | Moral | Reputación |
| --- | --- | --- | --- |
| No hacer nada | 43 (31–55) | 68 (66–69) | 58 (42–70) |
| Todo al máximo | 0 (0–0) | 46 (41–51) | 67 (62–70) |
| Razonable rápida | 53 (45–62) | 63 (61–66) | 73 (69–78) |
| Respuesta tardía | 52 (40–62) | 63 (59–66) | 67 (57–75) |
| Ciega a la vigilancia | 39 (28–47) | 64 (62–65) | 68 (57–75) |
| Atención habitual | 40 (29–52) | 67 (65–68) | 58 (42–68) |
| Experta | 54 (42–64) | 61 (58–64) | 73 (64–78) |

## Detección y alertas (lo que ve el jugador)

| Estrategia | Portadores reales | Detectados | Día de detección del brote (mediana) | Alertas / partida | Falsas alarmas | SIR conocido final |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 14,4 | 21% | 8 (sin detectar: 13%) | 0,32 | 3% | 1,45 |
| Todo al máximo | 1,7 | 81% | 2 (sin detectar: 1%) | 0,01 | 100% | 2,26 |
| Razonable rápida | 8,4 | 51% | 2 (sin detectar: 3%) | 0,25 | 29% | 1,06 |
| Respuesta tardía | 11,6 | 41% | 8 (sin detectar: 12%) | 0,62 | 14% | 2,16 |
| Ciega a la vigilancia | 9,5 | 25% | 8 (sin detectar: 19%) | 0,22 | 26% | 1,17 |
| Atención habitual | 13,4 | 24% | 8 (sin detectar: 11%) | 0,33 | 5% | 1,53 |
| Experta | 7,1 | 62% | 2 (sin detectar: 0%) | 0,26 | 38% | 1,67 |

## Objetivos de estrellas cumplidos

| Estrategia | controlTransmission | earlyDetection | sustainableCare |
| --- | --- | --- | --- |
| No hacer nada | 13% | 26% | 100% |
| Todo al máximo | 100% | 93% | 0% |
| Razonable rápida | 70% | 82% | 100% |
| Respuesta tardía | 32% | 26% | 100% |
| Ciega a la vigilancia | 61% | 27% | 100% |
| Atención habitual | 27% | 28% | 100% |
| Experta | 84% | 91% | 99% |

## Vías de adquisición (verdad)

Reparto de las colonizaciones adquiridas en la unidad por vía, y colonizados importados por partida.

| Estrategia | Manos | Entorno | Desagües | Material compartido | Importados / partida |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 64% | 5% | 27% | 4% | 2,8 |
| Todo al máximo | 80% | 20% | 0% | 0% | 1,3 |
| Razonable rápida | 50% | 9% | 33% | 7% | 2,8 |
| Respuesta tardía | 58% | 7% | 31% | 4% | 2,8 |
| Ciega a la vigilancia | 52% | 2% | 41% | 6% | 2,8 |
| Atención habitual | 62% | 5% | 30% | 4% | 2,8 |
| Experta | 44% | 11% | 36% | 9% | 2,8 |

## Comparaciones pareadas (misma semilla)

| Comparación | Gana la primera | Diferencia media de puntuación |
| --- | --- | --- |
| Razonable rápida frente a No hacer nada | 89% | 666 |
| Experta frente a Razonable rápida | 64% | 115 |
| Razonable rápida frente a Respuesta tardía | 87% | 439 |
| Razonable rápida frente a Ciega a la vigilancia | 82% | 253 |
| Razonable rápida frente a Todo al máximo | 97% | 903 |

_Tiempo: 340.5 s en 14 hilos; 2841 ms por partida (incluido el debrief)._
