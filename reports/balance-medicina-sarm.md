# Balance — escenario `medicina-sarm`

Monte Carlo headless con **200 semillas** (1–200) × 7 estrategias, 84 días por partida, con la misión dentro del hospital completo. Generado con `npm run balance -- --n 200`.

> Las tasas principales están calibradas con estudios publicados (ver `reports/calibration.md`); el resto de parámetros epidemiológicos son orientativos (`REF_TODO`). Este informe mide el **equilibrio del juego**, no estima nada del mundo real. Los costes, medidores y puntuación son parámetros de diseño.

## Criterios de SPEC §7

| Criterio | Medida | Resultado |
| --- | --- | --- |
| (a) No hacer nada pierde casi siempre (≤ 1 estrella) | 98% de las semillas (umbral 80%) | ✅ |
| (b) Todo al máximo también sale mal (cese o presupuesto negativo) | 100% de las semillas (umbral 80%) | ✅ |
| (c) La razonable gana con 2–3 estrellas en la mayoría de semillas | 69% con ≥ 2 estrellas (umbral 60%); cesada en 3% (máx. 10%) | ✅ |
| (d) El azar importa, pero no decide | CV de la puntuación 0,54 (mín. 0.05); estrella más frecuente 61% (máx. 95%); razonable con ≥ estrellas que nada en 99% (mín. 90%), con más puntuación en 87% (mín. 70%); diferencia pareada 690,3 (IC 95 % desde 593,1, debe ser > 0) | ✅ |

## Resultado por estrategia

Media y, entre paréntesis, percentiles 10–90 entre semillas.

| Estrategia | Puntuación | Estrellas 0/1/2/3 | Cesado | € gastados | Presupuesto final < 0 |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 577 (473–600) | 98% / 0% / 3% / 0% | 0% | 0 (0–0) | 0% |
| Todo al máximo | 625 (258–1164) | 100% / 0% / 0% / 0% | 100% (confianza 100%, reputación 0%) | 20.577 (17.474–24.028) | 0% |
| Razonable rápida | 1267 (479–2157) | 31% / 0% / 9% / 61% | 3% (confianza 3%, reputación 0%) | 34.025 (23.366–43.706) | 0% |
| Respuesta tardía | 999 (492–1656) | 58% / 0% / 35% / 7% | 0% | 24.796 (15.844–32.212) | 0% |
| Ciega a la vigilancia | 1271 (540–2082) | 38% / 0% / 52% / 11% | 0% | 20.916 (19.260–22.310) | 0% |
| Atención habitual | 613 (272–998) | 95% / 0% / 4% / 1% | 0% | 2156 (1384–2976) | 0% |
| Experta | 1299 (511–2231) | 20% / 0% / 2% / 78% | 8% (confianza 8%, reputación 0%) | 44.450 (37.014–51.784) | 0% |

## Salud: la partida frente a su contrafactual (verdad)

Colonizaciones **adquiridas en la unidad** (manos, entorno y desagües), infecciones y muertes atribuibles, frente a la misma semilla sin intervenir. En las partidas con cese, el contrafactual se corta en el mismo día.

| Estrategia | Adquiridas | Contrafactual | Evitadas | Infecciones (cf.) | Muertes atribuibles (cf.) | Días-cama perdidos |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 16,4 (6,0–27,0) | 16,4 (6,0–27,0) | 0,0 | 1,8 (1,8) | 0,12 (0,12) | 0,0 |
| Todo al máximo | 0,3 (0,0–1,0) | 5,6 (1,0–12,0) | 5,4 | 0,2 (0,7) | 0,01 (0,04) | 592,6 |
| Razonable rápida | 6,0 (2,0–10,0) | 16,4 (6,0–27,0) | 10,4 | 1,1 (1,8) | 0,08 (0,12) | 160,2 |
| Respuesta tardía | 9,8 (3,0–17,0) | 16,4 (6,0–27,0) | 6,7 | 1,4 (1,8) | 0,07 (0,12) | 123,5 |
| Ciega a la vigilancia | 7,4 (3,0–13,0) | 16,4 (6,0–27,0) | 9,1 | 1,2 (1,8) | 0,06 (0,12) | 0,0 |
| Atención habitual | 16,1 (7,0–27,0) | 16,4 (6,0–27,0) | 0,4 | 1,7 (1,8) | 0,05 (0,12) | 0,0 |
| Experta | 4,2 (1,0–8,0) | 16,3 (6,0–27,0) | 12,1 | 0,9 (1,8) | 0,04 (0,12) | 310,2 |

