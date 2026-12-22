# Balance — escenario `uci-kpc`

Monte Carlo headless con **150 semillas** (1–150) × 7 estrategias, 84 días por partida, con la misión dentro del hospital completo. Generado con `npm run balance -- --n 150`.

> Las tasas principales están calibradas con estudios publicados (ver `reports/calibration.md`); el resto de parámetros epidemiológicos son orientativos (`REF_TODO`). Este informe mide el **equilibrio del juego**, no estima nada del mundo real. Los costes, medidores y puntuación son parámetros de diseño.

## Criterios de SPEC §7

| Criterio | Medida | Resultado |
| --- | --- | --- |
| (a) No hacer nada pierde casi siempre (≤ 1 estrella) | 89% de las semillas (umbral 80%) | ✅ |
| (b) Todo al máximo también sale mal (cese o presupuesto negativo) | 100% de las semillas (umbral 80%) | ✅ |
| (c) La razonable gana con 2–3 estrellas en la mayoría de semillas | 68% con ≥ 2 estrellas (umbral 60%); cesada en 0% (máx. 10%) | ✅ |
| (d) El azar importa, pero no decide | CV de la puntuación 0,64 (mín. 0.05); estrella más frecuente 57% (máx. 95%); razonable con ≥ estrellas que nada en 97% (mín. 90%), con más puntuación en 88% (mín. 70%); diferencia pareada 703,6 (IC 95 % desde 591,3, debe ser > 0) | ✅ |

## Resultado por estrategia

Media y, entre paréntesis, percentiles 10–90 entre semillas.

| Estrategia | Puntuación | Estrellas 0/1/2/3 | Cesado | € gastados | Presupuesto final < 0 |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 332 (142–526) | 89% / 0% / 9% / 2% | 0% | 0 (0–0) | 0% |
| Todo al máximo | 81 (0–244) | 100% / 0% / 0% / 0% | 100% (confianza 100%, reputación 0%) | 15.808 (13.650–17.390) | 77% |
| Razonable rápida | 1035 (333–1950) | 32% / 0% / 11% / 57% | 0% | 18.866 (14.190–25.580) | 0% |
| Respuesta tardía | 580 (212–1072) | 69% / 0% / 25% / 6% | 0% | 14.841 (8270–19.930) | 0% |
| Ciega a la vigilancia | 758 (31–1683) | 43% / 0% / 45% / 13% | 0% | 24.237 (22.650–25.550) | 0% |
| Atención habitual | 471 (0–996) | 76% / 0% / 17% / 7% | 0% | 3374 (2470–4450) | 0% |
| Experta | 1124 (433–2045) | 21% / 0% / 10% / 69% | 0% | 25.373 (21.950–29.680) | 0% |

## Salud: la partida frente a su contrafactual (verdad)

Colonizaciones **adquiridas en la unidad** (manos, entorno y desagües), infecciones y muertes atribuibles, frente a la misma semilla sin intervenir. En las partidas con cese, el contrafactual se corta en el mismo día.

| Estrategia | Adquiridas | Contrafactual | Evitadas | Infecciones (cf.) | Muertes atribuibles (cf.) | Días-cama perdidos |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 10,1 (2,0–20,0) | 10,1 (2,0–20,0) | 0,0 | 2,4 (2,4) | 0,48 (0,48) | 0,0 |
| Todo al máximo | 0,1 (0,0–0,0) | 1,5 (0,0–4,0) | 1,4 | 0,5 (0,8) | 0,00 (0,00) | 140,4 |
| Razonable rápida | 3,8 (0,0–9,0) | 10,1 (2,0–20,0) | 6,3 | 1,3 (2,4) | 0,13 (0,48) | 0,0 |
| Respuesta tardía | 7,2 (2,0–14,0) | 10,1 (2,0–20,0) | 2,9 | 1,9 (2,4) | 0,29 (0,48) | 0,0 |
| Ciega a la vigilancia | 5,2 (1,0–12,0) | 10,1 (2,0–20,0) | 4,9 | 1,3 (2,4) | 0,13 (0,48) | 0,0 |
| Atención habitual | 9,2 (2,0–20,0) | 10,1 (2,0–20,0) | 0,9 | 2,3 (2,4) | 0,25 (0,48) | 0,0 |
| Experta | 2,7 (0,0–7,0) | 10,1 (2,0–20,0) | 7,4 | 1,1 (2,4) | 0,15 (0,48) | 0,5 |

