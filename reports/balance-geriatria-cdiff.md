# Balance — escenario `geriatria-cdiff`

Monte Carlo headless con **200 semillas** (1–200) × 7 estrategias, 84 días por partida, con la misión dentro del hospital completo. Generado con `npm run balance -- --n 200`.

> Las tasas principales están calibradas con estudios publicados (ver `reports/calibration.md`); el resto de parámetros epidemiológicos son orientativos (`REF_TODO`). Este informe mide el **equilibrio del juego**, no estima nada del mundo real. Los costes, medidores y puntuación son parámetros de diseño.

## Criterios de SPEC §7

| Criterio | Medida | Resultado |
| --- | --- | --- |
| (a) No hacer nada pierde casi siempre (≤ 1 estrella) | 100% de las semillas (umbral 80%) | ✅ |
| (b) Todo al máximo también sale mal (cese o presupuesto negativo) | 100% de las semillas (umbral 80%) | ✅ |
| (c) La razonable gana con 2–3 estrellas en la mayoría de semillas | 77% con ≥ 2 estrellas (umbral 60%); cesada en 6% (máx. 10%) | ✅ |
| (d) El azar importa, pero no decide | CV de la puntuación 0,26 (mín. 0.05); estrella más frecuente 53% (máx. 95%); razonable con ≥ estrellas que nada en 100% (mín. 90%), con más puntuación en 100% (mín. 70%); diferencia pareada 2513,1 (IC 95 % desde 2412,2, debe ser > 0) | ✅ |

## Resultado por estrategia

Media y, entre paréntesis, percentiles 10–90 entre semillas.

| Estrategia | Puntuación | Estrellas 0/1/2/3 | Cesado | € gastados | Presupuesto final < 0 |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 242 (26–445) | 100% / 0% / 0% / 0% | 73% (confianza 73%, reputación 0%) | 0 (0–0) | 0% |
| Todo al máximo | 845 (348–1413) | 100% / 0% / 0% / 0% | 100% (confianza 100%, reputación 0%) | 11.812 (9650–14.355) | 0% |
| Razonable rápida | 2755 (1904–3743) | 14% / 10% / 53% / 24% | 6% (confianza 6%, reputación 0%) | 40.135 (32.615–48.285) | 0% |
| Respuesta tardía | 1517 (919–2175) | 85% / 2% / 9% / 4% | 40% (confianza 40%, reputación 0%) | 33.138 (27.150–39.070) | 0% |
| Ciega a la vigilancia | 2115 (1153–3197) | 71% / 0% / 16% / 14% | 19% (confianza 19%, reputación 0%) | 19.475 (18.160–20.560) | 0% |
| Atención habitual | 465 (76–946) | 100% / 0% / 0% / 0% | 83% (confianza 83%, reputación 0%) | 4811 (3840–6000) | 0% |
| Experta | 2949 (2114–3886) | 32% / 3% / 46% / 20% | 28% (confianza 28%, reputación 0%) | 44.625 (37.650–51.680) | 0% |

## Salud: la partida frente a su contrafactual (verdad)

Colonizaciones **adquiridas en la unidad** (manos, entorno y desagües), infecciones y muertes atribuibles, frente a la misma semilla sin intervenir. En las partidas con cese, el contrafactual se corta en el mismo día.

| Estrategia | Adquiridas | Contrafactual | Evitadas | Infecciones (cf.) | Muertes atribuibles (cf.) | Días-cama perdidos |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 63,2 (50,0–78,0) | 63,2 (50,0–78,0) | 0,0 | 21,8 (21,8) | 1,24 (1,24) | 0,0 |
| Todo al máximo | 0,3 (0,0–1,0) | 14,7 (6,0–23,0) | 14,4 | 0,9 (4,7) | 0,04 (0,12) | 343,0 |
| Razonable rápida | 25,0 (15,0–37,0) | 72,4 (61,0–86,0) | 47,3 | 11,4 (25,1) | 0,40 (1,53) | 172,6 |
| Respuesta tardía | 41,8 (31,0–53,0) | 69,4 (56,0–81,0) | 27,6 | 16,6 (24,0) | 0,83 (1,45) | 131,7 |
| Ciega a la vigilancia | 40,9 (27,0–53,0) | 71,0 (58,0–84,0) | 30,1 | 13,1 (24,6) | 0,41 (1,50) | 0,0 |
| Atención habitual | 58,7 (46,0–73,0) | 61,4 (46,0–76,0) | 2,7 | 20,1 (21,1) | 0,62 (1,18) | 0,0 |
| Experta | 20,8 (13,0–31,0) | 69,9 (58,0–81,0) | 49,1 | 8,5 (24,2) | 0,26 (1,44) | 197,3 |

