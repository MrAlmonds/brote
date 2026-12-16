# Balance — escenario `uci-kpc`

Monte Carlo headless con **200 semillas** (1–200) × 7 estrategias, 84 días por partida, con la misión dentro del hospital completo. Generado con `npm run balance -- --n 200`.

> Las tasas principales están calibradas con estudios publicados (ver `reports/calibration.md`); el resto de parámetros epidemiológicos son orientativos (`REF_TODO`). Este informe mide el **equilibrio del juego**, no estima nada del mundo real. Los costes, medidores y puntuación son parámetros de diseño.

## Criterios de SPEC §7

| Criterio | Medida | Resultado |
| --- | --- | --- |
| (a) No hacer nada pierde casi siempre (≤ 1 estrella) | 89% de las semillas (umbral 80%) | ✅ |
| (b) Todo al máximo también sale mal (cese o presupuesto negativo) | 100% de las semillas (umbral 80%) | ✅ |
| (c) La razonable gana con 2–3 estrellas en la mayoría de semillas | 71% con ≥ 2 estrellas (umbral 60%); cesada en 0% (máx. 10%) | ✅ |
| (d) El azar importa, pero no decide | CV de la puntuación 0,59 (mín. 0.05); estrella más frecuente 61% (máx. 95%); razonable con ≥ estrellas que nada en 98% (mín. 90%), con más puntuación en 79% (mín. 70%); diferencia pareada 583,6 (IC 95 % desde 483,3, debe ser > 0) | ✅ |

## Resultado por estrategia

Media y, entre paréntesis, percentiles 10–90 entre semillas.

| Estrategia | Puntuación | Estrellas 0/1/2/3 | Cesado | € gastados | Presupuesto final < 0 |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 557 (481–626) | 89% / 0% / 10% / 2% | 0% | 0 (0–0) | 0% |
| Todo al máximo | 125 (0–370) | 100% / 0% / 0% / 0% | 100% (confianza 100%, reputación 0%) | 18.147 (16.820–19.210) | 100% |
| Razonable rápida | 1141 (476–2182) | 29% / 0% / 10% / 61% | 0% | 19.419 (14.170–25.720) | 0% |
| Respuesta tardía | 772 (458–1174) | 70% / 0% / 27% / 4% | 0% | 15.392 (8720–21.030) | 0% |
| Ciega a la vigilancia | 1028 (435–1930) | 37% / 0% / 48% / 16% | 0% | 23.636 (21.900–24.800) | 0% |
| Atención habitual | 676 (373–1047) | 81% / 0% / 16% / 4% | 0% | 3356 (2300–4410) | 0% |
| Experta | 1210 (540–2246) | 20% / 0% / 7% / 74% | 0% | 25.726 (21.900–29.370) | 0% |

## Salud: la partida frente a su contrafactual (verdad)

Colonizaciones **adquiridas en la unidad** (manos, entorno y desagües), infecciones y muertes atribuibles, frente a la misma semilla sin intervenir. En las partidas con cese, el contrafactual se corta en el mismo día.

| Estrategia | Adquiridas | Contrafactual | Evitadas | Infecciones (cf.) | Muertes atribuibles (cf.) | Días-cama perdidos |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 10,4 (2,0–21,0) | 10,4 (2,0–21,0) | 0,0 | 2,4 (2,4) | 0,51 (0,51) | 0,0 |
| Todo al máximo | 0,1 (0,0–1,0) | 2,2 (0,0–5,0) | 2,0 | 0,4 (0,9) | 0,00 (0,01) | 154,4 |
| Razonable rápida | 3,8 (0,0–8,0) | 10,4 (2,0–21,0) | 6,5 | 1,3 (2,4) | 0,16 (0,51) | 0,0 |
| Respuesta tardía | 7,8 (1,0–16,0) | 10,4 (2,0–21,0) | 2,6 | 2,1 (2,4) | 0,30 (0,51) | 0,1 |
| Ciega a la vigilancia | 4,9 (1,0–11,0) | 10,4 (2,0–21,0) | 5,5 | 1,3 (2,4) | 0,13 (0,51) | 0,0 |
| Atención habitual | 9,4 (2,0–20,0) | 10,4 (2,0–21,0) | 0,9 | 2,3 (2,4) | 0,25 (0,51) | 0,0 |
| Experta | 2,9 (0,0–6,0) | 10,4 (2,0–21,0) | 7,5 | 1,0 (2,4) | 0,13 (0,51) | 0,5 |

