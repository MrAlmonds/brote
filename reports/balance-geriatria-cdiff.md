# Balance — escenario `geriatria-cdiff`

Monte Carlo headless con **150 semillas** (1–150) × 7 estrategias, 84 días por partida, con la misión dentro del hospital completo. Generado con `npm run balance -- --n 150`.

> Las tasas principales están calibradas con estudios publicados (ver `reports/calibration.md`); el resto de parámetros epidemiológicos son orientativos (`REF_TODO`). Este informe mide el **equilibrio del juego**, no estima nada del mundo real. Los costes, medidores y puntuación son parámetros de diseño.

## Criterios de SPEC §7

| Criterio | Medida | Resultado |
| --- | --- | --- |
| (a) No hacer nada pierde casi siempre (≤ 1 estrella) | 100% de las semillas (umbral 80%) | ✅ |
| (b) Todo al máximo también sale mal (cese o presupuesto negativo) | 100% de las semillas (umbral 80%) | ✅ |
| (c) La razonable gana con 2–3 estrellas en la mayoría de semillas | 73% con ≥ 2 estrellas (umbral 60%); cesada en 9% (máx. 10%) | ✅ |
| (d) El azar importa, pero no decide | CV de la puntuación 0,25 (mín. 0.05); estrella más frecuente 41% (máx. 95%); razonable con ≥ estrellas que nada en 100% (mín. 90%), con más puntuación en 100% (mín. 70%); diferencia pareada 2504,6 (IC 95 % desde 2396,0, debe ser > 0) | ✅ |

## Resultado por estrategia

Media y, entre paréntesis, percentiles 10–90 entre semillas.

| Estrategia | Puntuación | Estrellas 0/1/2/3 | Cesado | € gastados | Presupuesto final < 0 |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 238 (0–432) | 100% / 0% / 0% / 0% | 78% (confianza 78%, reputación 0%) | 0 (0–0) | 0% |
| Todo al máximo | 864 (362–1433) | 100% / 0% / 0% / 0% | 100% (confianza 100%, reputación 0%) | 11.820 (9665–15.135) | 0% |
| Razonable rápida | 2742 (1908–3606) | 17% / 11% / 41% / 31% | 9% (confianza 9%, reputación 0%) | 40.063 (32.230–47.470) | 0% |
| Respuesta tardía | 1515 (965–2168) | 87% / 1% / 6% / 6% | 46% (confianza 46%, reputación 0%) | 32.164 (24.315–38.455) | 0% |
| Ciega a la vigilancia | 2122 (1143–3136) | 73% / 0% / 17% / 11% | 21% (confianza 21%, reputación 0%) | 19.471 (18.200–20.710) | 0% |
| Atención habitual | 411 (0–841) | 100% / 0% / 0% / 0% | 86% (confianza 86%, reputación 0%) | 4783 (3890–5770) | 0% |
| Experta | 2918 (2026–3820) | 35% / 4% / 43% / 19% | 34% (confianza 34%, reputación 0%) | 43.904 (37.075–50.155) | 0% |

## Salud: la partida frente a su contrafactual (verdad)

Colonizaciones **adquiridas en la unidad** (manos, entorno y desagües), infecciones y muertes atribuibles, frente a la misma semilla sin intervenir. En las partidas con cese, el contrafactual se corta en el mismo día.

| Estrategia | Adquiridas | Contrafactual | Evitadas | Infecciones (cf.) | Muertes atribuibles (cf.) | Días-cama perdidos |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 62,9 (52,0–77,0) | 62,9 (52,0–77,0) | 0,0 | 21,7 (21,7) | 1,24 (1,24) | 0,0 |
| Todo al máximo | 0,3 (0,0–1,0) | 15,1 (6,0–24,0) | 14,8 | 0,9 (4,7) | 0,03 (0,13) | 342,1 |
| Razonable rápida | 25,0 (14,0–36,0) | 72,4 (61,0–84,0) | 47,4 | 11,3 (25,0) | 0,45 (1,55) | 170,2 |
| Respuesta tardía | 41,4 (29,0–53,0) | 69,3 (56,0–81,0) | 27,9 | 16,8 (23,9) | 0,85 (1,43) | 130,6 |
| Ciega a la vigilancia | 40,5 (27,0–53,0) | 71,3 (58,0–83,0) | 30,8 | 13,3 (24,6) | 0,43 (1,52) | 0,0 |
| Atención habitual | 58,2 (47,0–71,0) | 60,6 (48,0–74,0) | 2,4 | 20,2 (20,8) | 0,67 (1,15) | 0,0 |
| Experta | 20,0 (10,0–30,0) | 69,0 (56,0–82,0) | 48,9 | 8,5 (23,8) | 0,25 (1,43) | 200,5 |

