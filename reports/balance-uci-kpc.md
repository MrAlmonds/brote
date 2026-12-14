# Balance — escenario `uci-kpc`

Monte Carlo headless con **100 semillas** (1–100) × 7 estrategias, 84 días por partida. Generado con `npm run balance -- --n 100`.

> Todos los parámetros epidemiológicos son orientativos (`REF_TODO`): este informe mide el **equilibrio del juego**, no estima nada del mundo real. Los costes, medidores y puntuación son parámetros de diseño.

## Criterios de SPEC §7

| Criterio | Medida | Resultado |
| --- | --- | --- |
| (a) No hacer nada pierde casi siempre (≤ 1 estrella) | 95% de las semillas (umbral 80%) | ✅ |
| (b) Todo al máximo también sale mal (cese o presupuesto negativo) | 100% de las semillas (umbral 80%) | ✅ |
| (c) La razonable gana con 2–3 estrellas en la mayoría de semillas | 81% con ≥ 2 estrellas (umbral 60%); cesada en 0% (máx. 10%) | ✅ |
| (d) El azar importa, pero no decide | CV de la puntuación 0,46 (mín. 0.05); estrella más frecuente 64% (máx. 95%); razonable > nada en 86% de las semillas (mín. 90%) | ❌ |

## Resultado por estrategia

Media y, entre paréntesis, percentiles 10–90 entre semillas.

| Estrategia | Puntuación | Estrellas 0/1/2/3 | Cesado | € gastados | Presupuesto final < 0 |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 534 (369–625) | 95% / 0% / 4% / 1% | 0% | 0 (0–0) | 0% |
| Todo al máximo | 88 (0–355) | 100% / 0% / 0% / 0% | 100% (confianza 100%, reputación 0%) | 17.986 (16.770–19.110) | 100% |
| Razonable rápida | 1251 (580–2145) | 19% / 0% / 17% / 64% | 0% | 19.803 (13.830–27.220) | 0% |
| Respuesta tardía | 830 (453–1355) | 76% / 0% / 21% / 3% | 0% | 16.713 (11.230–22.810) | 0% |
| Ciega a la vigilancia | 1154 (528–1957) | 26% / 0% / 52% / 22% | 0% | 23.437 (21.900–24.650) | 0% |
| Atención habitual | 747 (417–1188) | 83% / 0% / 13% / 4% | 0% | 3445 (2450–4660) | 0% |
| Experta | 1329 (590–2204) | 10% / 0% / 10% / 80% | 0% | 25.500 (21.390–29.600) | 0% |

## Salud: la partida frente a su contrafactual (verdad)

Colonizaciones **adquiridas en la unidad** (manos, entorno y desagües), infecciones y muertes atribuibles, frente a la misma semilla sin intervenir. En las partidas con cese, el contrafactual se corta en el mismo día.

| Estrategia | Adquiridas | Contrafactual | Evitadas | Infecciones (cf.) | Muertes atribuibles (cf.) | Días-cama perdidos |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 21,0 (5,0–37,0) | 21,0 (5,0–37,0) | 0,0 | 3,8 (3,8) | 0,67 (0,67) | 0,0 |
| Todo al máximo | 0,2 (0,0–1,0) | 4,3 (0,0–9,0) | 4,2 | 0,5 (0,9) | 0,00 (0,00) | 163,2 |
| Razonable rápida | 5,5 (1,0–14,0) | 21,0 (5,0–37,0) | 15,5 | 1,6 (3,8) | 0,19 (0,67) | 0,0 |
| Respuesta tardía | 13,9 (4,0–25,0) | 21,0 (5,0–37,0) | 7,1 | 2,9 (3,8) | 0,40 (0,67) | 0,3 |
| Ciega a la vigilancia | 7,1 (1,0–16,0) | 21,0 (5,0–37,0) | 13,8 | 1,6 (3,8) | 0,17 (0,67) | 0,0 |
| Atención habitual | 17,2 (4,0–31,0) | 21,0 (5,0–37,0) | 3,8 | 3,3 (3,8) | 0,29 (0,67) | 0,0 |
| Experta | 3,6 (0,0–7,0) | 21,0 (5,0–37,0) | 17,3 | 1,2 (3,8) | 0,11 (0,67) | 0,8 |

