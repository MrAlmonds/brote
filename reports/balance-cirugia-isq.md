# Balance — escenario `cirugia-isq`

Monte Carlo headless con **200 semillas** (1–200) × 7 estrategias, 84 días por partida, con la misión dentro del hospital completo. Generado con `npm run balance -- --n 200`.

> Las tasas principales están calibradas con estudios publicados (ver `reports/calibration.md`); el resto de parámetros epidemiológicos son orientativos (`REF_TODO`). Este informe mide el **equilibrio del juego**, no estima nada del mundo real. Los costes, medidores y puntuación son parámetros de diseño.

## Criterios de SPEC §7

| Criterio | Medida | Resultado |
| --- | --- | --- |
| (a) No hacer nada pierde casi siempre (≤ 1 estrella) | 100% de las semillas (umbral 80%) | ✅ |
| (b) Todo al máximo también sale mal (cese o presupuesto negativo) | 100% de las semillas (umbral 80%) | ✅ |
| (c) La razonable gana con 2–3 estrellas en la mayoría de semillas | 76% con ≥ 2 estrellas (umbral 60%); cesada en 0% (máx. 10%) | ✅ |
| (d) El azar importa, pero no decide | CV de la puntuación 0,38 (mín. 0.05); estrella más frecuente 38% (máx. 95%); razonable con ≥ estrellas que nada en 100% (mín. 90%), con más puntuación en 99% (mín. 70%); diferencia pareada 1026,9 (IC 95 % desde 953,5, debe ser > 0) | ✅ |

## Resultado por estrategia

Media y, entre paréntesis, percentiles 10–90 entre semillas.

| Estrategia | Puntuación | Estrellas 0/1/2/3 | Cesado | € gastados | Presupuesto final < 0 |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 348 (210–580) | 100% / 0% / 0% / 1% | 0% | 0 (0–0) | 0% |
| Todo al máximo | 521 (329–753) | 100% / 0% / 0% / 0% | 100% (confianza 100%, reputación 0%) | 11.944 (9288–15.440) | 0% |
| Razonable rápida | 1375 (735–2124) | 22% / 2% / 38% / 38% | 0% | 45.929 (38.504–52.958) | 0% |
| Respuesta tardía | 800 (307–1267) | 68% / 1% / 13% / 19% | 2% (confianza 2%, reputación 0%) | 32.976 (26.118–38.714) | 0% |
| Ciega a la vigilancia | 906 (228–1588) | 49% / 0% / 16% / 36% | 9% (confianza 9%, reputación 0%) | 20.310 (18.870–21.570) | 0% |
| Atención habitual | 423 (109–737) | 98% / 0% / 1% / 2% | 0% | 1265 (832–1788) | 0% |
| Experta | 1408 (698–2141) | 18% / 3% / 53% / 26% | 3% (confianza 3%, reputación 0%) | 56.092 (49.344–61.960) | 0% |

## Salud: la partida frente a su contrafactual (verdad)

Colonizaciones **adquiridas en la unidad** (manos, entorno y desagües), infecciones y muertes atribuibles, frente a la misma semilla sin intervenir. En las partidas con cese, el contrafactual se corta en el mismo día.

| Estrategia | Adquiridas | Contrafactual | Evitadas | Infecciones (cf.) | Muertes atribuibles (cf.) | Días-cama perdidos |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 16,9 (10,0–26,0) | 16,9 (10,0–26,0) | 0,0 | 17,0 (17,0) | 0,19 (0,19) | 0,0 |
| Todo al máximo | 0,2 (0,0–1,0) | 3,1 (0,0–6,0) | 2,9 | 1,1 (2,7) | 0,00 (0,02) | 436,6 |
| Razonable rápida | 5,9 (2,0–10,0) | 16,9 (10,0–26,0) | 11,0 | 8,1 (17,0) | 0,04 (0,19) | 271,9 |
| Respuesta tardía | 10,5 (5,0–17,0) | 16,9 (10,0–26,0) | 6,5 | 12,2 (17,0) | 0,12 (0,19) | 188,2 |
| Ciega a la vigilancia | 8,3 (4,0–12,0) | 16,8 (9,0–26,0) | 8,6 | 13,7 (16,9) | 0,09 (0,19) | 0,0 |
| Atención habitual | 16,2 (8,0–25,0) | 16,9 (10,0–26,0) | 0,7 | 16,7 (17,0) | 0,10 (0,19) | 0,0 |
| Experta | 5,1 (2,0–9,0) | 16,9 (10,0–26,0) | 11,8 | 7,4 (17,0) | 0,04 (0,19) | 364,5 |

