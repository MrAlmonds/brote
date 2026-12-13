# Balance — escenario `uci-kpc`

Monte Carlo headless con **200 semillas** (1–200) × 7 estrategias, 84 días por partida. Generado con `npm run balance -- --n 200`.

> Todos los parámetros epidemiológicos son orientativos (`REF_TODO`): este informe mide el **equilibrio del juego**, no estima nada del mundo real. Los costes, medidores y puntuación son parámetros de diseño.

## Criterios de SPEC §7

| Criterio | Medida | Resultado |
| --- | --- | --- |
| (a) No hacer nada pierde casi siempre (≤ 1 estrella) | 94% de las semillas (umbral 80%) | ✅ |
| (b) Todo al máximo también sale mal (cese o presupuesto negativo) | 100% de las semillas (umbral 80%) | ✅ |
| (c) La razonable gana con 2–3 estrellas en la mayoría de semillas | 82% con ≥ 2 estrellas (umbral 60%); cesada en 0% (máx. 10%) | ✅ |
| (d) El azar importa, pero no decide | CV de la puntuación 0,47 (mín. 0.05); estrella más frecuente 67% (máx. 95%); razonable > nada en 87% de las semillas (mín. 90%) | ❌ |

## Resultado por estrategia

Media y, entre paréntesis, percentiles 10–90 entre semillas.

| Estrategia | Puntuación | Estrellas 0/1/2/3 | Cesado | € gastados | Presupuesto final < 0 |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 537 (368–625) | 94% / 0% / 6% / 1% | 0% | 0 (0–0) | 0% |
| Todo al máximo | 80 (0–291) | 100% / 0% / 0% / 0% | 100% (confianza 100%, reputación 0%) | 17.809 (16.570–18.880) | 100% |
| Razonable rápida | 1221 (546–2053) | 19% / 0% / 14% / 67% | 0% | 16.832 (10.690–24.040) | 0% |
| Respuesta tardía | 812 (464–1324) | 75% / 0% / 19% / 7% | 0% | 14.292 (7310–19.830) | 0% |
| Ciega a la vigilancia | 1166 (533–2074) | 19% / 0% / 60% / 21% | 0% | 20.840 (19.350–21.350) | 0% |
| Atención habitual | 696 (490–1003) | 87% / 0% / 10% / 4% | 0% | 677 (80–1580) | 0% |
| Experta | 1307 (585–2201) | 11% / 0% / 11% / 79% | 0% | 22.514 (18.520–27.060) | 0% |

## Salud: la partida frente a su contrafactual (verdad)

Colonizaciones **adquiridas en la unidad** (manos, entorno y desagües), infecciones y muertes atribuibles, frente a la misma semilla sin intervenir. En las partidas con cese, el contrafactual se corta en el mismo día.

| Estrategia | Adquiridas | Contrafactual | Evitadas | Infecciones (cf.) | Muertes atribuibles (cf.) | Días-cama perdidos |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 20,3 (4,0–39,0) | 20,3 (4,0–39,0) | 0,0 | 3,7 (3,7) | 0,65 (0,65) | 0,0 |
| Todo al máximo | 0,1 (0,0–1,0) | 4,3 (1,0–9,0) | 4,2 | 0,4 (1,1) | 0,01 (0,02) | 167,0 |
| Razonable rápida | 5,6 (0,0–13,0) | 20,3 (4,0–39,0) | 14,7 | 1,6 (3,7) | 0,29 (0,65) | 0,0 |
| Respuesta tardía | 13,7 (3,0–26,0) | 20,3 (4,0–39,0) | 6,6 | 2,7 (3,7) | 0,51 (0,65) | 0,6 |
| Ciega a la vigilancia | 6,4 (1,0–14,0) | 20,3 (4,0–39,0) | 13,9 | 1,4 (3,7) | 0,24 (0,65) | 0,0 |
| Atención habitual | 17,1 (3,0–34,0) | 20,3 (4,0–39,0) | 3,2 | 3,3 (3,7) | 0,58 (0,65) | 0,0 |
| Experta | 3,6 (0,0–8,0) | 20,3 (4,0–39,0) | 16,7 | 1,1 (3,7) | 0,20 (0,65) | 0,9 |

