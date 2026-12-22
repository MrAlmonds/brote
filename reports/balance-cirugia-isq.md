# Balance — escenario `cirugia-isq`

Monte Carlo headless con **150 semillas** (1–150) × 7 estrategias, 84 días por partida, con la misión dentro del hospital completo. Generado con `npm run balance -- --n 150`.

> Las tasas principales están calibradas con estudios publicados (ver `reports/calibration.md`); el resto de parámetros epidemiológicos son orientativos (`REF_TODO`). Este informe mide el **equilibrio del juego**, no estima nada del mundo real. Los costes, medidores y puntuación son parámetros de diseño.

## Criterios de SPEC §7

| Criterio | Medida | Resultado |
| --- | --- | --- |
| (a) No hacer nada pierde casi siempre (≤ 1 estrella) | 100% de las semillas (umbral 80%) | ✅ |
| (b) Todo al máximo también sale mal (cese o presupuesto negativo) | 100% de las semillas (umbral 80%) | ✅ |
| (c) La razonable gana con 2–3 estrellas en la mayoría de semillas | 77% con ≥ 2 estrellas (umbral 60%); cesada en 0% (máx. 10%) | ✅ |
| (d) El azar importa, pero no decide | CV de la puntuación 0,39 (mín. 0.05); estrella más frecuente 45% (máx. 95%); razonable con ≥ estrellas que nada en 100% (mín. 90%), con más puntuación en 99% (mín. 70%); diferencia pareada 1138,9 (IC 95 % desde 1045,5, debe ser > 0) | ✅ |

## Resultado por estrategia

Media y, entre paréntesis, percentiles 10–90 entre semillas.

| Estrategia | Puntuación | Estrellas 0/1/2/3 | Cesado | € gastados | Presupuesto final < 0 |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 343 (222–575) | 100% / 0% / 0% / 0% | 0% | 0 (0–0) | 0% |
| Todo al máximo | 530 (324–750) | 100% / 0% / 0% / 0% | 100% (confianza 100%, reputación 0%) | 11.617 (9330–14.146) | 0% |
| Razonable rápida | 1482 (720–2280) | 21% / 3% / 31% / 45% | 0% | 44.913 (38.582–52.788) | 0% |
| Respuesta tardía | 866 (279–1475) | 71% / 1% / 13% / 14% | 1% (confianza 1%, reputación 0%) | 32.431 (26.512–38.396) | 0% |
| Ciega a la vigilancia | 963 (327–1615) | 45% / 0% / 18% / 37% | 7% (confianza 7%, reputación 0%) | 20.329 (18.770–21.370) | 0% |
| Atención habitual | 412 (114–748) | 99% / 0% / 0% / 1% | 0% | 1307 (776–1796) | 0% |
| Experta | 1592 (971–2280) | 8% / 1% / 63% / 27% | 3% (confianza 3%, reputación 0%) | 54.456 (49.114–60.014) | 0% |

## Salud: la partida frente a su contrafactual (verdad)

Colonizaciones **adquiridas en la unidad** (manos, entorno y desagües), infecciones y muertes atribuibles, frente a la misma semilla sin intervenir. En las partidas con cese, el contrafactual se corta en el mismo día.

| Estrategia | Adquiridas | Contrafactual | Evitadas | Infecciones (cf.) | Muertes atribuibles (cf.) | Días-cama perdidos |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 18,0 (10,0–27,0) | 18,0 (10,0–27,0) | 0,0 | 17,7 (17,7) | 0,22 (0,22) | 0,0 |
| Todo al máximo | 0,2 (0,0–1,0) | 3,1 (1,0–6,0) | 3,0 | 1,1 (2,8) | 0,00 (0,01) | 430,1 |
| Razonable rápida | 6,3 (3,0–10,0) | 18,0 (10,0–27,0) | 11,7 | 7,9 (17,7) | 0,04 (0,22) | 269,0 |
| Respuesta tardía | 11,0 (6,0–17,0) | 18,0 (10,0–27,0) | 7,0 | 12,2 (17,6) | 0,11 (0,22) | 202,5 |
| Ciega a la vigilancia | 8,1 (4,0–13,0) | 17,9 (10,0–27,0) | 9,8 | 14,0 (17,5) | 0,08 (0,22) | 0,0 |
| Atención habitual | 17,0 (10,0–25,0) | 18,0 (10,0–27,0) | 1,1 | 17,5 (17,7) | 0,09 (0,22) | 0,0 |
| Experta | 4,3 (1,0–8,0) | 18,0 (10,0–27,0) | 13,7 | 6,8 (17,6) | 0,03 (0,22) | 366,1 |