## Medidores al final

| Estrategia | Confianza | Moral | Reputación |
| --- | --- | --- | --- |
| No hacer nada | 47 (35–57) | 68 (67–69) | 57 (48–70) |
| Todo al máximo | 0 (0–0) | 46 (41–50) | 70 (70–70) |
| Razonable rápida | 59 (50–70) | 63 (60–67) | 71 (66–78) |
| Respuesta tardía | 60 (52–70) | 62 (59–66) | 69 (60–75) |
| Ciega a la vigilancia | 39 (28–45) | 64 (63–65) | 69 (60–72) |
| Atención habitual | 46 (35–55) | 67 (64–69) | 59 (48–70) |
| Experta | 58 (45–70) | 63 (61–65) | 73 (67–75) |

## Detección y alertas (lo que ve el jugador)

| Estrategia | Portadores reales | Detectados | Día de detección del brote (mediana) | Alertas / partida | Falsas alarmas | SIR conocido final |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 23,7 | 21% | 7 (sin detectar: 5%) | 0,79 | 4% | 2,68 |
| Todo al máximo | 1,4 | 91% | 2 (sin detectar: 1%) | 0,02 | 100% | 2,61 |
| Razonable rápida | 8,4 | 54% | 2 (sin detectar: 2%) | 0,42 | 10% | 1,57 |
| Respuesta tardía | 16,7 | 44% | 7 (sin detectar: 5%) | 1,29 | 6% | 3,89 |
| Ciega a la vigilancia | 10,0 | 27% | 9 (sin detectar: 11%) | 0,25 | 12% | 1,40 |
| Atención habitual | 20,0 | 22% | 8 (sin detectar: 5%) | 0,64 | 2% | 2,41 |
| Experta | 6,5 | 68% | 2 (sin detectar: 0%) | 0,43 | 28% | 2,11 |

## Objetivos de estrellas cumplidos

| Estrategia | controlTransmission | earlyDetection | noClosure |
| --- | --- | --- | --- |
| No hacer nada | 5% | 28% | 100% |
| Todo al máximo | 100% | 88% | 1% |
| Razonable rápida | 81% | 79% | 100% |
| Respuesta tardía | 24% | 28% | 100% |
| Ciega a la vigilancia | 74% | 28% | 100% |
| Atención habitual | 17% | 27% | 100% |
| Experta | 90% | 89% | 100% |

## Vías de adquisición (verdad)

Reparto de las colonizaciones adquiridas en la unidad por vía, y colonizados importados por partida.

| Estrategia | Manos | Entorno | Desagües | Importados / partida |
| --- | --- | --- | --- | --- |
| No hacer nada | 79% | 4% | 17% | 2,9 |
| Todo al máximo | 73% | 13% | 13% | 1,3 |
| Razonable rápida | 67% | 7% | 25% | 2,9 |
| Respuesta tardía | 70% | 7% | 24% | 2,9 |
| Ciega a la vigilancia | 66% | 2% | 32% | 2,9 |
| Atención habitual | 75% | 4% | 21% | 2,9 |
| Experta | 68% | 9% | 23% | 2,9 |

## Comparaciones pareadas (misma semilla)

| Comparación | Gana la primera | Diferencia media de puntuación |
| --- | --- | --- |
| Razonable rápida frente a No hacer nada | 86% | 716 |
| Experta frente a Razonable rápida | 57% | 79 |
| Razonable rápida frente a Respuesta tardía | 82% | 421 |
| Razonable rápida frente a Ciega a la vigilancia | 72% | 97 |
| Razonable rápida frente a Todo al máximo | 100% | 1163 |

_Tiempo: 63.5 s en 3 hilos; 245 ms por partida (incluido el debrief)._