## Medidores al final

| Estrategia | Confianza | Moral | Reputación |
| --- | --- | --- | --- |
| No hacer nada | 47 (33–57) | 68 (67–69) | 59 (48–70) |
| Todo al máximo | 0 (0–0) | 46 (41–50) | 70 (70–70) |
| Razonable rápida | 61 (52–70) | 63 (60–66) | 71 (66–76) |
| Respuesta tardía | 61 (53–71) | 62 (59–66) | 69 (60–75) |
| Ciega a la vigilancia | 41 (31–47) | 64 (63–65) | 69 (60–72) |
| Atención habitual | 47 (34–58) | 67 (64–69) | 60 (48–70) |
| Experta | 59 (49–71) | 63 (60–65) | 73 (67–75) |

## Detección y alertas (lo que ve el jugador)

| Estrategia | Portadores reales | Detectados | Día de detección del brote (mediana) | Alertas / partida | Falsas alarmas | SIR conocido final |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 23,0 | 21% | 8 (sin detectar: 6%) | 0,77 | 2% | 2,52 |
| Todo al máximo | 1,4 | 90% | 2 (sin detectar: 1%) | 0,03 | 67% | 2,27 |
| Razonable rápida | 8,5 | 52% | 2 (sin detectar: 2%) | 0,36 | 14% | 1,47 |
| Respuesta tardía | 16,5 | 41% | 7 (sin detectar: 7%) | 1,22 | 4% | 3,55 |
| Ciega a la vigilancia | 9,3 | 24% | 8 (sin detectar: 21%) | 0,25 | 12% | 1,16 |
| Atención habitual | 19,9 | 21% | 8 (sin detectar: 6%) | 0,65 | 2% | 2,19 |
| Experta | 6,5 | 67% | 2 (sin detectar: 0%) | 0,52 | 22% | 2,12 |

## Objetivos de estrellas cumplidos

| Estrategia | controlTransmission | earlyDetection | noClosure |
| --- | --- | --- | --- |
| No hacer nada | 7% | 28% | 100% |
| Todo al máximo | 100% | 88% | 1% |
| Razonable rápida | 82% | 83% | 100% |
| Respuesta tardía | 25% | 28% | 100% |
| Ciega a la vigilancia | 81% | 27% | 100% |
| Atención habitual | 14% | 28% | 100% |
| Experta | 90% | 89% | 100% |

## Vías de adquisición (verdad)

Reparto de las colonizaciones adquiridas en la unidad por vía, y colonizados importados por partida.

| Estrategia | Manos | Entorno | Desagües | Importados / partida |
| --- | --- | --- | --- | --- |
| No hacer nada | 77% | 4% | 19% | 2,9 |
| Todo al máximo | 89% | 7% | 4% | 1,3 |
| Razonable rápida | 68% | 7% | 24% | 2,9 |
| Respuesta tardía | 70% | 6% | 23% | 2,9 |
| Ciega a la vigilancia | 67% | 2% | 31% | 2,9 |
| Atención habitual | 75% | 4% | 21% | 2,9 |
| Experta | 67% | 9% | 24% | 2,9 |

## Comparaciones pareadas (misma semilla)

| Comparación | Gana la primera | Diferencia media de puntuación |
| --- | --- | --- |
| Razonable rápida frente a No hacer nada | 87% | 684 |
| Experta frente a Razonable rápida | 51% | 86 |
| Razonable rápida frente a Respuesta tardía | 84% | 409 |
| Razonable rápida frente a Ciega a la vigilancia | 70% | 55 |
| Razonable rápida frente a Todo al máximo | 100% | 1141 |

_Tiempo: 246.3 s en 15 hilos; 1963 ms por partida (incluido el debrief)._
