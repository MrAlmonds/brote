# Balance — escenario `geriatria-cdiff`

Monte Carlo headless con **100 semillas** (1–100) × 7 estrategias, 84 días por partida, con la misión dentro del hospital completo. Generado con `npm run balance -- --n 100`.

> Las tasas principales están calibradas con estudios publicados (ver `reports/calibration.md`); el resto de parámetros epidemiológicos son orientativos (`REF_TODO`). Este informe mide el **equilibrio del juego**, no estima nada del mundo real. Los costes, medidores y puntuación son parámetros de diseño.

## Criterios de SPEC §7

| Criterio | Medida | Resultado |
| --- | --- | --- |
| (a) No hacer nada pierde casi siempre (≤ 1 estrella) | 100% de las semillas (umbral 80%) | ✅ |
| (b) Todo al máximo también sale mal (cese o presupuesto negativo) | 100% de las semillas (umbral 80%) | ✅ |
| (c) La razonable gana con 2–3 estrellas en la mayoría de semillas | 83% con ≥ 2 estrellas (umbral 60%); cesada en 3% (máx. 10%) | ✅ |
| (d) El azar importa, pero no decide | CV de la puntuación 0,24 (mín. 0.05); estrella más frecuente 50% (máx. 95%); razonable con ≥ estrellas que nada en 100% (mín. 90%), con más puntuación en 100% (mín. 70%); diferencia pareada 2665,5 (IC 95 % desde 2533,8, debe ser > 0) | ✅ |

## Resultado por estrategia

Media y, entre paréntesis, percentiles 10–90 entre semillas.

| Estrategia | Puntuación | Estrellas 0/1/2/3 | Cesado | € gastados | Presupuesto final < 0 |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 235 (0–445) | 100% / 0% / 0% / 0% | 76% (confianza 76%, reputación 0%) | 0 (0–0) | 0% |
| Todo al máximo | 858 (400–1415) | 100% / 0% / 0% / 0% | 100% (confianza 100%, reputación 0%) | 11.612 (9340–14.725) | 0% |
| Razonable rápida | 2900 (2102–3871) | 9% / 8% / 50% / 33% | 3% (confianza 3%, reputación 0%) | 38.029 (30.625–46.080) | 0% |
| Respuesta tardía | 1575 (860–2248) | 77% / 2% / 16% / 5% | 39% (confianza 39%, reputación 0%) | 31.911 (23.965–38.395) | 0% |
| Ciega a la vigilancia | 2165 (1261–3078) | 65% / 0% / 21% / 14% | 10% (confianza 10%, reputación 0%) | 19.534 (18.610–20.410) | 0% |
| Atención habitual | 485 (0–923) | 100% / 0% / 0% / 0% | 78% (confianza 78%, reputación 0%) | 4858 (3890–5980) | 0% |
| Experta | 3160 (2225–4064) | 23% / 7% / 46% / 24% | 23% (confianza 23%, reputación 0%) | 42.576 (35.700–49.465) | 0% |

## Salud: la partida frente a su contrafactual (verdad)

Colonizaciones **adquiridas en la unidad** (manos, entorno y desagües), infecciones y muertes atribuibles, frente a la misma semilla sin intervenir. En las partidas con cese, el contrafactual se corta en el mismo día.

| Estrategia | Adquiridas | Contrafactual | Evitadas | Infecciones (cf.) | Muertes atribuibles (cf.) | Días-cama perdidos |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 61,6 (50,0–76,0) | 61,6 (50,0–76,0) | 0,0 | 21,3 (21,3) | 1,23 (1,23) | 0,0 |
| Todo al máximo | 0,3 (0,0–1,0) | 14,9 (7,0–26,0) | 14,6 | 0,9 (4,5) | 0,03 (0,11) | 340,5 |
| Razonable rápida | 22,5 (14,0–33,0) | 71,9 (61,0–83,0) | 49,4 | 10,8 (25,1) | 0,37 (1,58) | 163,4 |
| Respuesta tardía | 39,7 (28,0–51,0) | 68,6 (60,0–81,0) | 28,9 | 16,3 (23,9) | 0,87 (1,49) | 127,1 |
| Ciega a la vigilancia | 40,4 (26,0–55,0) | 71,3 (60,0–83,0) | 31,0 | 12,9 (25,0) | 0,41 (1,57) | 0,0 |
| Atención habitual | 57,7 (46,0–71,0) | 61,5 (49,0–77,0) | 3,8 | 20,2 (21,3) | 0,59 (1,16) | 0,0 |
| Experta | 16,8 (8,0–25,0) | 69,8 (59,0–81,0) | 53,0 | 7,6 (24,4) | 0,34 (1,47) | 199,3 |

