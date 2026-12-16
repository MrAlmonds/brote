# Balance — escenario `uci-kpc`

Monte Carlo headless con **200 semillas** (1–200) × 7 estrategias, 84 días por partida, con la misión dentro del hospital completo. Generado con `npm run balance -- --n 200`.

> Las tasas principales están calibradas con estudios publicados (ver `reports/calibration.md`); el resto de parámetros epidemiológicos son orientativos (`REF_TODO`). Este informe mide el **equilibrio del juego**, no estima nada del mundo real. Los costes, medidores y puntuación son parámetros de diseño.

## Criterios de SPEC §7

| Criterio | Medida | Resultado |
| --- | --- | --- |
| (a) No hacer nada pierde casi siempre (≤ 1 estrella) | 91% de las semillas (umbral 80%) | ✅ |
| (b) Todo al máximo también sale mal (cese o presupuesto negativo) | 100% de las semillas (umbral 80%) | ✅ |
| (c) La razonable gana con 2–3 estrellas en la mayoría de semillas | 72% con ≥ 2 estrellas (umbral 60%); cesada en 0% (máx. 10%) | ✅ |
| (d) El azar importa, pero no decide | CV de la puntuación 0,54 (mín. 0.05); estrella más frecuente 60% (máx. 95%); razonable con ≥ estrellas que nada en 99% (mín. 90%), con más puntuación en 82% (mín. 70%); diferencia pareada 614,8 (IC 95 % desde 520,7, debe ser > 0) | ✅ |

## Resultado por estrategia

Media y, entre paréntesis, percentiles 10–90 entre semillas.

| Estrategia | Puntuación | Estrellas 0/1/2/3 | Cesado | € gastados | Presupuesto final < 0 |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 561 (485–628) | 91% / 0% / 8% / 2% | 0% | 0 (0–0) | 0% |
| Todo al máximo | 128 (0–361) | 100% / 0% / 0% / 0% | 100% (confianza 100%, reputación 0%) | 18.240 (16.940–19.320) | 100% |
| Razonable rápida | 1176 (493–2038) | 28% / 0% / 12% / 60% | 0% | 20.070 (14.800–26.040) | 0% |
| Respuesta tardía | 816 (461–1354) | 71% / 0% / 26% / 3% | 0% | 15.176 (9000–20.950) | 0% |
| Ciega a la vigilancia | 1057 (448–1918) | 37% / 0% / 51% / 13% | 0% | 24.223 (22.500–25.550) | 0% |
| Atención habitual | 723 (275–1336) | 76% / 0% / 18% / 7% | 0% | 3365 (2330–4590) | 0% |
| Experta | 1233 (562–2088) | 19% / 0% / 8% / 74% | 0% | 26.437 (22.430–29.970) | 0% |

## Salud: la partida frente a su contrafactual (verdad)

Colonizaciones **adquiridas en la unidad** (manos, entorno y desagües), infecciones y muertes atribuibles, frente a la misma semilla sin intervenir. En las partidas con cese, el contrafactual se corta en el mismo día.

| Estrategia | Adquiridas | Contrafactual | Evitadas | Infecciones (cf.) | Muertes atribuibles (cf.) | Días-cama perdidos |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 10,7 (3,0–20,0) | 10,7 (3,0–20,0) | 0,0 | 2,5 (2,5) | 0,50 (0,50) | 0,0 |
| Todo al máximo | 0,1 (0,0–1,0) | 2,3 (0,0–5,0) | 2,2 | 0,4 (0,9) | 0,00 (0,01) | 156,0 |
| Razonable rápida | 3,7 (0,0–8,0) | 10,7 (3,0–20,0) | 7,0 | 1,4 (2,5) | 0,16 (0,50) | 0,0 |
| Respuesta tardía | 7,7 (1,0–16,0) | 10,7 (3,0–20,0) | 3,0 | 2,0 (2,5) | 0,28 (0,50) | 0,2 |
| Ciega a la vigilancia | 4,8 (1,0–11,0) | 10,7 (3,0–20,0) | 5,9 | 1,3 (2,5) | 0,15 (0,50) | 0,0 |
| Atención habitual | 9,3 (2,0–19,0) | 10,7 (3,0–20,0) | 1,4 | 2,3 (2,5) | 0,25 (0,50) | 0,0 |
| Experta | 2,9 (0,0–7,0) | 10,7 (3,0–20,0) | 7,8 | 1,1 (2,5) | 0,12 (0,50) | 0,4 |

