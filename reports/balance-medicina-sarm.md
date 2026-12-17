# Balance — escenario `medicina-sarm`

Monte Carlo headless con **200 semillas** (1–200) × 7 estrategias, 84 días por partida, con la misión dentro del hospital completo. Generado con `npm run balance -- --n 200`.

> Las tasas principales están calibradas con estudios publicados (ver `reports/calibration.md`); el resto de parámetros epidemiológicos son orientativos (`REF_TODO`). Este informe mide el **equilibrio del juego**, no estima nada del mundo real. Los costes, medidores y puntuación son parámetros de diseño.

## Criterios de SPEC §7

| Criterio | Medida | Resultado |
| --- | --- | --- |
| (a) No hacer nada pierde casi siempre (≤ 1 estrella) | 97% de las semillas (umbral 80%) | ✅ |
| (b) Todo al máximo también sale mal (cese o presupuesto negativo) | 100% de las semillas (umbral 80%) | ✅ |
| (c) La razonable gana con 2–3 estrellas en la mayoría de semillas | 67% con ≥ 2 estrellas (umbral 60%); cesada en 4% (máx. 10%) | ✅ |
| (d) El azar importa, pero no decide | CV de la puntuación 0,54 (mín. 0.05); estrella más frecuente 41% (máx. 95%); razonable con ≥ estrellas que nada en 99% (mín. 90%), con más puntuación en 94% (mín. 70%); diferencia pareada 912,2 (IC 95 % desde 820,1, debe ser > 0) | ✅ |

## Resultado por estrategia

Media y, entre paréntesis, percentiles 10–90 entre semillas.

| Estrategia | Puntuación | Estrellas 0/1/2/3 | Cesado | € gastados | Presupuesto final < 0 |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 287 (230–463) | 97% / 0% / 3% / 0% | 0% | 0 (0–0) | 0% |
| Todo al máximo | 460 (220–738) | 100% / 0% / 0% / 0% | 100% (confianza 100%, reputación 0%) | 14.321 (11.716–18.366) | 0% |
| Razonable rápida | 1199 (470–2055) | 31% / 3% / 41% / 27% | 4% (confianza 4%, reputación 0%) | 33.512 (24.224–42.580) | 0% |
| Respuesta tardía | 727 (173–1404) | 57% / 13% / 27% / 3% | 0% | 24.624 (16.232–31.646) | 0% |
| Ciega a la vigilancia | 955 (174–1842) | 40% / 0% / 52% / 9% | 0% | 20.916 (19.260–22.310) | 0% |
| Atención habitual | 347 (0–709) | 96% / 0% / 4% / 1% | 0% | 2151 (1390–2986) | 0% |
| Experta | 1247 (451–2198) | 21% / 2% / 64% / 13% | 7% (confianza 7%, reputación 0%) | 44.704 (38.408–51.304) | 0% |

## Salud: la partida frente a su contrafactual (verdad)

Colonizaciones **adquiridas en la unidad** (manos, entorno y desagües), infecciones y muertes atribuibles, frente a la misma semilla sin intervenir. En las partidas con cese, el contrafactual se corta en el mismo día.

| Estrategia | Adquiridas | Contrafactual | Evitadas | Infecciones (cf.) | Muertes atribuibles (cf.) | Días-cama perdidos |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 16,7 (6,0–27,0) | 16,7 (6,0–27,0) | 0,0 | 1,8 (1,8) | 0,14 (0,14) | 0,0 |
| Todo al máximo | 0,3 (0,0–1,0) | 3,1 (0,0–6,0) | 2,8 | 0,1 (0,5) | 0,01 (0,02) | 418,4 |
| Razonable rápida | 6,2 (2,0–11,0) | 16,6 (6,0–27,0) | 10,5 | 1,1 (1,8) | 0,08 (0,14) | 159,8 |
| Respuesta tardía | 10,0 (3,0–18,0) | 16,7 (6,0–27,0) | 6,8 | 1,4 (1,8) | 0,07 (0,14) | 125,4 |
| Ciega a la vigilancia | 7,9 (3,0–14,0) | 16,7 (6,0–27,0) | 8,8 | 1,3 (1,8) | 0,06 (0,14) | 0,0 |
| Atención habitual | 16,5 (7,0–27,0) | 16,7 (6,0–27,0) | 0,2 | 1,8 (1,8) | 0,05 (0,14) | 0,0 |
| Experta | 4,7 (1,0–9,0) | 16,6 (6,0–27,0) | 11,9 | 0,9 (1,8) | 0,04 (0,14) | 305,9 |

