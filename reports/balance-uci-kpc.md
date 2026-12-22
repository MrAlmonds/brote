# Balance — escenario `uci-kpc`

Monte Carlo headless con **150 semillas** (1–150) × 7 estrategias, 84 días por partida, con la misión dentro del hospital completo. Generado con `npm run balance -- --n 150`.

> Las tasas principales están calibradas con estudios publicados (ver `reports/calibration.md`); el resto de parámetros epidemiológicos son orientativos (`REF_TODO`). Este informe mide el **equilibrio del juego**, no estima nada del mundo real. Los costes, medidores y puntuación son parámetros de diseño.

## Criterios de SPEC §7

| Criterio | Medida | Resultado |
| --- | --- | --- |
| (a) No hacer nada pierde casi siempre (≤ 1 estrella) | 88% de las semillas (umbral 80%) | ✅ |
| (b) Todo al máximo también sale mal (cese o presupuesto negativo) | 100% de las semillas (umbral 80%) | ✅ |
| (c) La razonable gana con 2–3 estrellas en la mayoría de semillas | 74% con ≥ 2 estrellas (umbral 60%); cesada en 0% (máx. 10%) | ✅ |
| (d) El azar importa, pero no decide | CV de la puntuación 0,60 (mín. 0.05); estrella más frecuente 62% (máx. 95%); razonable con ≥ estrellas que nada en 98% (mín. 90%), con más puntuación en 91% (mín. 70%); diferencia pareada 702,7 (IC 95 % desde 598,4, debe ser > 0) | ✅ |

## Resultado por estrategia

Media y, entre paréntesis, percentiles 10–90 entre semillas.

| Estrategia | Puntuación | Estrellas 0/1/2/3 | Cesado | € gastados | Presupuesto final < 0 |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 336 (152–527) | 88% / 0% / 10% / 2% | 0% | 0 (0–0) | 0% |
| Todo al máximo | 83 (0–244) | 100% / 0% / 0% / 0% | 100% (confianza 100%, reputación 0%) | 15.748 (13.430–17.370) | 77% |
| Razonable rápida | 1039 (392–1919) | 26% / 0% / 12% / 62% | 0% | 18.569 (14.280–25.210) | 0% |
| Respuesta tardía | 572 (175–1073) | 66% / 0% / 27% / 7% | 0% | 14.892 (8600–19.680) | 0% |
| Ciega a la vigilancia | 759 (106–1715) | 43% / 0% / 42% / 15% | 0% | 24.232 (22.650–25.550) | 0% |
| Atención habitual | 474 (3–931) | 74% / 0% / 18% / 8% | 0% | 3376 (2470–4440) | 0% |
| Experta | 1119 (420–1964) | 20% / 0% / 9% / 71% | 0% | 25.388 (21.530–29.790) | 0% |

## Salud: la partida frente a su contrafactual (verdad)

Colonizaciones **adquiridas en la unidad** (manos, entorno y desagües), infecciones y muertes atribuibles, frente a la misma semilla sin intervenir. En las partidas con cese, el contrafactual se corta en el mismo día.

| Estrategia | Adquiridas | Contrafactual | Evitadas | Infecciones (cf.) | Muertes atribuibles (cf.) | Días-cama perdidos |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 10,0 (2,0–20,0) | 10,0 (2,0–20,0) | 0,0 | 2,3 (2,3) | 0,44 (0,44) | 0,0 |
| Todo al máximo | 0,1 (0,0–0,0) | 1,5 (0,0–4,0) | 1,5 | 0,5 (0,8) | 0,00 (0,00) | 139,5 |
| Razonable rápida | 3,6 (0,0–9,0) | 10,0 (2,0–20,0) | 6,4 | 1,2 (2,3) | 0,13 (0,44) | 0,0 |
| Respuesta tardía | 7,1 (1,0–14,0) | 10,0 (2,0–20,0) | 2,8 | 1,9 (2,3) | 0,28 (0,44) | 0,0 |
| Ciega a la vigilancia | 4,9 (1,0–12,0) | 10,0 (2,0–20,0) | 5,1 | 1,3 (2,3) | 0,13 (0,44) | 0,0 |
| Atención habitual | 9,0 (1,0–19,0) | 10,0 (2,0–20,0) | 0,9 | 2,2 (2,3) | 0,23 (0,44) | 0,0 |
| Experta | 2,7 (0,0–7,0) | 10,0 (2,0–20,0) | 7,3 | 1,1 (2,3) | 0,11 (0,44) | 0,3 |

