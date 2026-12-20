# Balance — escenario `medicina-sarm`

Monte Carlo headless con **150 semillas** (1–150) × 7 estrategias, 84 días por partida, con la misión dentro del hospital completo. Generado con `npm run balance -- --n 150`.

> Las tasas principales están calibradas con estudios publicados (ver `reports/calibration.md`); el resto de parámetros epidemiológicos son orientativos (`REF_TODO`). Este informe mide el **equilibrio del juego**, no estima nada del mundo real. Los costes, medidores y puntuación son parámetros de diseño.

## Criterios de SPEC §7

| Criterio | Medida | Resultado |
| --- | --- | --- |
| (a) No hacer nada pierde casi siempre (≤ 1 estrella) | 97% de las semillas (umbral 80%) | ✅ |
| (b) Todo al máximo también sale mal (cese o presupuesto negativo) | 100% de las semillas (umbral 80%) | ✅ |
| (c) La razonable gana con 2–3 estrellas en la mayoría de semillas | 77% con ≥ 2 estrellas (umbral 60%); cesada en 3% (máx. 10%) | ✅ |
| (d) El azar importa, pero no decide | CV de la puntuación 0,49 (mín. 0.05); estrella más frecuente 46% (máx. 95%); razonable con ≥ estrellas que nada en 99% (mín. 90%), con más puntuación en 98% (mín. 70%); diferencia pareada 1341,1 (IC 95 % desde 1216,5, debe ser > 0) | ✅ |

## Resultado por estrategia

Media y, entre paréntesis, percentiles 10–90 entre semillas.

| Estrategia | Puntuación | Estrellas 0/1/2/3 | Cesado | € gastados | Presupuesto final < 0 |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 193 (0–401) | 97% / 0% / 3% / 1% | 0% | 0 (0–0) | 0% |
| Todo al máximo | 520 (244–875) | 100% / 0% / 0% / 0% | 100% (confianza 100%, reputación 0%) | 14.288 (11.826–18.268) | 0% |
| Razonable rápida | 1534 (686–2618) | 23% / 1% / 5% / 46% | 3% (confianza 3%, reputación 0%) | 36.056 (27.019–45.908) | 0% |
| Respuesta tardía | 842 (224–1629) | 65% / 2% / 14% / 17% | 2% (confianza 2%, reputación 0%) | 27.643 (19.268–34.449) | 0% |
| Ciega a la vigilancia | 1131 (99–2155) | 39% / 0% / 14% / 35% | 0% | 21.051 (19.410–22.460) | 0% |
| Atención habitual | 365 (0–948) | 92% / 0% / 3% / 5% | 0% | 2466 (1740–3298) | 0% |
| Experta | 1569 (519–2564) | 24% / 0% / 3% / 60% | 15% (confianza 15%, reputación 0%) | 46.385 (39.735–52.464) | 0% |

## Salud: la partida frente a su contrafactual (verdad)

Colonizaciones **adquiridas en la unidad** (manos, entorno y desagües), infecciones y muertes atribuibles, frente a la misma semilla sin intervenir. En las partidas con cese, el contrafactual se corta en el mismo día.

| Estrategia | Adquiridas | Contrafactual | Evitadas | Infecciones (cf.) | Muertes atribuibles (cf.) | Días-cama perdidos |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 19,4 (7,0–33,0) | 19,4 (7,0–33,0) | 0,0 | 4,9 (4,9) | 1,09 (1,09) | 0,0 |
| Todo al máximo | 0,3 (0,0–1,0) | 3,5 (0,0–7,0) | 3,2 | 0,4 (1,1) | 0,00 (0,09) | 416,1 |
| Razonable rápida | 6,4 (2,0–12,0) | 19,4 (7,0–33,0) | 13,0 | 1,5 (4,9) | 0,11 (1,08) | 174,9 |
| Respuesta tardía | 11,7 (4,0–21,0) | 19,4 (7,0–33,0) | 7,7 | 2,9 (4,9) | 0,40 (1,09) | 150,1 |
| Ciega a la vigilancia | 8,8 (4,0–15,0) | 19,4 (7,0–33,0) | 10,6 | 3,7 (4,9) | 0,35 (1,09) | 0,0 |
| Atención habitual | 18,5 (6,0–33,0) | 19,4 (7,0–33,0) | 1,0 | 4,8 (4,9) | 0,75 (1,09) | 0,0 |
| Experta | 5,0 (1,0–9,0) | 19,1 (7,0–33,0) | 14,2 | 1,2 (4,8) | 0,07 (1,06) | 314,0 |

