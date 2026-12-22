# Balance — escenario `medicina-sarm`

Monte Carlo headless con **150 semillas** (1–150) × 7 estrategias, 84 días por partida, con la misión dentro del hospital completo. Generado con `npm run balance -- --n 150`.

> Las tasas principales están calibradas con estudios publicados (ver `reports/calibration.md`); el resto de parámetros epidemiológicos son orientativos (`REF_TODO`). Este informe mide el **equilibrio del juego**, no estima nada del mundo real. Los costes, medidores y puntuación son parámetros de diseño.

## Criterios de SPEC §7

| Criterio | Medida | Resultado |
| --- | --- | --- |
| (a) No hacer nada pierde casi siempre (≤ 1 estrella) | 97% de las semillas (umbral 80%) | ✅ |
| (b) Todo al máximo también sale mal (cese o presupuesto negativo) | 100% de las semillas (umbral 80%) | ✅ |
| (c) La razonable gana con 2–3 estrellas en la mayoría de semillas | 77% con ≥ 2 estrellas (umbral 60%); cesada en 1% (máx. 10%) | ✅ |
| (d) El azar importa, pero no decide | CV de la puntuación 0,49 (mín. 0.05); estrella más frecuente 45% (máx. 95%); razonable con ≥ estrellas que nada en 98% (mín. 90%), con más puntuación en 97% (mín. 70%); diferencia pareada 1254,4 (IC 95 % desde 1137,7, debe ser > 0) | ✅ |

## Resultado por estrategia

Media y, entre paréntesis, percentiles 10–90 entre semillas.

| Estrategia | Puntuación | Estrellas 0/1/2/3 | Cesado | € gastados | Presupuesto final < 0 |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 188 (0–397) | 97% / 0% / 1% / 1% | 0% | 0 (0–0) | 0% |
| Todo al máximo | 499 (248–847) | 100% / 0% / 0% / 0% | 100% (confianza 100%, reputación 0%) | 14.194 (11.596–17.594) | 0% |
| Razonable rápida | 1442 (633–2467) | 23% / 0% / 4% / 45% | 1% (confianza 1%, reputación 0%) | 34.553 (25.291–43.188) | 0% |
| Respuesta tardía | 822 (200–1574) | 60% / 2% / 17% / 17% | 2% (confianza 2%, reputación 0%) | 26.281 (18.648–34.292) | 0% |
| Ciega a la vigilancia | 1071 (227–1900) | 33% / 0% / 17% / 44% | 0% | 20.988 (19.410–22.310) | 0% |
| Atención habitual | 335 (0–867) | 93% / 0% / 3% / 3% | 0% | 2299 (1556–3020) | 0% |
| Experta | 1499 (709–2503) | 20% / 0% / 3% / 59% | 9% (confianza 9%, reputación 0%) | 46.153 (40.201–52.603) | 0% |

## Salud: la partida frente a su contrafactual (verdad)

Colonizaciones **adquiridas en la unidad** (manos, entorno y desagües), infecciones y muertes atribuibles, frente a la misma semilla sin intervenir. En las partidas con cese, el contrafactual se corta en el mismo día.

| Estrategia | Adquiridas | Contrafactual | Evitadas | Infecciones (cf.) | Muertes atribuibles (cf.) | Días-cama perdidos |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 18,4 (6,0–30,0) | 18,4 (6,0–30,0) | 0,0 | 3,6 (3,6) | 0,95 (0,95) | 0,0 |
| Todo al máximo | 0,3 (0,0–1,0) | 3,3 (0,0–7,0) | 3,0 | 0,3 (0,8) | 0,00 (0,09) | 413,8 |
| Razonable rápida | 6,5 (2,0–12,0) | 18,4 (6,0–30,0) | 11,9 | 0,7 (3,6) | 0,04 (0,95) | 147,2 |
| Respuesta tardía | 10,8 (4,0–21,0) | 18,4 (6,0–30,0) | 7,5 | 1,7 (3,6) | 0,33 (0,95) | 131,1 |
| Ciega a la vigilancia | 7,9 (3,0–15,0) | 18,4 (6,0–30,0) | 10,5 | 2,8 (3,6) | 0,31 (0,95) | 0,0 |
| Atención habitual | 17,4 (7,0–31,0) | 18,4 (6,0–30,0) | 1,0 | 3,6 (3,6) | 0,71 (0,95) | 0,0 |
| Experta | 4,6 (2,0–8,0) | 18,2 (6,0–30,0) | 13,6 | 0,6 (3,6) | 0,03 (0,94) | 299,2 |