## Medidores al final

| Estrategia | Confianza | Moral | Reputación |
| --- | --- | --- | --- |
| No hacer nada | 25 (16–34) | 57 (55–60) | 39 (32–50) |
| Todo al máximo | 0 (0–0) | 43 (33–50) | 63 (57–70) |
| Razonable rápida | 36 (21–51) | 47 (42–52) | 71 (58–77) |
| Respuesta tardía | 29 (12–46) | 47 (42–54) | 54 (43–69) |
| Ciega a la vigilancia | 17 (2–32) | 53 (50–56) | 58 (54–64) |
| Atención habitual | 24 (14–33) | 54 (50–58) | 39 (32–50) |
| Experta | 26 (10–41) | 46 (43–51) | 69 (58–78) |

## Detección y alertas (lo que ve el jugador)

| Estrategia | Portadores reales | Detectados | Día de detección del brote (mediana) | Alertas / partida | Falsas alarmas | SIR conocido final |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 55,3 | 20% | 10 (sin detectar: 0%) | 1,45 | 53% | 1,16 |
| Todo al máximo | 4,6 | 85% | 1 (sin detectar: 86%) | 0,04 | 100% | 3,14 |
| Razonable rápida | 38,1 | 80% | 1 (sin detectar: 1%) | 1,15 | 74% | 0,99 |
| Respuesta tardía | 44,3 | 58% | 10 (sin detectar: 0%) | 1,69 | 58% | 1,70 |
| Ciega a la vigilancia | 44,0 | 36% | 10 (sin detectar: 1%) | 2,69 | 75% | 1,74 |
| Atención habitual | 54,2 | 21% | 10 (sin detectar: 3%) | 1,57 | 54% | 1,21 |
| Experta | 34,4 | 87% | 0 (sin detectar: 1%) | 0,81 | 81% | 1,18 |

## Objetivos de estrellas cumplidos

| Estrategia | controlTransmission | earlyDetection | sustainableCare |
| --- | --- | --- | --- |
| No hacer nada | 0% | 61% | 100% |
| Todo al máximo | 100% | 98% | 0% |
| Razonable rápida | 79% | 90% | 64% |
| Respuesta tardía | 29% | 62% | 86% |
| Ciega a la vigilancia | 61% | 66% | 100% |
| Atención habitual | 1% | 67% | 100% |
| Experta | 94% | 97% | 31% |

## Vías de adquisición (verdad)

Reparto de las colonizaciones adquiridas en la unidad por vía, y colonizados importados por partida.

| Estrategia | Manos | Entorno | Desagües | Material compartido | Importados / partida |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 81% | 11% | 0% | 9% | 28,4 |
| Todo al máximo | 48% | 4% | 0% | 48% | 3,5 |
| Razonable rápida | 54% | 25% | 0% | 22% | 25,2 |
| Respuesta tardía | 72% | 16% | 0% | 12% | 25,9 |
| Ciega a la vigilancia | 62% | 19% | 0% | 19% | 27,8 |
| Atención habitual | 80% | 11% | 0% | 9% | 28,4 |
| Experta | 61% | 12% | 0% | 27% | 24,1 |

## Comparaciones pareadas (misma semilla)

| Comparación | Gana la primera | Diferencia media de puntuación |
| --- | --- | --- |
| Razonable rápida frente a No hacer nada | 99% | 1139 |
| Experta frente a Razonable rápida | 61% | 110 |
| Razonable rápida frente a Respuesta tardía | 95% | 616 |
| Razonable rápida frente a Ciega a la vigilancia | 87% | 518 |
| Razonable rápida frente a Todo al máximo | 97% | 951 |

_Tiempo: 371.0 s en 4 hilos; 1231 ms por partida (incluido el debrief)._
