# Balance — escenario `geriatria-cdiff`

Monte Carlo headless con **200 semillas** (1–200) × 7 estrategias, 84 días por partida, con la misión dentro del hospital completo. Generado con `npm run balance -- --n 200`.

> Las tasas principales están calibradas con estudios publicados (ver `reports/calibration.md`); el resto de parámetros epidemiológicos son orientativos (`REF_TODO`). Este informe mide el **equilibrio del juego**, no estima nada del mundo real. Los costes, medidores y puntuación son parámetros de diseño.

## Criterios de SPEC §7

| Criterio | Medida | Resultado |
| --- | --- | --- |
| (a) No hacer nada pierde casi siempre (≤ 1 estrella) | 100% de las semillas (umbral 80%) | ✅ |
| (b) Todo al máximo también sale mal (cese o presupuesto negativo) | 100% de las semillas (umbral 80%) | ✅ |
| (c) La razonable gana con 2–3 estrellas en la mayoría de semillas | 89% con ≥ 2 estrellas (umbral 60%); cesada en 5% (máx. 10%) | ✅ |
| (d) El azar importa, pero no decide | CV de la puntuación 0,24 (mín. 0.05); estrella más frecuente 73% (máx. 95%); razonable con ≥ estrellas que nada en 100% (mín. 90%), con más puntuación en 100% (mín. 70%); diferencia pareada 2514,2 (IC 95 % desde 2412,8, debe ser > 0) | ✅ |

## Resultado por estrategia

Media y, entre paréntesis, percentiles 10–90 entre semillas.

| Estrategia | Puntuación | Estrellas 0/1/2/3 | Cesado | € gastados | Presupuesto final < 0 |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 398 (188–548) | 100% / 0% / 0% / 0% | 72% (confianza 72%, reputación 0%) | 0 (0–0) | 0% |
| Todo al máximo | 1139 (545–1742) | 100% / 0% / 0% / 0% | 100% (confianza 100%, reputación 0%) | 17.319 (13.780–20.925) | 0% |
| Razonable rápida | 2912 (2021–3830) | 12% / 0% / 16% / 73% | 5% (confianza 5%, reputación 0%) | 42.362 (34.200–50.470) | 0% |
| Respuesta tardía | 1931 (1381–2490) | 73% / 0% / 14% / 13% | 28% (confianza 28%, reputación 0%) | 32.225 (26.020–38.370) | 0% |
| Ciega a la vigilancia | 2331 (1340–3395) | 71% / 0% / 17% / 13% | 18% (confianza 18%, reputación 0%) | 19.483 (18.160–20.560) | 0% |
| Atención habitual | 613 (246–1078) | 100% / 0% / 0% / 0% | 83% (confianza 83%, reputación 0%) | 4812 (3860–6000) | 0% |
| Experta | 3207 (2310–4156) | 18% / 0% / 5% / 78% | 17% (confianza 17%, reputación 0%) | 44.855 (38.170–50.830) | 0% |

## Salud: la partida frente a su contrafactual (verdad)

Colonizaciones **adquiridas en la unidad** (manos, entorno y desagües), infecciones y muertes atribuibles, frente a la misma semilla sin intervenir. En las partidas con cese, el contrafactual se corta en el mismo día.

| Estrategia | Adquiridas | Contrafactual | Evitadas | Infecciones (cf.) | Muertes atribuibles (cf.) | Días-cama perdidos |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 63,2 (50,0–77,0) | 63,2 (50,0–77,0) | 0,0 | 21,8 (21,8) | 1,24 (1,24) | 0,0 |
| Todo al máximo | 0,3 (0,0–1,0) | 20,9 (10,0–31,0) | 20,6 | 1,1 (6,5) | 0,06 (0,24) | 455,1 |
| Razonable rápida | 24,0 (14,0–36,0) | 72,4 (62,0–85,0) | 48,4 | 11,0 (25,2) | 0,43 (1,54) | 168,7 |
| Respuesta tardía | 38,5 (28,0–50,0) | 70,6 (58,0–82,0) | 32,1 | 16,0 (24,4) | 0,83 (1,48) | 135,7 |
| Ciega a la vigilancia | 40,6 (26,0–55,0) | 71,1 (58,0–84,0) | 30,5 | 13,0 (24,7) | 0,41 (1,49) | 0,0 |
| Atención habitual | 58,4 (46,0–72,0) | 61,1 (46,0–76,0) | 2,7 | 20,0 (21,0) | 0,62 (1,18) | 0,0 |
| Experta | 18,0 (10,0–28,0) | 71,0 (60,0–84,0) | 53,0 | 7,9 (24,7) | 0,29 (1,49) | 201,4 |

