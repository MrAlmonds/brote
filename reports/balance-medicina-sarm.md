# Balance — escenario `medicina-sarm`

Monte Carlo headless con **200 semillas** (1–200) × 7 estrategias, 84 días por partida, con la misión dentro del hospital completo. Generado con `npm run balance -- --n 200`.

> Las tasas principales están calibradas con estudios publicados (ver `reports/calibration.md`); el resto de parámetros epidemiológicos son orientativos (`REF_TODO`). Este informe mide el **equilibrio del juego**, no estima nada del mundo real. Los costes, medidores y puntuación son parámetros de diseño.

## Criterios de SPEC §7

| Criterio | Medida | Resultado |
| --- | --- | --- |
| (a) No hacer nada pierde casi siempre (≤ 1 estrella) | 95% de las semillas (umbral 80%) | ✅ |
| (b) Todo al máximo también sale mal (cese o presupuesto negativo) | 100% de las semillas (umbral 80%) | ✅ |
| (c) La razonable gana con 2–3 estrellas en la mayoría de semillas | 68% con ≥ 2 estrellas (umbral 60%); cesada en 2% (máx. 10%) | ✅ |
| (d) El azar importa, pero no decide | CV de la puntuación 0,56 (mín. 0.05); estrella más frecuente 60% (máx. 95%); razonable con ≥ estrellas que nada en 98% (mín. 90%), con más puntuación en 78% (mín. 70%); diferencia pareada 545,2 (IC 95 % desde 455,8, debe ser > 0) | ✅ |

## Resultado por estrategia

Media y, entre paréntesis, percentiles 10–90 entre semillas.

| Estrategia | Puntuación | Estrellas 0/1/2/3 | Cesado | € gastados | Presupuesto final < 0 |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 583 (479–603) | 95% / 0% / 5% / 1% | 0% | 0 (0–0) | 0% |
| Todo al máximo | 529 (168–987) | 100% / 0% / 0% / 0% | 100% (confianza 100%, reputación 0%) | 20.196 (18.256–22.198) | 0% |
| Razonable rápida | 1128 (409–1838) | 32% / 0% / 9% / 60% | 2% (confianza 2%, reputación 0%) | 32.382 (23.808–42.626) | 0% |
| Respuesta tardía | 909 (470–1451) | 61% / 0% / 32% / 8% | 0% | 23.924 (15.594–31.364) | 0% |
| Ciega a la vigilancia | 1201 (570–1931) | 34% / 0% / 56% / 10% | 0% | 18.350 (16.860–18.860) | 0% |
| Atención habitual | 647 (518–837) | 93% / 0% / 7% / 1% | 0% | 197 (16–464) | 0% |
| Experta | 1128 (452–2171) | 28% / 0% / 2% / 70% | 19% (confianza 19%, reputación 0%) | 43.261 (37.780–49.748) | 0% |

## Salud: la partida frente a su contrafactual (verdad)

Colonizaciones **adquiridas en la unidad** (manos, entorno y desagües), infecciones y muertes atribuibles, frente a la misma semilla sin intervenir. En las partidas con cese, el contrafactual se corta en el mismo día.

| Estrategia | Adquiridas | Contrafactual | Evitadas | Infecciones (cf.) | Muertes atribuibles (cf.) | Días-cama perdidos |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 14,2 (5,0–26,0) | 14,2 (5,0–26,0) | 0,0 | 1,6 (1,6) | 0,13 (0,13) | 0,0 |
| Todo al máximo | 0,3 (0,0–1,0) | 4,8 (1,0–10,0) | 4,5 | 0,2 (0,6) | 0,01 (0,03) | 641,0 |
| Razonable rápida | 5,4 (2,0–11,0) | 14,2 (5,0–26,0) | 8,8 | 0,9 (1,6) | 0,09 (0,13) | 189,1 |
| Respuesta tardía | 8,4 (3,0–15,0) | 14,2 (5,0–26,0) | 5,8 | 1,3 (1,6) | 0,12 (0,13) | 147,0 |
| Ciega a la vigilancia | 6,1 (2,0–11,0) | 14,2 (5,0–26,0) | 8,1 | 1,1 (1,6) | 0,08 (0,13) | 0,0 |
| Atención habitual | 13,4 (5,0–25,0) | 14,2 (5,0–26,0) | 0,8 | 1,6 (1,6) | 0,13 (0,13) | 0,0 |
| Experta | 3,3 (1,0–6,0) | 13,8 (5,0–25,0) | 10,5 | 0,9 (1,6) | 0,07 (0,13) | 354,0 |

