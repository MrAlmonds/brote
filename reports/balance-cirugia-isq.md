# Balance — escenario `cirugia-isq`

Monte Carlo headless con **200 semillas** (1–200) × 7 estrategias, 84 días por partida, con la misión dentro del hospital completo. Generado con `npm run balance -- --n 200`.

> Las tasas principales están calibradas con estudios publicados (ver `reports/calibration.md`); el resto de parámetros epidemiológicos son orientativos (`REF_TODO`). Este informe mide el **equilibrio del juego**, no estima nada del mundo real. Los costes, medidores y puntuación son parámetros de diseño.

## Criterios de SPEC §7

| Criterio | Medida | Resultado |
| --- | --- | --- |
| (a) No hacer nada pierde casi siempre (≤ 1 estrella) | 100% de las semillas (umbral 80%) | ✅ |
| (b) Todo al máximo también sale mal (cese o presupuesto negativo) | 100% de las semillas (umbral 80%) | ✅ |
| (c) La razonable gana con 2–3 estrellas en la mayoría de semillas | 78% con ≥ 2 estrellas (umbral 60%); cesada en 0% (máx. 10%) | ✅ |
| (d) El azar importa, pero no decide | CV de la puntuación 0,35 (mín. 0.05); estrella más frecuente 72% (máx. 95%); razonable con ≥ estrellas que nada en 100% (mín. 90%), con más puntuación en 98% (mín. 70%); diferencia pareada 881,2 (IC 95 % desde 810,5, debe ser > 0) | ✅ |

## Resultado por estrategia

Media y, entre paréntesis, percentiles 10–90 entre semillas.

| Estrategia | Puntuación | Estrellas 0/1/2/3 | Cesado | € gastados | Presupuesto final < 0 |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 560 (461–594) | 100% / 0% / 0% / 1% | 0% | 0 (0–0) | 0% |
| Todo al máximo | 620 (337–930) | 100% / 0% / 0% / 0% | 100% (confianza 100%, reputación 0%) | 16.503 (12.270–19.904) | 0% |
| Razonable rápida | 1441 (842–2201) | 23% / 0% / 6% / 72% | 0% | 47.728 (41.320–54.554) | 0% |
| Respuesta tardía | 998 (552–1436) | 67% / 0% / 12% / 22% | 1% (confianza 1%, reputación 0%) | 33.864 (28.436–40.090) | 0% |
| Ciega a la vigilancia | 1080 (459–1699) | 51% / 0% / 17% / 33% | 7% (confianza 7%, reputación 0%) | 20.307 (18.870–21.470) | 0% |
| Atención habitual | 597 (319–855) | 99% / 0% / 1% / 1% | 0% | 1262 (800–1784) | 0% |
| Experta | 1451 (771–2226) | 15% / 0% / 8% / 78% | 2% (confianza 2%, reputación 0%) | 57.938 (51.516–64.344) | 0% |

## Salud: la partida frente a su contrafactual (verdad)

Colonizaciones **adquiridas en la unidad** (manos, entorno y desagües), infecciones y muertes atribuibles, frente a la misma semilla sin intervenir. En las partidas con cese, el contrafactual se corta en el mismo día.

| Estrategia | Adquiridas | Contrafactual | Evitadas | Infecciones (cf.) | Muertes atribuibles (cf.) | Días-cama perdidos |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 16,5 (9,0–26,0) | 16,5 (9,0–26,0) | 0,0 | 17,0 (17,0) | 0,20 (0,20) | 0,0 |
| Todo al máximo | 0,2 (0,0–1,0) | 4,9 (1,0–9,0) | 4,7 | 1,3 (4,2) | 0,00 (0,03) | 583,3 |
| Razonable rápida | 5,7 (2,0–10,0) | 16,5 (9,0–26,0) | 10,7 | 8,0 (17,0) | 0,04 (0,20) | 278,9 |
| Respuesta tardía | 10,1 (5,0–16,0) | 16,4 (9,0–26,0) | 6,3 | 12,1 (16,9) | 0,13 (0,20) | 201,6 |
| Ciega a la vigilancia | 8,2 (4,0–13,0) | 16,4 (9,0–26,0) | 8,1 | 13,6 (16,8) | 0,10 (0,20) | 0,0 |
| Atención habitual | 16,1 (8,0–25,0) | 16,5 (9,0–26,0) | 0,4 | 16,8 (17,0) | 0,11 (0,20) | 0,0 |
| Experta | 4,7 (1,0–8,0) | 16,4 (9,0–26,0) | 11,7 | 7,3 (16,9) | 0,05 (0,20) | 373,8 |