## Medidores al final

| Estrategia | Confianza | Moral | Reputación |
| --- | --- | --- | --- |
| No hacer nada | 41 (33–49) | 49 (47–52) | 58 (42–68) |
| Todo al máximo | 0 (0–0) | 25 (14–34) | 67 (64–70) |
| Razonable rápida | 43 (18–66) | 40 (34–46) | 76 (73–79) |
| Respuesta tardía | 47 (27–67) | 40 (34–45) | 72 (62–79) |
| Ciega a la vigilancia | 39 (30–49) | 46 (43–48) | 66 (61–71) |
| Atención habitual | 40 (33–49) | 48 (45–52) | 58 (42–68) |
| Experta | 29 (6–53) | 39 (35–43) | 74 (69–79) |

## Detección y alertas (lo que ve el jugador)

| Estrategia | Portadores reales | Detectados | Día de detección del brote (mediana) | Alertas / partida | Falsas alarmas | SIR conocido final |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 40,2 | 10% | 17 (sin detectar: 13%) | 0,44 | 22% | 0,87 |
| Todo al máximo | 6,1 | 73% | 1 (sin detectar: 2%) | 0,35 | 96% | 4,03 |
| Razonable rápida | 28,0 | 62% | 1 (sin detectar: 0%) | 0,90 | 54% | 1,39 |
| Respuesta tardía | 32,3 | 43% | 19 (sin detectar: 3%) | 1,56 | 51% | 2,13 |
| Ciega a la vigilancia | 30,8 | 16% | 23 (sin detectar: 17%) | 0,73 | 66% | 1,06 |
| Atención habitual | 39,9 | 11% | 17 (sin detectar: 12%) | 0,48 | 29% | 0,94 |
| Experta | 25,0 | 73% | 1 (sin detectar: 0%) | 1,78 | 68% | 2,67 |

## Objetivos de estrellas cumplidos

| Estrategia | controlTransmission | earlyDetection | noClosure |
| --- | --- | --- | --- |
| No hacer nada | 3% | 20% | 100% |
| Todo al máximo | 100% | 94% | 0% |
| Razonable rápida | 71% | 86% | 100% |
| Respuesta tardía | 42% | 20% | 100% |
| Ciega a la vigilancia | 63% | 17% | 100% |
| Atención habitual | 5% | 23% | 100% |
| Experta | 87% | 98% | 100% |

## Vías de adquisición (verdad)

Reparto de las colonizaciones adquiridas en la unidad por vía, y colonizados importados por partida.

| Estrategia | Manos | Entorno | Desagües | Material compartido | Importados / partida |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 93% | 1% | 0% | 6% | 12,5 |
| Todo al máximo | 63% | 2% | 0% | 35% | 3,0 |
| Razonable rápida | 80% | 7% | 0% | 14% | 11,8 |
| Respuesta tardía | 88% | 3% | 0% | 9% | 11,9 |
| Ciega a la vigilancia | 86% | 1% | 0% | 13% | 12,5 |
| Atención habitual | 92% | 2% | 0% | 6% | 12,5 |
| Experta | 76% | 5% | 0% | 19% | 11,1 |

## Comparaciones pareadas (misma semilla)

| Comparación | Gana la primera | Diferencia media de puntuación |
| --- | --- | --- |
| Razonable rápida frente a No hacer nada | 87% | 690 |
| Experta frente a Razonable rápida | 51% | 33 |
| Razonable rápida frente a Respuesta tardía | 66% | 268 |
| Razonable rápida frente a Ciega a la vigilancia | 49% | -4 |
| Razonable rápida frente a Todo al máximo | 88% | 642 |

_Tiempo: 623.8 s en 3 hilos; 1176 ms por partida (incluido el debrief)._
