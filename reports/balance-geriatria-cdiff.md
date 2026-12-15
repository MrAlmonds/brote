# Balance — escenario `geriatria-cdiff`

Monte Carlo headless con **200 semillas** (1–200) × 7 estrategias, 84 días por partida, con la misión dentro del hospital completo. Generado con `npm run balance -- --n 200`.

> Las tasas principales están calibradas con estudios publicados (ver `reports/calibration.md`); el resto de parámetros epidemiológicos son orientativos (`REF_TODO`). Este informe mide el **equilibrio del juego**, no estima nada del mundo real. Los costes, medidores y puntuación son parámetros de diseño.

## Criterios de SPEC §7

| Criterio | Medida | Resultado |
| --- | --- | --- |
| (a) No hacer nada pierde casi siempre (≤ 1 estrella) | 100% de las semillas (umbral 80%) | ✅ |
| (b) Todo al máximo también sale mal (cese o presupuesto negativo) | 100% de las semillas (umbral 80%) | ✅ |
| (c) La razonable gana con 2–3 estrellas en la mayoría de semillas | 90% con ≥ 2 estrellas (umbral 60%); cesada en 7% (máx. 10%) | ✅ |
| (d) El azar importa, pero no decide | CV de la puntuación 0,23 (mín. 0.05); estrella más frecuente 75% (máx. 95%); razonable con ≥ estrellas que nada en 100% (mín. 90%), con más puntuación en 100% (mín. 70%); diferencia pareada 2487,3 (IC 95 % desde 2393,4, debe ser > 0) | ✅ |

## Resultado por estrategia

Media y, entre paréntesis, percentiles 10–90 entre semillas.

| Estrategia | Puntuación | Estrellas 0/1/2/3 | Cesado | € gastados | Presupuesto final < 0 |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 398 (187–558) | 100% / 0% / 0% / 0% | 46% (confianza 46%, reputación 0%) | 0 (0–0) | 0% |
| Todo al máximo | 1119 (511–1701) | 100% / 0% / 0% / 0% | 100% (confianza 100%, reputación 0%) | 17.295 (15.805–20.450) | 0% |
| Razonable rápida | 2885 (2053–3742) | 11% / 0% / 14% / 75% | 7% (confianza 7%, reputación 0%) | 39.247 (30.655–47.530) | 0% |
| Respuesta tardía | 1875 (1273–2477) | 64% / 0% / 20% / 17% | 11% (confianza 11%, reputación 0%) | 32.502 (26.985–37.160) | 0% |
| Ciega a la vigilancia | 2243 (1380–3271) | 68% / 0% / 22% / 11% | 11% (confianza 11%, reputación 0%) | 16.376 (16.510–16.510) | 0% |
| Atención habitual | 590 (230–927) | 100% / 0% / 1% / 0% | 47% (confianza 47%, reputación 0%) | 2358 (1660–3120) | 0% |
| Experta | 3123 (2120–4030) | 31% / 0% / 6% / 64% | 30% (confianza 30%, reputación 0%) | 42.483 (36.665–48.130) | 0% |

## Salud: la partida frente a su contrafactual (verdad)

Colonizaciones **adquiridas en la unidad** (manos, entorno y desagües), infecciones y muertes atribuibles, frente a la misma semilla sin intervenir. En las partidas con cese, el contrafactual se corta en el mismo día.

| Estrategia | Adquiridas | Contrafactual | Evitadas | Infecciones (cf.) | Muertes atribuibles (cf.) | Días-cama perdidos |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 66,0 (53,0–80,0) | 66,0 (53,0–80,0) | 0,0 | 22,7 (22,7) | 1,28 (1,28) | 0,0 |
| Todo al máximo | 0,3 (0,0–1,0) | 21,4 (11,0–31,0) | 21,1 | 1,1 (6,6) | 0,07 (0,24) | 496,0 |
| Razonable rápida | 20,8 (12,0–31,0) | 69,9 (58,0–83,0) | 49,1 | 10,5 (24,1) | 0,62 (1,44) | 172,5 |
| Respuesta tardía | 37,5 (25,0–49,0) | 69,5 (58,0–82,0) | 32,0 | 15,8 (24,0) | 1,07 (1,43) | 147,9 |
| Ciega a la vigilancia | 40,0 (26,0–54,0) | 69,4 (58,0–83,0) | 29,4 | 12,8 (23,9) | 0,70 (1,43) | 0,0 |
| Atención habitual | 62,6 (51,0–76,0) | 66,4 (54,0–79,0) | 3,8 | 21,9 (22,9) | 1,25 (1,33) | 0,0 |
| Experta | 15,4 (8,0–23,0) | 67,7 (55,0–81,0) | 52,3 | 7,3 (23,4) | 0,43 (1,36) | 207,2 |