## Medidores al final

| Estrategia | Confianza | Moral | Reputación |
| --- | --- | --- | --- |
| No hacer nada | 49 (44–52) | 49 (47–53) | 64 (58–68) |
| Todo al máximo | 0 (0–0) | 26 (16–35) | 70 (70–70) |
| Razonable rápida | 42 (19–61) | 40 (35–45) | 72 (70–75) |
| Respuesta tardía | 47 (30–63) | 39 (35–44) | 72 (67–75) |
| Ciega a la vigilancia | 42 (35–48) | 45 (43–48) | 69 (64–72) |
| Atención habitual | 49 (43–52) | 48 (45–52) | 64 (58–68) |
| Experta | 19 (0–41) | 39 (34–44) | 73 (72–75) |

## Detección y alertas (lo que ve el jugador)

| Estrategia | Portadores reales | Detectados | Día de detección del brote (mediana) | Alertas / partida | Falsas alarmas | SIR conocido final |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 37,6 | 10% | 18 (sin detectar: 16%) | 0,33 | 32% | 0,81 |
| Todo al máximo | 5,9 | 74% | 1 (sin detectar: 1%) | 0,39 | 94% | 4,19 |
| Razonable rápida | 26,7 | 62% | 1 (sin detectar: 1%) | 0,80 | 66% | 1,24 |
| Respuesta tardía | 30,5 | 42% | 22 (sin detectar: 6%) | 1,27 | 58% | 1,92 |
| Ciega a la vigilancia | 29,2 | 16% | 23 (sin detectar: 19%) | 0,64 | 65% | 1,01 |
| Atención habitual | 36,7 | 10% | 19 (sin detectar: 16%) | 0,32 | 33% | 0,80 |
| Experta | 23,1 | 75% | 1 (sin detectar: 0%) | 1,60 | 78% | 2,57 |

## Objetivos de estrellas cumplidos

| Estrategia | controlTransmission | earlyDetection | noClosure |
| --- | --- | --- | --- |
| No hacer nada | 6% | 20% | 100% |
| Todo al máximo | 100% | 98% | 0% |
| Razonable rápida | 69% | 89% | 100% |
| Respuesta tardía | 40% | 20% | 100% |
| Ciega a la vigilancia | 66% | 15% | 100% |
| Atención habitual | 7% | 20% | 100% |
| Experta | 90% | 97% | 100% |

## Vías de adquisición (verdad)

Reparto de las colonizaciones adquiridas en la unidad por vía, y colonizados importados por partida.

| Estrategia | Manos | Entorno | Desagües | Material compartido | Importados / partida |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 91% | 2% | 0% | 7% | 12,6 |
| Todo al máximo | 58% | 2% | 0% | 41% | 2,7 |
| Razonable rápida | 76% | 8% | 0% | 16% | 11,7 |
| Respuesta tardía | 85% | 4% | 0% | 11% | 11,8 |
| Ciega a la vigilancia | 84% | 1% | 0% | 16% | 12,6 |
| Atención habitual | 91% | 2% | 0% | 7% | 12,6 |
| Experta | 68% | 8% | 0% | 24% | 10,8 |

## Comparaciones pareadas (misma semilla)

| Comparación | Gana la primera | Diferencia media de puntuación |
| --- | --- | --- |
| Razonable rápida frente a No hacer nada | 78% | 545 |
| Experta frente a Razonable rápida | 44% | 0 |
| Razonable rápida frente a Respuesta tardía | 67% | 219 |
| Razonable rápida frente a Ciega a la vigilancia | 43% | -73 |
| Razonable rápida frente a Todo al máximo | 87% | 599 |

_Tiempo: 261.1 s en 15 hilos; 2408 ms por partida (incluido el debrief)._
