# Balance — escenario `medicina-sarm`

Monte Carlo headless con **100 semillas** (1–100) × 7 estrategias, 84 días por partida. Generado con `npm run balance -- --n 100`.

> Todos los parámetros epidemiológicos son orientativos (`REF_TODO`): este informe mide el **equilibrio del juego**, no estima nada del mundo real. Los costes, medidores y puntuación son parámetros de diseño.

## Criterios de SPEC §7

| Criterio | Medida | Resultado |
| --- | --- | --- |
| (a) No hacer nada pierde casi siempre (≤ 1 estrella) | 100% de las semillas (umbral 80%) | ✅ |
| (b) Todo al máximo también sale mal (cese o presupuesto negativo) | 100% de las semillas (umbral 80%) | ✅ |
| (c) La razonable gana con 2–3 estrellas en la mayoría de semillas | 79% con ≥ 2 estrellas (umbral 60%); cesada en 0% (máx. 10%) | ✅ |
| (d) El azar importa, pero no decide | CV de la puntuación 0,54 (mín. 0.05); estrella más frecuente 67% (máx. 95%); razonable > nada en 83% de las semillas (mín. 90%) | ❌ |

## Resultado por estrategia

Media y, entre paréntesis, percentiles 10–90 entre semillas.

| Estrategia | Puntuación | Estrellas 0/1/2/3 | Cesado | € gastados | Presupuesto final < 0 |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 574 (478–609) | 100% / 0% / 0% / 0% | 0% | 0 (0–0) | 0% |
| Todo al máximo | 202 (0–655) | 100% / 0% / 0% / 0% | 100% (confianza 100%, reputación 0%) | 18.445 (16.176–20.656) | 0% |
| Razonable rápida | 1231 (466–2088) | 21% / 0% / 12% / 67% | 0% | 29.960 (18.732–42.224) | 0% |
| Respuesta tardía | 932 (415–1555) | 55% / 0% / 31% / 14% | 0% | 23.935 (17.276–31.452) | 0% |
| Ciega a la vigilancia | 1331 (580–2117) | 23% / 0% / 52% / 25% | 0% | 20.041 (18.360–21.260) | 0% |
| Atención habitual | 652 (331–1030) | 99% / 0% / 1% / 0% | 0% | 2086 (1400–2958) | 0% |
| Experta | 1108 (437–1838) | 16% / 0% / 1% / 83% | 11% (confianza 11%, reputación 0%) | 40.917 (33.634–46.096) | 0% |

## Salud: la partida frente a su contrafactual (verdad)

Colonizaciones **adquiridas en la unidad** (manos, entorno y desagües), infecciones y muertes atribuibles, frente a la misma semilla sin intervenir. En las partidas con cese, el contrafactual se corta en el mismo día.

| Estrategia | Adquiridas | Contrafactual | Evitadas | Infecciones (cf.) | Muertes atribuibles (cf.) | Días-cama perdidos |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 28,4 (12,0–48,0) | 28,4 (12,0–48,0) | 0,0 | 2,9 (2,9) | 0,23 (0,23) | 0,0 |
| Todo al máximo | 0,1 (0,0–1,0) | 10,4 (3,0–22,0) | 10,3 | 0,2 (1,1) | 0,00 (0,02) | 771,0 |
| Razonable rápida | 7,8 (2,0–14,0) | 28,4 (12,0–48,0) | 20,6 | 1,2 (2,9) | 0,06 (0,23) | 134,8 |
| Respuesta tardía | 14,7 (5,0–27,0) | 28,4 (12,0–48,0) | 13,6 | 1,8 (2,9) | 0,12 (0,23) | 135,9 |
| Ciega a la vigilancia | 9,4 (4,0–17,0) | 28,4 (12,0–48,0) | 18,9 | 1,4 (2,9) | 0,07 (0,23) | 0,0 |
| Atención habitual | 26,5 (11,0–48,0) | 28,4 (12,0–48,0) | 1,8 | 2,9 (2,9) | 0,10 (0,23) | 0,0 |
| Experta | 4,8 (1,0–9,0) | 27,7 (11,0–48,0) | 22,9 | 0,9 (2,8) | 0,06 (0,23) | 284,2 |