## Medidores al final

| Estrategia | Confianza | Moral | Reputación |
| --- | --- | --- | --- |
| No hacer nada | 39 (29–49) | 49 (47–52) | 47 (34–68) |
| Todo al máximo | 0 (0–0) | 27 (18–36) | 63 (56–70) |
| Razonable rápida | 40 (17–63) | 40 (36–45) | 75 (70–79) |
| Respuesta tardía | 39 (16–61) | 41 (37–46) | 66 (54–77) |
| Ciega a la vigilancia | 35 (27–43) | 45 (43–48) | 62 (55–68) |
| Atención habitual | 37 (26–49) | 47 (43–51) | 48 (40–62) |
| Experta | 25 (0–50) | 40 (35–44) | 74 (68–79) |

## Detección y alertas (lo que ve el jugador)

| Estrategia | Portadores reales | Detectados | Día de detección del brote (mediana) | Alertas / partida | Falsas alarmas | SIR conocido final |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 43,7 | 11% | 17 (sin detectar: 8%) | 0,55 | 29% | 1,07 |
| Todo al máximo | 5,4 | 73% | 1 (sin detectar: 3%) | 0,35 | 88% | 4,27 |
| Razonable rápida | 29,0 | 61% | 1 (sin detectar: 0%) | 0,91 | 49% | 1,41 |
| Respuesta tardía | 34,7 | 45% | 17 (sin detectar: 1%) | 1,80 | 34% | 2,61 |
| Ciega a la vigilancia | 32,7 | 17% | 18 (sin detectar: 12%) | 0,77 | 67% | 1,24 |
| Atención habitual | 43,0 | 13% | 16 (sin detectar: 6%) | 0,69 | 28% | 1,20 |
| Experta | 26,2 | 73% | 1 (sin detectar: 0%) | 1,85 | 65% | 2,80 |

## Objetivos de estrellas cumplidos

| Estrategia | controlTransmission | earlyDetection | sustainableCare | safeLines |
| --- | --- | --- | --- | --- |
| No hacer nada | 3% | 24% | 100% | 36% |
| Todo al máximo | 100% | 94% | 0% | 100% |
| Razonable rápida | 80% | 83% | 49% | 97% |
| Respuesta tardía | 35% | 23% | 56% | 71% |
| Ciega a la vigilancia | 61% | 23% | 100% | 70% |
| Atención habitual | 8% | 25% | 99% | 46% |
| Experta | 88% | 99% | 17% | 97% |

## Vías de adquisición (verdad)

Reparto de las colonizaciones adquiridas en la unidad por vía, y colonizados importados por partida.

| Estrategia | Manos | Entorno | Desagües | Material compartido | Importados / partida |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 94% | 1% | 0% | 5% | 12,6 |
| Todo al máximo | 77% | 2% | 0% | 21% | 3,0 |
| Razonable rápida | 81% | 6% | 0% | 13% | 11,9 |
| Respuesta tardía | 89% | 3% | 0% | 8% | 12,0 |
| Ciega a la vigilancia | 88% | 1% | 0% | 12% | 12,6 |
| Atención habitual | 94% | 1% | 0% | 5% | 12,6 |
| Experta | 80% | 4% | 0% | 16% | 11,1 |

## Comparaciones pareadas (misma semilla)

| Comparación | Gana la primera | Diferencia media de puntuación |
| --- | --- | --- |
| Razonable rápida frente a No hacer nada | 98% | 1341 |
| Experta frente a Razonable rápida | 53% | 35 |
| Razonable rápida frente a Respuesta tardía | 89% | 692 |
| Razonable rápida frente a Ciega a la vigilancia | 83% | 403 |
| Razonable rápida frente a Todo al máximo | 94% | 1013 |

_Tiempo: 429.4 s en 3 hilos; 1078 ms por partida (incluido el debrief)._