## Medidores al final

| Estrategia | Confianza | Moral | Reputación |
| --- | --- | --- | --- |
| No hacer nada | 2 (0–8) | 44 (41–48) | 37 (32–42) |
| Todo al máximo | 0 (0–0) | 33 (25–40) | 65 (61–68) |
| Razonable rápida | 25 (5–49) | 27 (19–36) | 72 (64–77) |
| Respuesta tardía | 10 (0–25) | 25 (17–33) | 56 (42–66) |
| Ciega a la vigilancia | 15 (0–32) | 42 (38–46) | 58 (55–64) |
| Atención habitual | 1 (0–6) | 31 (23–39) | 38 (32–42) |
| Experta | 16 (0–37) | 26 (19–34) | 69 (58–77) |

## Detección y alertas (lo que ve el jugador)

| Estrategia | Portadores reales | Detectados | Día de detección del brote (mediana) | Alertas / partida | Falsas alarmas | SIR conocido final |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 79,5 | 25% | 6 (sin detectar: 0%) | 4,42 | 5% | 7,22 |
| Todo al máximo | 5,2 | 78% | 2 (sin detectar: 4%) | 0,03 | 67% | 6,43 |
| Razonable rápida | 42,2 | 68% | 2 (sin detectar: 0%) | 1,89 | 21% | 7,34 |
| Respuesta tardía | 56,9 | 54% | 6 (sin detectar: 0%) | 3,23 | 10% | 9,40 |
| Ciega a la vigilancia | 59,9 | 28% | 7 (sin detectar: 0%) | 2,50 | 12% | 5,40 |
| Atención habitual | 74,4 | 26% | 6 (sin detectar: 0%) | 4,45 | 6% | 7,50 |
| Experta | 36,0 | 73% | 1 (sin detectar: 0%) | 1,14 | 22% | 7,15 |

## Objetivos de estrellas cumplidos

| Estrategia | controlTransmission | earlyDetection | noClosure |
| --- | --- | --- | --- |
| No hacer nada | 0% | 56% | 100% |
| Todo al máximo | 100% | 92% | 0% |
| Razonable rápida | 94% | 83% | 100% |
| Respuesta tardía | 31% | 56% | 100% |
| Ciega a la vigilancia | 30% | 53% | 100% |
| Atención habitual | 0% | 61% | 100% |
| Experta | 99% | 95% | 100% |

## Vías de adquisición (verdad)

Reparto de las colonizaciones adquiridas en la unidad por vía, y colonizados importados por partida.

| Estrategia | Manos | Entorno | Desagües | Material compartido | Importados / partida |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 96% | 3% | 0% | 1% | 10,8 |
| Todo al máximo | 45% | 0% | 0% | 55% | 3,1 |
| Razonable rápida | 91% | 4% | 0% | 5% | 11,3 |
| Respuesta tardía | 94% | 3% | 0% | 3% | 11,1 |
| Ciega a la vigilancia | 97% | 0% | 0% | 3% | 12,0 |
| Atención habitual | 96% | 3% | 0% | 1% | 10,6 |
| Experta | 89% | 4% | 0% | 8% | 11,2 |

## Comparaciones pareadas (misma semilla)

| Comparación | Gana la primera | Diferencia media de puntuación |
| --- | --- | --- |
| Razonable rápida frente a No hacer nada | 100% | 2514 |
| Experta frente a Razonable rápida | 68% | 295 |
| Razonable rápida frente a Respuesta tardía | 91% | 982 |
| Razonable rápida frente a Ciega a la vigilancia | 78% | 581 |
| Razonable rápida frente a Todo al máximo | 100% | 1773 |

_Tiempo: 697.8 s en 3 hilos; 1329 ms por partida (incluido el debrief)._
