# Balance — escenario `medicina-sarm`

Monte Carlo headless con **60 semillas** (1–60) × 7 estrategias, 84 días por partida. Generado con `npm run balance -- --n 60`.

> Todos los parámetros epidemiológicos son orientativos (`REF_TODO`): este informe mide el **equilibrio del juego**, no estima nada del mundo real. Los costes, medidores y puntuación son parámetros de diseño.

## Criterios de SPEC §7

| Criterio | Medida | Resultado |
| --- | --- | --- |
| (a) No hacer nada pierde casi siempre (≤ 1 estrella) | 98% de las semillas (umbral 80%) | ✅ |
| (b) Todo al máximo también sale mal (cese o presupuesto negativo) | 100% de las semillas (umbral 80%) | ✅ |
| (c) La razonable gana con 2–3 estrellas en la mayoría de semillas | 80% con ≥ 2 estrellas (umbral 60%); cesada en 0% (máx. 10%) | ✅ |
| (d) El azar importa, pero no decide | CV de la puntuación 0,47 (mín. 0.05); estrella más frecuente 72% (máx. 95%); razonable > nada en 85% de las semillas (mín. 90%) | ❌ |

## Resultado por estrategia

Media y, entre paréntesis, percentiles 10–90 entre semillas.

| Estrategia | Puntuación | Estrellas 0/1/2/3 | Cesado | € gastados | Presupuesto final < 0 |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 578 (481–609) | 98% / 0% / 0% / 2% | 0% | 0 (0–0) | 0% |
| Todo al máximo | 218 (0–684) | 100% / 0% / 0% / 0% | 100% (confianza 100%, reputación 0%) | 18.386 (16.170–21.142) | 0% |
| Razonable rápida | 1179 (440–2006) | 20% / 0% / 8% / 72% | 0% | 29.329 (19.980–39.438) | 0% |
| Respuesta tardía | 959 (505–1757) | 53% / 0% / 30% / 17% | 0% | 22.057 (16.014–28.950) | 0% |
| Ciega a la vigilancia | 1331 (588–2242) | 23% / 0% / 48% / 28% | 0% | 18.360 (16.860–18.860) | 0% |
| Atención habitual | 649 (556–803) | 98% / 0% / 0% / 2% | 0% | 240 (56–504) | 0% |
| Experta | 1098 (323–1971) | 13% / 0% / 3% / 83% | 7% (confianza 7%, reputación 0%) | 39.532 (33.146–47.122) | 0% |

## Salud: la partida frente a su contrafactual (verdad)

Colonizaciones **adquiridas en la unidad** (manos, entorno y desagües), infecciones y muertes atribuibles, frente a la misma semilla sin intervenir. En las partidas con cese, el contrafactual se corta en el mismo día.

| Estrategia | Adquiridas | Contrafactual | Evitadas | Infecciones (cf.) | Muertes atribuibles (cf.) | Días-cama perdidos |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 28,0 (11,0–48,0) | 28,0 (11,0–48,0) | 0,0 | 2,7 (2,7) | 0,20 (0,20) | 0,0 |
| Todo al máximo | 0,1 (0,0–1,0) | 10,8 (2,0–22,0) | 10,6 | 0,2 (1,1) | 0,00 (0,03) | 764,4 |
| Razonable rápida | 8,1 (2,0–17,0) | 28,0 (11,0–48,0) | 19,9 | 1,3 (2,7) | 0,12 (0,20) | 137,5 |
| Respuesta tardía | 14,5 (5,0–30,0) | 28,0 (11,0–48,0) | 13,5 | 1,6 (2,7) | 0,17 (0,20) | 112,0 |
| Ciega a la vigilancia | 8,9 (4,0–16,0) | 28,0 (11,0–48,0) | 19,1 | 1,4 (2,7) | 0,12 (0,20) | 0,0 |
| Atención habitual | 26,2 (10,0–46,0) | 28,0 (11,0–48,0) | 1,8 | 2,6 (2,7) | 0,18 (0,20) | 0,0 |
| Experta | 4,6 (1,0–9,0) | 27,4 (11,0–48,0) | 22,8 | 1,0 (2,6) | 0,07 (0,20) | 279,3 |