## Medidores al final

| Estrategia | Confianza | Moral | Reputación |
| --- | --- | --- | --- |
| No hacer nada | 53 (44–61) | 68 (66–69) | 61 (48–70) |
| Todo al máximo | 0 (0–0) | 45 (40–49) | 71 (70–73) |
| Razonable rápida | 58 (49–67) | 63 (60–66) | 73 (66–78) |
| Respuesta tardía | 62 (52–73) | 63 (59–66) | 71 (62–78) |
| Ciega a la vigilancia | 39 (31–44) | 64 (62–65) | 71 (63–75) |
| Atención habitual | 51 (43–59) | 67 (65–68) | 62 (48–70) |
| Experta | 56 (44–68) | 62 (59–64) | 74 (69–78) |

## Detección y alertas (lo que ve el jugador)

| Estrategia | Portadores reales | Detectados | Día de detección del brote (mediana) | Alertas / partida | Falsas alarmas | SIR conocido final |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 15,4 | 21% | 8 (sin detectar: 12%) | 0,35 | 4% | 1,60 |
| Todo al máximo | 1,7 | 79% | 2 (sin detectar: 1%) | 0,03 | 80% | 2,30 |
| Razonable rápida | 8,2 | 53% | 2 (sin detectar: 1%) | 0,25 | 22% | 1,09 |
| Respuesta tardía | 12,2 | 40% | 9 (sin detectar: 8%) | 0,66 | 10% | 2,27 |
| Ciega a la vigilancia | 9,4 | 26% | 8 (sin detectar: 16%) | 0,15 | 7% | 1,11 |
| Atención habitual | 14,0 | 23% | 8 (sin detectar: 11%) | 0,29 | 4% | 1,56 |
| Experta | 7,4 | 62% | 1 (sin detectar: 0%) | 0,34 | 41% | 1,76 |

## Objetivos de estrellas cumplidos

| Estrategia | controlTransmission | earlyDetection | noClosure |
| --- | --- | --- | --- |
| No hacer nada | 10% | 27% | 100% |
| Todo al máximo | 100% | 90% | 0% |
| Razonable rápida | 72% | 84% | 100% |
| Respuesta tardía | 29% | 27% | 100% |
| Ciega a la vigilancia | 63% | 27% | 100% |
| Atención habitual | 24% | 28% | 100% |
| Experta | 82% | 91% | 100% |

## Vías de adquisición (verdad)

Reparto de las colonizaciones adquiridas en la unidad por vía, y colonizados importados por partida.

| Estrategia | Manos | Entorno | Desagües | Material compartido | Importados / partida |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 65% | 4% | 27% | 4% | 2,8 |
| Todo al máximo | 64% | 20% | 8% | 8% | 1,3 |
| Razonable rápida | 53% | 9% | 30% | 8% | 2,8 |
| Respuesta tardía | 58% | 7% | 31% | 4% | 2,8 |
| Ciega a la vigilancia | 51% | 2% | 42% | 6% | 2,8 |
| Atención habitual | 61% | 4% | 31% | 3% | 2,8 |
| Experta | 50% | 11% | 31% | 8% | 2,8 |

## Comparaciones pareadas (misma semilla)

| Comparación | Gana la primera | Diferencia media de puntuación |
| --- | --- | --- |
| Razonable rápida frente a No hacer nada | 82% | 615 |
| Experta frente a Razonable rápida | 50% | 57 |
| Razonable rápida frente a Respuesta tardía | 74% | 360 |
| Razonable rápida frente a Ciega a la vigilancia | 72% | 119 |
| Razonable rápida frente a Todo al máximo | 98% | 1047 |

_Tiempo: 309.7 s en 15 hilos; 2842 ms por partida (incluido el debrief)._