## Medidores al final

| Estrategia | Confianza | Moral | Reputación |
| --- | --- | --- | --- |
| No hacer nada | 43 (31–55) | 68 (66–69) | 58 (42–70) |
| Todo al máximo | 0 (0–0) | 47 (43–52) | 67 (62–73) |
| Razonable rápida | 53 (45–62) | 64 (61–66) | 73 (66–78) |
| Respuesta tardía | 53 (43–63) | 63 (59–66) | 68 (57–75) |
| Ciega a la vigilancia | 39 (29–48) | 64 (62–65) | 68 (60–75) |
| Atención habitual | 40 (28–53) | 67 (65–69) | 58 (40–70) |
| Experta | 56 (44–68) | 62 (60–65) | 75 (69–81) |

## Detección y alertas (lo que ve el jugador)

| Estrategia | Portadores reales | Detectados | Día de detección del brote (mediana) | Alertas / partida | Falsas alarmas | SIR conocido final |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 14,6 | 21% | 8 (sin detectar: 11%) | 0,31 | 4% | 1,41 |
| Todo al máximo | 1,6 | 80% | 2 (sin detectar: 0%) | 0,01 | 100% | 1,95 |
| Razonable rápida | 8,0 | 49% | 2 (sin detectar: 3%) | 0,21 | 28% | 0,91 |
| Respuesta tardía | 11,8 | 42% | 8 (sin detectar: 12%) | 0,59 | 16% | 2,24 |
| Ciega a la vigilancia | 9,4 | 26% | 8 (sin detectar: 17%) | 0,20 | 30% | 1,18 |
| Atención habitual | 13,7 | 24% | 7 (sin detectar: 11%) | 0,31 | 2% | 1,52 |
| Experta | 7,2 | 59% | 2 (sin detectar: 0%) | 0,24 | 42% | 1,75 |

## Objetivos de estrellas cumplidos

| Estrategia | controlTransmission | earlyDetection | sustainableCare |
| --- | --- | --- | --- |
| No hacer nada | 12% | 30% | 100% |
| Todo al máximo | 100% | 95% | 0% |
| Razonable rápida | 74% | 84% | 100% |
| Respuesta tardía | 34% | 30% | 100% |
| Ciega a la vigilancia | 57% | 31% | 100% |
| Atención habitual | 26% | 33% | 100% |
| Experta | 80% | 90% | 99% |

## Vías de adquisición (verdad)

Reparto de las colonizaciones adquiridas en la unidad por vía, y colonizados importados por partida.

| Estrategia | Manos | Entorno | Desagües | Material compartido | Importados / partida |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 63% | 8% | 26% | 4% | 2,8 |
| Todo al máximo | 70% | 30% | 0% | 0% | 1,3 |
| Razonable rápida | 48% | 10% | 33% | 8% | 2,8 |
| Respuesta tardía | 56% | 9% | 31% | 4% | 2,8 |
| Ciega a la vigilancia | 48% | 3% | 42% | 7% | 2,8 |
| Atención habitual | 62% | 8% | 27% | 3% | 2,8 |
| Experta | 41% | 12% | 36% | 11% | 2,8 |

## Comparaciones pareadas (misma semilla)

| Comparación | Gana la primera | Diferencia media de puntuación |
| --- | --- | --- |
| Razonable rápida frente a No hacer nada | 91% | 703 |
| Experta frente a Razonable rápida | 51% | 80 |
| Razonable rápida frente a Respuesta tardía | 86% | 467 |
| Razonable rápida frente a Ciega a la vigilancia | 89% | 280 |
| Razonable rápida frente a Todo al máximo | 98% | 956 |

_Tiempo: 604.8 s en 3 hilos; 1521 ms por partida (incluido el debrief)._