## Medidores al final

| Estrategia | Confianza | Moral | Reputación |
| --- | --- | --- | --- |
| No hacer nada | 46 (38–52) | 55 (50–61) | 60 (48–68) |
| Todo al máximo | 0 (0–0) | 42 (32–48) | 70 (70–70) |
| Razonable rápida | 48 (28–65) | 47 (40–54) | 71 (67–75) |
| Respuesta tardía | 49 (26–66) | 44 (38–53) | 71 (63–75) |
| Ciega a la vigilancia | 43 (35–50) | 51 (47–57) | 69 (60–72) |
| Atención habitual | 45 (36–52) | 54 (49–60) | 61 (48–68) |
| Experta | 28 (0–55) | 44 (38–51) | 73 (69–75) |

## Detección y alertas (lo que ve el jugador)

| Estrategia | Portadores reales | Detectados | Día de detección del brote (mediana) | Alertas / partida | Falsas alarmas | SIR conocido final |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 43,1 | 11% | 13 (sin detectar: 3%) | 0,67 | 16% | 1,34 |
| Todo al máximo | 3,1 | 88% | 1 (sin detectar: 0%) | 0,28 | 93% | 6,15 |
| Razonable rápida | 21,8 | 63% | 1 (sin detectar: 0%) | 0,88 | 43% | 1,52 |
| Respuesta tardía | 28,8 | 42% | 14 (sin detectar: 1%) | 1,77 | 35% | 2,85 |
| Ciega a la vigilancia | 24,3 | 16% | 16 (sin detectar: 12%) | 0,55 | 49% | 1,15 |
| Atención habitual | 41,3 | 12% | 13 (sin detectar: 4%) | 0,80 | 15% | 1,44 |
| Experta | 18,1 | 84% | 1 (sin detectar: 0%) | 1,60 | 54% | 2,85 |

## Objetivos de estrellas cumplidos

| Estrategia | controlTransmission | earlyDetection | noClosure |
| --- | --- | --- | --- |
| No hacer nada | 0% | 32% | 100% |
| Todo al máximo | 100% | 97% | 0% |
| Razonable rápida | 79% | 86% | 100% |
| Respuesta tardía | 45% | 32% | 100% |
| Ciega a la vigilancia | 77% | 29% | 100% |
| Atención habitual | 1% | 30% | 100% |
| Experta | 94% | 99% | 100% |

## Vías de adquisición (verdad)

Reparto de las colonizaciones adquiridas en la unidad por vía, y colonizados importados por partida.

| Estrategia | Manos | Entorno | Desagües | Importados / partida |
| --- | --- | --- | --- | --- |
| No hacer nada | 99% | 1% | 0% | 14,9 |
| Todo al máximo | 92% | 8% | 0% | 3,0 |
| Razonable rápida | 96% | 4% | 0% | 14,3 |
| Respuesta tardía | 98% | 2% | 0% | 14,3 |
| Ciega a la vigilancia | 100% | 0% | 0% | 14,9 |
| Atención habitual | 99% | 1% | 0% | 14,9 |
| Experta | 94% | 6% | 0% | 13,6 |

## Comparaciones pareadas (misma semilla)

| Comparación | Gana la primera | Diferencia media de puntuación |
| --- | --- | --- |
| Razonable rápida frente a No hacer nada | 83% | 657 |
| Experta frente a Razonable rápida | 36% | -123 |
| Razonable rápida frente a Respuesta tardía | 73% | 299 |
| Razonable rápida frente a Ciega a la vigilancia | 45% | -100 |
| Razonable rápida frente a Todo al máximo | 98% | 1029 |

_Tiempo: 77.0 s en 3 hilos; 294 ms por partida (incluido el debrief)._