## Medidores al final

| Estrategia | Confianza | Moral | Reputación |
| --- | --- | --- | --- |
| No hacer nada | 50 (43–58) | 68 (66–69) | 62 (48–70) |
| Todo al máximo | 0 (0–0) | 45 (40–49) | 70 (70–70) |
| Razonable rápida | 60 (51–68) | 63 (60–66) | 71 (66–75) |
| Respuesta tardía | 61 (52–72) | 63 (59–66) | 71 (62–76) |
| Ciega a la vigilancia | 40 (34–45) | 64 (62–65) | 70 (60–72) |
| Atención habitual | 48 (39–56) | 67 (64–69) | 63 (50–70) |
| Experta | 57 (46–69) | 62 (59–64) | 72 (67–75) |

## Detección y alertas (lo que ve el jugador)

| Estrategia | Portadores reales | Detectados | Día de detección del brote (mediana) | Alertas / partida | Falsas alarmas | SIR conocido final |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 14,9 | 21% | 8 (sin detectar: 10%) | 0,32 | 3% | 1,55 |
| Todo al máximo | 1,7 | 80% | 2 (sin detectar: 1%) | 0,03 | 80% | 2,34 |
| Razonable rápida | 8,2 | 54% | 1 (sin detectar: 1%) | 0,22 | 14% | 1,05 |
| Respuesta tardía | 12,4 | 44% | 8 (sin detectar: 8%) | 0,72 | 14% | 2,53 |
| Ciega a la vigilancia | 9,3 | 25% | 8 (sin detectar: 15%) | 0,14 | 7% | 1,07 |
| Atención habitual | 13,9 | 24% | 7 (sin detectar: 10%) | 0,34 | 3% | 1,68 |
| Experta | 7,2 | 63% | 1 (sin detectar: 1%) | 0,31 | 42% | 1,78 |

## Objetivos de estrellas cumplidos

| Estrategia | controlTransmission | earlyDetection | noClosure |
| --- | --- | --- | --- |
| No hacer nada | 12% | 28% | 100% |
| Todo al máximo | 100% | 89% | 1% |
| Razonable rápida | 71% | 85% | 100% |
| Respuesta tardía | 31% | 28% | 100% |
| Ciega a la vigilancia | 64% | 27% | 100% |
| Atención habitual | 20% | 28% | 100% |
| Experta | 81% | 90% | 100% |

## Vías de adquisición (verdad)

Reparto de las colonizaciones adquiridas en la unidad por vía, y colonizados importados por partida.

| Estrategia | Manos | Entorno | Desagües | Material compartido | Importados / partida |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 63% | 5% | 29% | 3% | 2,8 |
| Todo al máximo | 67% | 21% | 8% | 4% | 1,3 |
| Razonable rápida | 50% | 11% | 32% | 7% | 2,8 |
| Respuesta tardía | 57% | 7% | 31% | 4% | 2,8 |
| Ciega a la vigilancia | 50% | 3% | 42% | 6% | 2,8 |
| Atención habitual | 60% | 5% | 31% | 3% | 2,8 |
| Experta | 47% | 11% | 33% | 9% | 2,8 |

## Comparaciones pareadas (misma semilla)

| Comparación | Gana la primera | Diferencia media de puntuación |
| --- | --- | --- |
| Razonable rápida frente a No hacer nada | 79% | 584 |
| Experta frente a Razonable rápida | 47% | 69 |
| Razonable rápida frente a Respuesta tardía | 75% | 369 |
| Razonable rápida frente a Ciega a la vigilancia | 71% | 113 |
| Razonable rápida frente a Todo al máximo | 97% | 1016 |

_Tiempo: 250.9 s en 15 hilos; 2293 ms por partida (incluido el debrief)._
