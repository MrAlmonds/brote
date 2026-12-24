# Balance — escenario `medicina-sarm`

Monte Carlo headless con **100 semillas** (1–100) × 7 estrategias, 84 días por partida, con la misión dentro del hospital completo. Generado con `npm run balance -- --n 100`.

> Las tasas principales están calibradas con estudios publicados (ver `reports/calibration.md`); el resto de parámetros epidemiológicos son orientativos (`REF_TODO`). Este informe mide el **equilibrio del juego**, no estima nada del mundo real. Los costes, medidores y puntuación son parámetros de diseño.

## Criterios de SPEC §7

| Criterio | Medida | Resultado |
| --- | --- | --- |
| (a) No hacer nada pierde casi siempre (≤ 1 estrella) | 100% de las semillas (umbral 80%) | ✅ |
| (b) Todo al máximo también sale mal (cese o presupuesto negativo) | 100% de las semillas (umbral 80%) | ✅ |
| (c) La razonable gana con 2–3 estrellas en la mayoría de semillas | 81% con ≥ 2 estrellas (umbral 60%); cesada en 3% (máx. 10%) | ✅ |
| (d) El azar importa, pero no decide | CV de la puntuación 0,49 (mín. 0.05); estrella más frecuente 59% (máx. 95%); razonable con ≥ estrellas que nada en 100% (mín. 90%), con más puntuación en 98% (mín. 70%); diferencia pareada 1508,3 (IC 95 % desde 1337,2, debe ser > 0) | ✅ |

## Resultado por estrategia

Media y, entre paréntesis, percentiles 10–90 entre semillas.

| Estrategia | Puntuación | Estrellas 0/1/2/3 | Cesado | € gastados | Presupuesto final < 0 |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 242 (113–433) | 100% / 0% / 0% / 0% | 0% | 0 (0–0) | 0% |
| Todo al máximo | 531 (242–886) | 100% / 0% / 0% / 0% | 100% (confianza 100%, reputación 0%) | 14.880 (12.122–18.526) | 0% |
| Razonable rápida | 1750 (778–3047) | 19% / 0% / 7% / 59% | 3% (confianza 3%, reputación 0%) | 36.393 (26.216–45.619) | 0% |
| Respuesta tardía | 1021 (271–1906) | 58% / 3% / 26% / 10% | 0% | 28.217 (19.117–35.732) | 0% |
| Ciega a la vigilancia | 1407 (543–2628) | 28% / 0% / 27% / 36% | 0% | 22.592 (20.760–24.110) | 0% |
| Atención habitual | 392 (0–941) | 94% / 0% / 2% / 2% | 0% | 4046 (3014–5272) | 0% |
| Experta | 1789 (692–3170) | 21% / 0% / 9% / 64% | 13% (confianza 13%, reputación 0%) | 46.931 (42.167–51.992) | 0% |

## Salud: la partida frente a su contrafactual (verdad)

Colonizaciones **adquiridas en la unidad** (manos, entorno y desagües), infecciones y muertes atribuibles, frente a la misma semilla sin intervenir. En las partidas con cese, el contrafactual se corta en el mismo día.

| Estrategia | Adquiridas | Contrafactual | Evitadas | Infecciones (cf.) | Muertes atribuibles (cf.) | Días-cama perdidos |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 23,2 (9,0–39,0) | 23,2 (9,0–39,0) | 0,0 | 3,6 (3,6) | 0,46 (0,46) | 0,0 |
| Todo al máximo | 0,4 (0,0–2,0) | 3,9 (0,0–9,0) | 3,4 | 0,4 (0,9) | 0,04 (0,14) | 362,2 |
| Razonable rápida | 6,7 (2,0–12,0) | 23,1 (9,0–39,0) | 16,4 | 1,1 (3,6) | 0,03 (0,46) | 209,9 |
| Respuesta tardía | 12,5 (6,0–22,0) | 23,2 (9,0–39,0) | 10,7 | 2,1 (3,6) | 0,27 (0,46) | 186,4 |
| Ciega a la vigilancia | 8,9 (3,0–16,0) | 23,2 (9,0–39,0) | 14,3 | 2,9 (3,6) | 0,11 (0,46) | 0,0 |
| Atención habitual | 23,1 (10,0–39,0) | 23,2 (9,0–39,0) | 0,1 | 3,8 (3,6) | 0,23 (0,46) | 0,0 |
| Experta | 4,6 (2,0–10,0) | 22,7 (9,0–38,0) | 18,1 | 1,0 (3,6) | 0,08 (0,46) | 340,3 |