## Medidores al final

| Estrategia | Confianza | Moral | Reputación |
| --- | --- | --- | --- |
| No hacer nada | 43 (31–55) | 68 (66–69) | 57 (42–70) |
| Todo al máximo | 0 (0–0) | 47 (42–52) | 67 (62–73) |
| Razonable rápida | 53 (45–61) | 63 (60–66) | 73 (67–78) |
| Respuesta tardía | 52 (39–62) | 63 (59–66) | 67 (57–76) |
| Ciega a la vigilancia | 39 (29–48) | 64 (62–65) | 68 (57–75) |
| Atención habitual | 40 (28–52) | 67 (64–69) | 58 (40–70) |
| Experta | 54 (43–66) | 61 (59–64) | 74 (66–78) |

## Detección y alertas (lo que ve el jugador)

| Estrategia | Portadores reales | Detectados | Día de detección del brote (mediana) | Alertas / partida | Falsas alarmas | SIR conocido final |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 14,8 | 21% | 8 (sin detectar: 11%) | 0,29 | 2% | 1,42 |
| Todo al máximo | 1,6 | 80% | 2 (sin detectar: 0%) | 0,01 | 100% | 1,94 |
| Razonable rápida | 8,3 | 51% | 2 (sin detectar: 4%) | 0,24 | 19% | 1,05 |
| Respuesta tardía | 11,9 | 41% | 8 (sin detectar: 11%) | 0,57 | 13% | 2,16 |
| Ciega a la vigilancia | 9,8 | 25% | 8 (sin detectar: 17%) | 0,20 | 37% | 1,15 |
| Atención habitual | 13,8 | 24% | 7 (sin detectar: 9%) | 0,32 | 2% | 1,54 |
| Experta | 7,2 | 60% | 2 (sin detectar: 0%) | 0,26 | 38% | 1,74 |

## Objetivos de estrellas cumplidos

| Estrategia | controlTransmission | earlyDetection | sustainableCare |
| --- | --- | --- | --- |
| No hacer nada | 11% | 30% | 100% |
| Todo al máximo | 100% | 95% | 0% |
| Razonable rápida | 68% | 84% | 100% |
| Respuesta tardía | 31% | 30% | 100% |
| Ciega a la vigilancia | 57% | 30% | 100% |
| Atención habitual | 24% | 32% | 100% |
| Experta | 79% | 89% | 99% |

## Vías de adquisición (verdad)

Reparto de las colonizaciones adquiridas en la unidad por vía, y colonizados importados por partida.

| Estrategia | Manos | Entorno | Desagües | Material compartido | Importados / partida |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 63% | 8% | 26% | 4% | 2,8 |
| Todo al máximo | 64% | 27% | 0% | 9% | 1,3 |
| Razonable rápida | 49% | 11% | 32% | 9% | 2,8 |
| Respuesta tardía | 56% | 9% | 30% | 5% | 2,8 |
| Ciega a la vigilancia | 51% | 3% | 39% | 7% | 2,8 |
| Atención habitual | 61% | 8% | 26% | 4% | 2,8 |
| Experta | 42% | 12% | 34% | 12% | 2,8 |

## Comparaciones pareadas (misma semilla)

| Comparación | Gana la primera | Diferencia media de puntuación |
| --- | --- | --- |
| Razonable rápida frente a No hacer nada | 88% | 704 |
| Experta frente a Razonable rápida | 53% | 89 |
| Razonable rápida frente a Respuesta tardía | 85% | 455 |
| Razonable rápida frente a Ciega a la vigilancia | 85% | 277 |
| Razonable rápida frente a Todo al máximo | 95% | 954 |

_Tiempo: 395.9 s en 3 hilos; 995 ms por partida (incluido el debrief)._