## Medidores al final

| Estrategia | Confianza | Moral | Reputación |
| --- | --- | --- | --- |
| No hacer nada | 42 (33–51) | 49 (47–52) | 58 (42–68) |
| Todo al máximo | 0 (0–0) | 27 (17–37) | 63 (58–70) |
| Razonable rápida | 42 (14–64) | 40 (34–45) | 76 (70–79) |
| Respuesta tardía | 45 (23–64) | 40 (35–45) | 69 (58–77) |
| Ciega a la vigilancia | 38 (31–46) | 46 (43–48) | 66 (60–70) |
| Atención habitual | 40 (34–49) | 48 (45–51) | 58 (44–68) |
| Experta | 29 (7–51) | 40 (36–45) | 77 (70–79) |

## Detección y alertas (lo que ve el jugador)

| Estrategia | Portadores reales | Detectados | Día de detección del brote (mediana) | Alertas / partida | Falsas alarmas | SIR conocido final |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 40,5 | 10% | 18 (sin detectar: 10%) | 0,38 | 26% | 0,83 |
| Todo al máximo | 5,2 | 74% | 1 (sin detectar: 3%) | 0,35 | 88% | 4,27 |
| Razonable rápida | 28,1 | 61% | 1 (sin detectar: 0%) | 0,91 | 54% | 1,40 |
| Respuesta tardía | 32,4 | 44% | 20 (sin detectar: 4%) | 1,65 | 45% | 2,25 |
| Ciega a la vigilancia | 31,3 | 16% | 25 (sin detectar: 17%) | 0,71 | 67% | 1,06 |
| Atención habitual | 40,4 | 11% | 19 (sin detectar: 12%) | 0,43 | 28% | 0,89 |
| Experta | 25,8 | 72% | 1 (sin detectar: 0%) | 1,78 | 68% | 2,71 |

## Objetivos de estrellas cumplidos

| Estrategia | controlTransmission | earlyDetection | sustainableCare |
| --- | --- | --- | --- |
| No hacer nada | 3% | 19% | 100% |
| Todo al máximo | 100% | 93% | 0% |
| Razonable rápida | 72% | 86% | 47% |
| Respuesta tardía | 43% | 19% | 60% |
| Ciega a la vigilancia | 60% | 16% | 100% |
| Atención habitual | 5% | 21% | 100% |
| Experta | 83% | 98% | 17% |

## Vías de adquisición (verdad)

Reparto de las colonizaciones adquiridas en la unidad por vía, y colonizados importados por partida.

| Estrategia | Manos | Entorno | Desagües | Material compartido | Importados / partida |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 93% | 1% | 0% | 5% | 12,5 |
| Todo al máximo | 77% | 2% | 0% | 21% | 2,9 |
| Razonable rápida | 80% | 7% | 0% | 13% | 11,7 |
| Respuesta tardía | 88% | 3% | 0% | 9% | 12,0 |
| Ciega a la vigilancia | 87% | 1% | 0% | 13% | 12,5 |
| Atención habitual | 92% | 2% | 0% | 6% | 12,5 |
| Experta | 79% | 4% | 0% | 17% | 11,2 |

## Comparaciones pareadas (misma semilla)

| Comparación | Gana la primera | Diferencia media de puntuación |
| --- | --- | --- |
| Razonable rápida frente a No hacer nada | 94% | 912 |
| Experta frente a Razonable rápida | 57% | 48 |
| Razonable rápida frente a Respuesta tardía | 80% | 472 |
| Razonable rápida frente a Ciega a la vigilancia | 75% | 244 |
| Razonable rápida frente a Todo al máximo | 91% | 739 |

_Tiempo: 350.3 s en 14 hilos; 2947 ms por partida (incluido el debrief)._