## Medidores al final

| Estrategia | Confianza | Moral | Reputación |
| --- | --- | --- | --- |
| No hacer nada | 2 (0–9) | 44 (41–49) | 37 (32–42) |
| Todo al máximo | 0 (0–0) | 35 (27–42) | 63 (56–68) |
| Razonable rápida | 23 (5–46) | 27 (20–35) | 72 (64–77) |
| Respuesta tardía | 8 (0–22) | 26 (18–34) | 56 (44–67) |
| Ciega a la vigilancia | 15 (0–32) | 42 (38–46) | 58 (55–64) |
| Atención habitual | 1 (0–6) | 31 (23–39) | 38 (32–42) |
| Experta | 14 (0–35) | 27 (20–34) | 67 (56–75) |

## Detección y alertas (lo que ve el jugador)

| Estrategia | Portadores reales | Detectados | Día de detección del brote (mediana) | Alertas / partida | Falsas alarmas | SIR conocido final |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 79,5 | 25% | 6 (sin detectar: 0%) | 4,40 | 5% | 7,19 |
| Todo al máximo | 4,5 | 76% | 2 (sin detectar: 6%) | 0,03 | 83% | 6,71 |
| Razonable rápida | 43,1 | 68% | 2 (sin detectar: 0%) | 2,01 | 19% | 7,67 |
| Respuesta tardía | 59,8 | 54% | 6 (sin detectar: 0%) | 3,37 | 9% | 10,09 |
| Ciega a la vigilancia | 60,1 | 28% | 7 (sin detectar: 0%) | 2,57 | 11% | 5,46 |
| Atención habitual | 74,9 | 26% | 6 (sin detectar: 0%) | 4,42 | 6% | 7,46 |
| Experta | 38,5 | 73% | 1 (sin detectar: 0%) | 1,36 | 18% | 7,92 |

## Objetivos de estrellas cumplidos

| Estrategia | controlTransmission | earlyDetection | sustainableCare |
| --- | --- | --- | --- |
| No hacer nada | 0% | 56% | 100% |
| Todo al máximo | 100% | 89% | 0% |
| Razonable rápida | 91% | 83% | 32% |
| Respuesta tardía | 18% | 56% | 56% |
| Ciega a la vigilancia | 29% | 52% | 100% |
| Atención habitual | 0% | 61% | 82% |
| Experta | 94% | 96% | 22% |

## Vías de adquisición (verdad)

Reparto de las colonizaciones adquiridas en la unidad por vía, y colonizados importados por partida.

| Estrategia | Manos | Entorno | Desagües | Material compartido | Importados / partida |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 96% | 3% | 0% | 1% | 10,8 |
| Todo al máximo | 46% | 0% | 0% | 54% | 3,1 |
| Razonable rápida | 91% | 4% | 0% | 5% | 11,4 |
| Respuesta tardía | 94% | 3% | 0% | 3% | 11,0 |
| Ciega a la vigilancia | 97% | 0% | 0% | 3% | 12,0 |
| Atención habitual | 96% | 3% | 0% | 1% | 10,7 |
| Experta | 91% | 3% | 0% | 6% | 11,0 |

## Comparaciones pareadas (misma semilla)

| Comparación | Gana la primera | Diferencia media de puntuación |
| --- | --- | --- |
| Razonable rápida frente a No hacer nada | 100% | 2513 |
| Experta frente a Razonable rápida | 61% | 194 |
| Razonable rápida frente a Respuesta tardía | 95% | 1238 |
| Razonable rápida frente a Ciega a la vigilancia | 78% | 640 |
| Razonable rápida frente a Todo al máximo | 100% | 1910 |

_Tiempo: 380.9 s en 14 hilos; 3281 ms por partida (incluido el debrief)._