## Medidores al final

| Estrategia | Confianza | Moral | Reputación |
| --- | --- | --- | --- |
| No hacer nada | 27 (17–37) | 57 (54–61) | 40 (32–50) |
| Todo al máximo | 0 (0–0) | 38 (28–46) | 65 (61–70) |
| Razonable rápida | 38 (23–53) | 46 (40–51) | 73 (67–79) |
| Respuesta tardía | 31 (16–47) | 46 (41–51) | 60 (46–74) |
| Ciega a la vigilancia | 17 (2–31) | 53 (51–57) | 58 (55–64) |
| Atención habitual | 26 (15–35) | 55 (51–59) | 39 (32–50) |
| Experta | 27 (12–42) | 46 (41–51) | 71 (61–79) |

## Detección y alertas (lo que ve el jugador)

| Estrategia | Portadores reales | Detectados | Día de detección del brote (mediana) | Alertas / partida | Falsas alarmas | SIR conocido final |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 53,2 | 19% | 10 (sin detectar: 1%) | 1,18 | 54% | 1,08 |
| Todo al máximo | 5,3 | 86% | 1 (sin detectar: 87%) | 0,05 | 90% | 2,78 |
| Razonable rápida | 37,1 | 81% | 1 (sin detectar: 2%) | 1,13 | 71% | 1,02 |
| Respuesta tardía | 43,3 | 59% | 9 (sin detectar: 0%) | 1,64 | 63% | 1,67 |
| Ciega a la vigilancia | 44,2 | 34% | 9 (sin detectar: 1%) | 2,56 | 76% | 1,71 |
| Atención habitual | 52,7 | 20% | 10 (sin detectar: 0%) | 1,30 | 55% | 1,10 |
| Experta | 34,4 | 86% | 0 (sin detectar: 4%) | 0,89 | 81% | 1,26 |

## Objetivos de estrellas cumplidos

| Estrategia | controlTransmission | earlyDetection | noClosure |
| --- | --- | --- | --- |
| No hacer nada | 1% | 61% | 100% |
| Todo al máximo | 100% | 95% | 0% |
| Razonable rápida | 78% | 93% | 100% |
| Respuesta tardía | 33% | 64% | 100% |
| Ciega a la vigilancia | 53% | 68% | 100% |
| Atención habitual | 2% | 65% | 100% |
| Experta | 86% | 92% | 100% |

## Vías de adquisición (verdad)

Reparto de las colonizaciones adquiridas en la unidad por vía, y colonizados importados por partida.

| Estrategia | Manos | Entorno | Desagües | Material compartido | Importados / partida |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 80% | 11% | 0% | 9% | 28,3 |
| Todo al máximo | 50% | 0% | 0% | 50% | 3,8 |
| Razonable rápida | 54% | 27% | 0% | 19% | 25,1 |
| Respuesta tardía | 70% | 17% | 0% | 13% | 25,9 |
| Ciega a la vigilancia | 67% | 16% | 0% | 17% | 28,0 |
| Atención habitual | 81% | 11% | 0% | 9% | 28,3 |
| Experta | 61% | 13% | 0% | 26% | 23,9 |

## Comparaciones pareadas (misma semilla)

| Comparación | Gana la primera | Diferencia media de puntuación |
| --- | --- | --- |
| Razonable rápida frente a No hacer nada | 98% | 881 |
| Experta frente a Razonable rápida | 55% | 9 |
| Razonable rápida frente a Respuesta tardía | 89% | 443 |
| Razonable rápida frente a Ciega a la vigilancia | 85% | 362 |
| Razonable rápida frente a Todo al máximo | 99% | 821 |

_Tiempo: 615.6 s en 3 hilos; 1161 ms por partida (incluido el debrief)._
