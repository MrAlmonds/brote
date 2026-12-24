# Balance — escenario `cirugia-isq`

Monte Carlo headless con **100 semillas** (1–100) × 7 estrategias, 84 días por partida, con la misión dentro del hospital completo. Generado con `npm run balance -- --n 100`.

> Las tasas principales están calibradas con estudios publicados (ver `reports/calibration.md`); el resto de parámetros epidemiológicos son orientativos (`REF_TODO`). Este informe mide el **equilibrio del juego**, no estima nada del mundo real. Los costes, medidores y puntuación son parámetros de diseño.

## Criterios de SPEC §7

| Criterio | Medida | Resultado |
| --- | --- | --- |
| (a) No hacer nada pierde casi siempre (≤ 1 estrella) | 100% de las semillas (umbral 80%) | ✅ |
| (b) Todo al máximo también sale mal (cese o presupuesto negativo) | 100% de las semillas (umbral 80%) | ✅ |
| (c) La razonable gana con 2–3 estrellas en la mayoría de semillas | 71% con ≥ 2 estrellas (umbral 60%); cesada en 0% (máx. 10%) | ✅ |
| (d) El azar importa, pero no decide | CV de la puntuación 0,47 (mín. 0.05); estrella más frecuente 37% (máx. 95%); razonable con ≥ estrellas que nada en 100% (mín. 90%), con más puntuación en 98% (mín. 70%); diferencia pareada 998,0 (IC 95 % desde 876,6, debe ser > 0) | ✅ |

## Resultado por estrategia

Media y, entre paréntesis, percentiles 10–90 entre semillas.

| Estrategia | Puntuación | Estrellas 0/1/2/3 | Cesado | € gastados | Presupuesto final < 0 |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 317 (206–529) | 100% / 0% / 0% / 0% | 3% (confianza 3%, reputación 0%) | 0 (0–0) | 0% |
| Todo al máximo | 539 (346–791) | 100% / 0% / 0% / 0% | 100% (confianza 100%, reputación 0%) | 11.925 (9408–15.602) | 0% |
| Razonable rápida | 1315 (517–2103) | 28% / 1% / 34% / 37% | 0% | 45.163 (38.412–52.066) | 0% |
| Respuesta tardía | 780 (265–1249) | 70% / 5% / 12% / 13% | 5% (confianza 5%, reputación 0%) | 32.333 (26.524–37.454) | 0% |
| Ciega a la vigilancia | 848 (122–1551) | 57% / 0% / 20% / 23% | 29% (confianza 29%, reputación 0%) | 19.891 (18.190–21.470) | 0% |
| Atención habitual | 371 (0–835) | 96% / 0% / 2% / 2% | 1% (confianza 1%, reputación 0%) | 1280 (824–1844) | 0% |
| Experta | 1429 (720–2133) | 15% / 2% / 56% / 27% | 5% (confianza 5%, reputación 0%) | 54.201 (49.404–59.708) | 0% |

## Salud: la partida frente a su contrafactual (verdad)

Colonizaciones **adquiridas en la unidad** (manos, entorno y desagües), infecciones y muertes atribuibles, frente a la misma semilla sin intervenir. En las partidas con cese, el contrafactual se corta en el mismo día.

| Estrategia | Adquiridas | Contrafactual | Evitadas | Infecciones (cf.) | Muertes atribuibles (cf.) | Días-cama perdidos |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 16,2 (8,0–25,0) | 16,2 (8,0–25,0) | 0,0 | 16,9 (16,9) | 0,23 (0,23) | 0,0 |
| Todo al máximo | 0,2 (0,0–1,0) | 3,1 (0,0–7,0) | 2,9 | 1,2 (3,0) | 0,00 (0,01) | 427,2 |
| Razonable rápida | 6,3 (3,0–11,0) | 16,3 (8,0–25,0) | 9,9 | 8,1 (17,0) | 0,06 (0,23) | 272,0 |
| Respuesta tardía | 9,9 (5,0–16,0) | 16,2 (8,0–25,0) | 6,2 | 11,9 (16,9) | 0,13 (0,23) | 196,2 |
| Ciega a la vigilancia | 7,6 (3,0–12,0) | 15,8 (8,0–24,0) | 8,1 | 13,4 (16,5) | 0,12 (0,22) | 0,0 |
| Atención habitual | 16,1 (9,0–25,0) | 16,3 (8,0–25,0) | 0,2 | 17,0 (17,0) | 0,13 (0,23) | 0,0 |
| Experta | 4,7 (2,0–8,0) | 16,2 (8,0–25,0) | 11,6 | 7,0 (16,9) | 0,05 (0,23) | 365,4 |