## Medidores al final

| Estrategia | Confianza | Moral | Reputación |
| --- | --- | --- | --- |
| No hacer nada | 5 (0–18) | 45 (42–49) | 48 (48–48) |
| Todo al máximo | 0 (0–0) | 35 (28–40) | 69 (64–70) |
| Razonable rápida | 22 (5–42) | 27 (19–34) | 69 (63–73) |
| Respuesta tardía | 16 (0–30) | 24 (15–33) | 64 (55–71) |
| Ciega a la vigilancia | 20 (0–38) | 42 (39–47) | 60 (58–64) |
| Atención habitual | 7 (0–20) | 31 (22–39) | 49 (48–48) |
| Experta | 12 (0–29) | 26 (18–35) | 67 (60–73) |

## Detección y alertas (lo que ve el jugador)

| Estrategia | Portadores reales | Detectados | Día de detección del brote (mediana) | Alertas / partida | Falsas alarmas | SIR conocido final |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 83,4 | 25% | 6 (sin detectar: 0%) | 4,78 | 6% | 7,06 |
| Todo al máximo | 4,9 | 77% | 2 (sin detectar: 3%) | 0,03 | 80% | 6,40 |
| Razonable rápida | 39,0 | 68% | 2 (sin detectar: 0%) | 1,60 | 22% | 6,54 |
| Respuesta tardía | 55,7 | 55% | 6 (sin detectar: 0%) | 3,06 | 11% | 9,20 |
| Ciega a la vigilancia | 59,1 | 26% | 8 (sin detectar: 0%) | 2,11 | 11% | 5,04 |
| Atención habitual | 80,2 | 25% | 6 (sin detectar: 0%) | 4,61 | 7% | 6,78 |
| Experta | 32,6 | 74% | 1 (sin detectar: 0%) | 0,86 | 25% | 6,75 |

## Objetivos de estrellas cumplidos

| Estrategia | controlTransmission | earlyDetection | noClosure |
| --- | --- | --- | --- |
| No hacer nada | 0% | 59% | 100% |
| Todo al máximo | 100% | 88% | 0% |
| Razonable rápida | 96% | 84% | 100% |
| Respuesta tardía | 37% | 59% | 100% |
| Ciega a la vigilancia | 33% | 49% | 100% |
| Atención habitual | 1% | 59% | 100% |
| Experta | 99% | 93% | 100% |

## Vías de adquisición (verdad)

Reparto de las colonizaciones adquiridas en la unidad por vía, y colonizados importados por partida.

| Estrategia | Manos | Entorno | Desagües | Material compartido | Importados / partida |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 96% | 3% | 0% | 1% | 11,3 |
| Todo al máximo | 57% | 0% | 0% | 43% | 2,9 |
| Razonable rápida | 90% | 4% | 0% | 6% | 11,3 |
| Respuesta tardía | 94% | 3% | 0% | 3% | 11,2 |
| Ciega a la vigilancia | 96% | 0% | 0% | 3% | 12,0 |
| Atención habitual | 96% | 3% | 0% | 2% | 11,4 |
| Experta | 88% | 3% | 0% | 8% | 11,0 |

## Comparaciones pareadas (misma semilla)

| Comparación | Gana la primera | Diferencia media de puntuación |
| --- | --- | --- |
| Razonable rápida frente a No hacer nada | 100% | 2487 |
| Experta frente a Razonable rápida | 69% | 238 |
| Razonable rápida frente a Respuesta tardía | 93% | 1010 |
| Razonable rápida frente a Ciega a la vigilancia | 80% | 642 |
| Razonable rápida frente a Todo al máximo | 100% | 1766 |

_Tiempo: 279.1 s en 15 hilos; 2596 ms por partida (incluido el debrief)._