## Medidores al final

| Estrategia | Confianza | Moral | Reputación |
| --- | --- | --- | --- |
| No hacer nada | 2 (0–8) | 45 (41–49) | 37 (32–40) |
| Todo al máximo | 0 (0–0) | 36 (26–43) | 64 (58–68) |
| Razonable rápida | 27 (7–50) | 29 (19–37) | 70 (58–75) |
| Respuesta tardía | 9 (0–25) | 26 (17–37) | 55 (44–67) |
| Ciega a la vigilancia | 15 (0–33) | 43 (39–47) | 58 (55–62) |
| Atención habitual | 1 (0–6) | 30 (21–39) | 38 (32–40) |
| Experta | 16 (0–34) | 28 (20–36) | 66 (56–77) |

## Detección y alertas (lo que ve el jugador)

| Estrategia | Portadores reales | Detectados | Día de detección del brote (mediana) | Alertas / partida | Falsas alarmas | SIR conocido final |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 77,9 | 25% | 7 (sin detectar: 0%) | 4,60 | 6% | 7,24 |
| Todo al máximo | 4,4 | 77% | 2 (sin detectar: 4%) | 0,02 | 50% | 6,84 |
| Razonable rápida | 41,0 | 68% | 2 (sin detectar: 0%) | 1,91 | 19% | 7,12 |
| Respuesta tardía | 58,1 | 55% | 7 (sin detectar: 0%) | 3,48 | 11% | 10,04 |
| Ciega a la vigilancia | 60,5 | 28% | 10 (sin detectar: 0%) | 2,58 | 10% | 5,36 |
| Atención habitual | 74,3 | 27% | 8 (sin detectar: 0%) | 4,63 | 6% | 7,54 |
| Experta | 34,4 | 74% | 1 (sin detectar: 0%) | 1,01 | 24% | 7,17 |

## Objetivos de estrellas cumplidos

| Estrategia | controlTransmission | earlyDetection | sustainableCare |
| --- | --- | --- | --- |
| No hacer nada | 0% | 51% | 100% |
| Todo al máximo | 100% | 90% | 0% |
| Razonable rápida | 93% | 83% | 43% |
| Respuesta tardía | 24% | 51% | 58% |
| Ciega a la vigilancia | 35% | 46% | 100% |
| Atención habitual | 0% | 50% | 77% |
| Experta | 98% | 91% | 28% |

## Vías de adquisición (verdad)

Reparto de las colonizaciones adquiridas en la unidad por vía, y colonizados importados por partida.

| Estrategia | Manos | Entorno | Desagües | Material compartido | Importados / partida |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 96% | 3% | 0% | 1% | 10,8 |
| Todo al máximo | 48% | 0% | 0% | 52% | 3,2 |
| Razonable rápida | 90% | 4% | 0% | 6% | 11,6 |
| Respuesta tardía | 94% | 3% | 0% | 3% | 11,1 |
| Ciega a la vigilancia | 97% | 0% | 0% | 3% | 12,5 |
| Atención habitual | 96% | 3% | 0% | 1% | 10,7 |
| Experta | 89% | 3% | 0% | 8% | 11,4 |

## Comparaciones pareadas (misma semilla)

| Comparación | Gana la primera | Diferencia media de puntuación |
| --- | --- | --- |
| Razonable rápida frente a No hacer nada | 100% | 2665 |
| Experta frente a Razonable rápida | 62% | 260 |
| Razonable rápida frente a Respuesta tardía | 95% | 1326 |
| Razonable rápida frente a Ciega a la vigilancia | 81% | 735 |
| Razonable rápida frente a Todo al máximo | 100% | 2042 |

_Tiempo: 581.4 s en 3 hilos; 2202 ms por partida (incluido el debrief)._