## Medidores al final

| Estrategia | Confianza | Moral | Reputación |
| --- | --- | --- | --- |
| No hacer nada | 27 (17–37) | 57 (54–61) | 40 (32–50) |
| Todo al máximo | 0 (0–0) | 42 (29–49) | 63 (58–70) |
| Razonable rápida | 36 (23–50) | 46 (41–51) | 71 (64–77) |
| Respuesta tardía | 29 (14–44) | 47 (42–52) | 54 (43–68) |
| Ciega a la vigilancia | 17 (1–31) | 53 (51–57) | 58 (55–64) |
| Atención habitual | 26 (16–35) | 54 (50–59) | 39 (32–50) |
| Experta | 25 (10–40) | 46 (42–50) | 68 (58–77) |

## Detección y alertas (lo que ve el jugador)

| Estrategia | Portadores reales | Detectados | Día de detección del brote (mediana) | Alertas / partida | Falsas alarmas | SIR conocido final |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 53,6 | 19% | 10 (sin detectar: 1%) | 1,19 | 53% | 1,07 |
| Todo al máximo | 4,7 | 85% | 1 (sin detectar: 89%) | 0,03 | 100% | 3,03 |
| Razonable rápida | 37,2 | 81% | 1 (sin detectar: 1%) | 1,19 | 71% | 1,03 |
| Respuesta tardía | 43,6 | 59% | 9 (sin detectar: 1%) | 1,69 | 60% | 1,68 |
| Ciega a la vigilancia | 44,2 | 34% | 9 (sin detectar: 1%) | 2,60 | 74% | 1,72 |
| Atención habitual | 52,8 | 20% | 10 (sin detectar: 0%) | 1,35 | 57% | 1,10 |
| Experta | 34,8 | 86% | 0 (sin detectar: 4%) | 0,87 | 79% | 1,28 |

## Objetivos de estrellas cumplidos

| Estrategia | controlTransmission | earlyDetection | sustainableCare |
| --- | --- | --- | --- |
| No hacer nada | 1% | 62% | 100% |
| Todo al máximo | 100% | 97% | 0% |
| Razonable rápida | 78% | 91% | 58% |
| Respuesta tardía | 33% | 64% | 88% |
| Ciega a la vigilancia | 56% | 70% | 100% |
| Atención habitual | 3% | 68% | 100% |
| Experta | 84% | 94% | 32% |

## Vías de adquisición (verdad)

Reparto de las colonizaciones adquiridas en la unidad por vía, y colonizados importados por partida.

| Estrategia | Manos | Entorno | Desagües | Material compartido | Importados / partida |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 81% | 10% | 0% | 8% | 28,2 |
| Todo al máximo | 55% | 0% | 0% | 45% | 3,5 |
| Razonable rápida | 56% | 26% | 0% | 19% | 25,1 |
| Respuesta tardía | 72% | 17% | 0% | 12% | 25,9 |
| Ciega a la vigilancia | 67% | 16% | 0% | 17% | 28,1 |
| Atención habitual | 81% | 10% | 0% | 9% | 28,3 |
| Experta | 64% | 13% | 0% | 23% | 24,0 |

## Comparaciones pareadas (misma semilla)

| Comparación | Gana la primera | Diferencia media de puntuación |
| --- | --- | --- |
| Razonable rápida frente a No hacer nada | 99% | 1027 |
| Experta frente a Razonable rápida | 53% | 33 |
| Razonable rápida frente a Respuesta tardía | 93% | 575 |
| Razonable rápida frente a Ciega a la vigilancia | 91% | 469 |
| Razonable rápida frente a Todo al máximo | 97% | 855 |

_Tiempo: 338.4 s en 14 hilos; 2889 ms por partida (incluido el debrief)._