## Medidores al final

| Estrategia | Confianza | Moral | Reputación |
| --- | --- | --- | --- |
| No hacer nada | 42 (33–50) | 49 (47–52) | 51 (40–68) |
| Todo al máximo | 0 (0–0) | 27 (18–37) | 63 (56–68) |
| Razonable rápida | 43 (21–63) | 41 (36–46) | 75 (70–79) |
| Respuesta tardía | 43 (22–62) | 41 (36–45) | 68 (55–77) |
| Ciega a la vigilancia | 37 (30–44) | 45 (43–48) | 63 (56–68) |
| Atención habitual | 41 (33–49) | 48 (44–51) | 51 (40–68) |
| Experta | 28 (5–51) | 40 (36–44) | 74 (68–79) |

## Detección y alertas (lo que ve el jugador)

| Estrategia | Portadores reales | Detectados | Día de detección del brote (mediana) | Alertas / partida | Falsas alarmas | SIR conocido final |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 42,7 | 9% | 19 (sin detectar: 13%) | 0,35 | 17% | 0,82 |
| Todo al máximo | 5,4 | 73% | 1 (sin detectar: 2%) | 0,31 | 91% | 4,19 |
| Razonable rápida | 29,0 | 58% | 1 (sin detectar: 0%) | 0,77 | 50% | 1,21 |
| Respuesta tardía | 33,9 | 42% | 22 (sin detectar: 3%) | 1,51 | 42% | 2,25 |
| Ciega a la vigilancia | 31,9 | 14% | 26 (sin detectar: 15%) | 0,61 | 77% | 1,08 |
| Atención habitual | 41,7 | 10% | 19 (sin detectar: 14%) | 0,41 | 28% | 0,89 |
| Experta | 26,0 | 72% | 1 (sin detectar: 0%) | 1,76 | 70% | 2,69 |

## Objetivos de estrellas cumplidos

| Estrategia | controlTransmission | earlyDetection | sustainableCare | safeLines |
| --- | --- | --- | --- | --- |
| No hacer nada | 3% | 17% | 100% | 39% |
| Todo al máximo | 100% | 94% | 0% | 100% |
| Razonable rápida | 77% | 80% | 57% | 97% |
| Respuesta tardía | 41% | 16% | 61% | 71% |
| Ciega a la vigilancia | 67% | 13% | 100% | 70% |
| Atención habitual | 7% | 14% | 99% | 47% |
| Experta | 87% | 98% | 21% | 97% |

## Vías de adquisición (verdad)

Reparto de las colonizaciones adquiridas en la unidad por vía, y colonizados importados por partida.

| Estrategia | Manos | Entorno | Desagües | Material compartido | Importados / partida |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 93% | 2% | 0% | 5% | 12,7 |
| Todo al máximo | 73% | 2% | 0% | 24% | 3,0 |
| Razonable rápida | 83% | 6% | 0% | 11% | 12,0 |
| Respuesta tardía | 89% | 3% | 0% | 8% | 12,0 |
| Ciega a la vigilancia | 88% | 1% | 0% | 11% | 12,6 |
| Atención habitual | 93% | 2% | 0% | 5% | 12,6 |
| Experta | 75% | 5% | 0% | 20% | 11,5 |

## Comparaciones pareadas (misma semilla)

| Comparación | Gana la primera | Diferencia media de puntuación |
| --- | --- | --- |
| Razonable rápida frente a No hacer nada | 97% | 1254 |
| Experta frente a Razonable rápida | 57% | 57 |
| Razonable rápida frente a Respuesta tardía | 90% | 620 |
| Razonable rápida frente a Ciega a la vigilancia | 81% | 371 |
| Razonable rápida frente a Todo al máximo | 95% | 943 |

_Tiempo: 442.2 s en 3 hilos; 1119 ms por partida (incluido el debrief)._