## Medidores al final

| Estrategia | Confianza | Moral | Reputación |
| --- | --- | --- | --- |
| No hacer nada | 38 (29–48) | 49 (46–52) | 50 (34–62) |
| Todo al máximo | 0 (0–0) | 20 (8–31) | 63 (56–68) |
| Razonable rápida | 36 (9–62) | 39 (34–45) | 74 (68–79) |
| Respuesta tardía | 34 (13–55) | 39 (34–45) | 65 (54–75) |
| Ciega a la vigilancia | 34 (25–43) | 45 (42–48) | 63 (55–70) |
| Atención habitual | 36 (28–46) | 46 (43–50) | 50 (34–62) |
| Experta | 23 (0–41) | 39 (33–44) | 72 (64–79) |

## Detección y alertas (lo que ve el jugador)

| Estrategia | Portadores reales | Detectados | Día de detección del brote (mediana) | Alertas / partida | Falsas alarmas | SIR conocido final |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 46,2 | 11% | 18 (sin detectar: 3%) | 0,61 | 15% | 1,13 |
| Todo al máximo | 5,7 | 75% | 1 (sin detectar: 3%) | 0,39 | 87% | 4,32 |
| Razonable rápida | 27,5 | 59% | 1 (sin detectar: 1%) | 1,00 | 50% | 1,55 |
| Respuesta tardía | 33,8 | 45% | 18 (sin detectar: 1%) | 2,15 | 47% | 2,94 |
| Ciega a la vigilancia | 31,5 | 18% | 21 (sin detectar: 9%) | 0,89 | 66% | 1,38 |
| Atención habitual | 45,9 | 12% | 16 (sin detectar: 5%) | 0,59 | 20% | 1,26 |
| Experta | 24,3 | 71% | 1 (sin detectar: 0%) | 1,94 | 63% | 2,95 |

## Objetivos de estrellas cumplidos

| Estrategia | controlTransmission | earlyDetection | sustainableCare | safeLines |
| --- | --- | --- | --- | --- |
| No hacer nada | 0% | 17% | 100% | 39% |
| Todo al máximo | 100% | 90% | 0% | 95% |
| Razonable rápida | 83% | 88% | 29% | 92% |
| Respuesta tardía | 42% | 17% | 33% | 71% |
| Ciega a la vigilancia | 72% | 23% | 100% | 53% |
| Atención habitual | 6% | 28% | 100% | 38% |
| Experta | 91% | 97% | 9% | 90% |

## Vías de adquisición (verdad)

Reparto de las colonizaciones adquiridas en la unidad por vía, y colonizados importados por partida.

| Estrategia | Manos | Entorno | Desagües | Material compartido | Importados / partida |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 91% | 2% | 0% | 7% | 10,2 |
| Todo al máximo | 61% | 0% | 0% | 39% | 2,9 |
| Razonable rápida | 77% | 5% | 0% | 18% | 9,5 |
| Respuesta tardía | 85% | 3% | 0% | 12% | 9,5 |
| Ciega a la vigilancia | 86% | 0% | 0% | 14% | 10,3 |
| Atención habitual | 92% | 2% | 0% | 6% | 10,2 |
| Experta | 70% | 7% | 0% | 23% | 8,9 |

## Comparaciones pareadas (misma semilla)

| Comparación | Gana la primera | Diferencia media de puntuación |
| --- | --- | --- |
| Razonable rápida frente a No hacer nada | 98% | 1508 |
| Experta frente a Razonable rápida | 52% | 38 |
| Razonable rápida frente a Respuesta tardía | 95% | 729 |
| Razonable rápida frente a Ciega a la vigilancia | 77% | 343 |
| Razonable rápida frente a Todo al máximo | 96% | 1219 |

_Tiempo: 558.1 s en 3 hilos; 2096 ms por partida (incluido el debrief)._