## Medidores al final

| Estrategia | Confianza | Moral | Reputación |
| --- | --- | --- | --- |
| No hacer nada | 17 (6–28) | 57 (54–60) | 39 (32–48) |
| Todo al máximo | 0 (0–0) | 42 (30–50) | 63 (58–70) |
| Razonable rápida | 28 (14–46) | 46 (41–52) | 69 (58–77) |
| Respuesta tardía | 22 (6–39) | 47 (41–52) | 55 (44–72) |
| Ciega a la vigilancia | 10 (0–23) | 53 (50–56) | 58 (54–64) |
| Atención habitual | 24 (12–33) | 54 (50–59) | 38 (32–50) |
| Experta | 20 (3–38) | 46 (42–50) | 69 (58–77) |

## Detección y alertas (lo que ve el jugador)

| Estrategia | Portadores reales | Detectados | Día de detección del brote (mediana) | Alertas / partida | Falsas alarmas | SIR conocido final |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 53,3 | 20% | 11 (sin detectar: 3%) | 1,22 | 61% | 1,14 |
| Todo al máximo | 4,8 | 83% | 0 (sin detectar: 86%) | 0,03 | 100% | 3,17 |
| Razonable rápida | 38,3 | 80% | 1 (sin detectar: 0%) | 1,18 | 66% | 1,06 |
| Respuesta tardía | 43,3 | 59% | 11 (sin detectar: 0%) | 1,61 | 63% | 1,69 |
| Ciega a la vigilancia | 43,2 | 35% | 8 (sin detectar: 7%) | 2,58 | 78% | 1,76 |
| Atención habitual | 53,3 | 21% | 11 (sin detectar: 0%) | 1,30 | 56% | 1,14 |
| Experta | 35,2 | 86% | 0 (sin detectar: 2%) | 0,81 | 77% | 1,24 |

## Objetivos de estrellas cumplidos

| Estrategia | controlTransmission | earlyDetection | sustainableCare |
| --- | --- | --- | --- |
| No hacer nada | 0% | 57% | 100% |
| Todo al máximo | 100% | 98% | 0% |
| Razonable rápida | 72% | 90% | 61% |
| Respuesta tardía | 31% | 58% | 78% |
| Ciega a la vigilancia | 57% | 61% | 100% |
| Atención habitual | 4% | 59% | 100% |
| Experta | 89% | 97% | 31% |

## Vías de adquisición (verdad)

Reparto de las colonizaciones adquiridas en la unidad por vía, y colonizados importados por partida.

| Estrategia | Manos | Entorno | Desagües | Material compartido | Importados / partida |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 81% | 11% | 0% | 7% | 28,2 |
| Todo al máximo | 56% | 0% | 0% | 44% | 3,7 |
| Razonable rápida | 55% | 26% | 0% | 19% | 25,2 |
| Respuesta tardía | 69% | 18% | 0% | 13% | 25,7 |
| Ciega a la vigilancia | 65% | 18% | 0% | 16% | 27,6 |
| Atención habitual | 81% | 12% | 0% | 7% | 28,4 |
| Experta | 62% | 14% | 0% | 24% | 24,3 |

## Comparaciones pareadas (misma semilla)

| Comparación | Gana la primera | Diferencia media de puntuación |
| --- | --- | --- |
| Razonable rápida frente a No hacer nada | 98% | 998 |
| Experta frente a Razonable rápida | 63% | 114 |
| Razonable rápida frente a Respuesta tardía | 91% | 535 |
| Razonable rápida frente a Ciega a la vigilancia | 89% | 467 |
| Razonable rápida frente a Todo al máximo | 90% | 776 |

_Tiempo: 557.7 s en 3 hilos; 2093 ms por partida (incluido el debrief)._