## Medidores al final

| Estrategia | Confianza | Moral | Reputación |
| --- | --- | --- | --- |
| No hacer nada | 2 (0–7) | 44 (41–48) | 37 (32–40) |
| Todo al máximo | 0 (0–0) | 35 (28–42) | 63 (56–68) |
| Razonable rápida | 23 (3–42) | 28 (20–35) | 70 (58–77) |
| Respuesta tardía | 7 (0–23) | 26 (18–34) | 55 (44–67) |
| Ciega a la vigilancia | 14 (0–32) | 42 (39–47) | 58 (55–62) |
| Atención habitual | 1 (0–2) | 30 (21–38) | 38 (32–42) |
| Experta | 12 (0–29) | 27 (20–34) | 66 (56–75) |

## Detección y alertas (lo que ve el jugador)

| Estrategia | Portadores reales | Detectados | Día de detección del brote (mediana) | Alertas / partida | Falsas alarmas | SIR conocido final |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 79,2 | 25% | 7 (sin detectar: 0%) | 4,51 | 6% | 7,28 |
| Todo al máximo | 4,6 | 76% | 2 (sin detectar: 7%) | 0,03 | 80% | 6,92 |
| Razonable rápida | 43,3 | 68% | 2 (sin detectar: 0%) | 2,06 | 19% | 7,64 |
| Respuesta tardía | 59,2 | 54% | 7 (sin detectar: 0%) | 3,43 | 10% | 10,11 |
| Ciega a la vigilancia | 59,9 | 28% | 8 (sin detectar: 0%) | 2,69 | 12% | 5,58 |
| Atención habitual | 74,1 | 26% | 6 (sin detectar: 0%) | 4,58 | 6% | 7,66 |
| Experta | 37,6 | 74% | 1 (sin detectar: 0%) | 1,37 | 16% | 8,07 |

## Objetivos de estrellas cumplidos

| Estrategia | controlTransmission | earlyDetection | sustainableCare |
| --- | --- | --- | --- |
| No hacer nada | 0% | 55% | 100% |
| Todo al máximo | 100% | 87% | 0% |
| Razonable rápida | 91% | 81% | 39% |
| Respuesta tardía | 15% | 55% | 59% |
| Ciega a la vigilancia | 27% | 48% | 99% |
| Atención habitual | 0% | 57% | 77% |
| Experta | 96% | 94% | 25% |

## Vías de adquisición (verdad)

Reparto de las colonizaciones adquiridas en la unidad por vía, y colonizados importados por partida.

| Estrategia | Manos | Entorno | Desagües | Material compartido | Importados / partida |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 96% | 3% | 0% | 1% | 10,9 |
| Todo al máximo | 43% | 0% | 0% | 57% | 3,2 |
| Razonable rápida | 90% | 4% | 0% | 5% | 11,6 |
| Respuesta tardía | 94% | 3% | 0% | 3% | 11,1 |
| Ciega a la vigilancia | 97% | 0% | 0% | 3% | 12,2 |
| Atención habitual | 95% | 3% | 0% | 2% | 10,6 |
| Experta | 91% | 3% | 0% | 6% | 11,1 |

## Comparaciones pareadas (misma semilla)

| Comparación | Gana la primera | Diferencia media de puntuación |
| --- | --- | --- |
| Razonable rápida frente a No hacer nada | 100% | 2505 |
| Experta frente a Razonable rápida | 66% | 175 |
| Razonable rápida frente a Respuesta tardía | 95% | 1227 |
| Razonable rápida frente a Ciega a la vigilancia | 77% | 620 |
| Razonable rápida frente a Todo al máximo | 100% | 1879 |

_Tiempo: 572.7 s en 3 hilos; 1453 ms por partida (incluido el debrief)._