## Medidores al final

| Estrategia | Confianza | Moral | Reputación |
| --- | --- | --- | --- |
| No hacer nada | 46 (40–52) | 55 (51–61) | 59 (48–68) |
| Todo al máximo | 0 (0–0) | 40 (32–48) | 70 (70–70) |
| Razonable rápida | 49 (24–66) | 46 (38–53) | 71 (67–75) |
| Respuesta tardía | 53 (32–69) | 45 (39–53) | 70 (63–75) |
| Ciega a la vigilancia | 43 (35–51) | 51 (47–57) | 68 (60–72) |
| Atención habitual | 47 (41–52) | 54 (49–60) | 59 (48–68) |
| Experta | 29 (6–46) | 45 (38–51) | 73 (71–75) |

## Detección y alertas (lo que ve el jugador)

| Estrategia | Portadores reales | Detectados | Día de detección del brote (mediana) | Alertas / partida | Falsas alarmas | SIR conocido final |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 42,3 | 10% | 12 (sin detectar: 3%) | 0,58 | 14% | 1,28 |
| Todo al máximo | 3,1 | 91% | 1 (sin detectar: 0%) | 0,27 | 94% | 6,10 |
| Razonable rápida | 22,0 | 63% | 1 (sin detectar: 2%) | 0,85 | 45% | 1,74 |
| Respuesta tardía | 28,4 | 41% | 12 (sin detectar: 3%) | 1,68 | 44% | 2,77 |
| Ciega a la vigilancia | 23,4 | 15% | 12 (sin detectar: 17%) | 0,57 | 53% | 1,01 |
| Atención habitual | 40,6 | 11% | 14 (sin detectar: 3%) | 0,53 | 16% | 1,22 |
| Experta | 17,7 | 85% | 1 (sin detectar: 0%) | 1,65 | 54% | 2,86 |

## Objetivos de estrellas cumplidos

| Estrategia | controlTransmission | earlyDetection | noClosure |
| --- | --- | --- | --- |
| No hacer nada | 2% | 35% | 100% |
| Todo al máximo | 100% | 98% | 0% |
| Razonable rápida | 80% | 87% | 100% |
| Respuesta tardía | 47% | 35% | 100% |
| Ciega a la vigilancia | 77% | 35% | 100% |
| Atención habitual | 2% | 33% | 100% |
| Experta | 93% | 97% | 100% |

## Vías de adquisición (verdad)

Reparto de las colonizaciones adquiridas en la unidad por vía, y colonizados importados por partida.

| Estrategia | Manos | Entorno | Desagües | Importados / partida |
| --- | --- | --- | --- | --- |
| No hacer nada | 99% | 1% | 0% | 14,5 |
| Todo al máximo | 100% | 0% | 0% | 3,0 |
| Razonable rápida | 96% | 4% | 0% | 14,1 |
| Respuesta tardía | 98% | 2% | 0% | 14,1 |
| Ciega a la vigilancia | 100% | 0% | 0% | 14,6 |
| Atención habitual | 99% | 1% | 0% | 14,5 |
| Experta | 94% | 6% | 0% | 13,3 |

## Comparaciones pareadas (misma semilla)

| Comparación | Gana la primera | Diferencia media de puntuación |
| --- | --- | --- |
| Razonable rápida frente a No hacer nada | 85% | 601 |
| Experta frente a Razonable rápida | 32% | -81 |
| Razonable rápida frente a Respuesta tardía | 58% | 220 |
| Razonable rápida frente a Ciega a la vigilancia | 27% | -152 |
| Razonable rápida frente a Todo al máximo | 100% | 961 |

_Tiempo: 32.5 s en 15 hilos; 1004 ms por partida (incluido el debrief)._
