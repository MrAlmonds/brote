# Balance — escenario `geriatria-cdiff`

Monte Carlo headless con **200 semillas** (1–200) × 7 estrategias, 84 días por partida, con la misión dentro del hospital completo. Generado con `npm run balance -- --n 200`.

> Las tasas principales están calibradas con estudios publicados (ver `reports/calibration.md`); el resto de parámetros epidemiológicos son orientativos (`REF_TODO`). Este informe mide el **equilibrio del juego**, no estima nada del mundo real. Los costes, medidores y puntuación son parámetros de diseño.

## Criterios de SPEC §7

| Criterio | Medida | Resultado |
| --- | --- | --- |
| (a) No hacer nada pierde casi siempre (≤ 1 estrella) | 100% de las semillas (umbral 80%) | ✅ |
| (b) Todo al máximo también sale mal (cese o presupuesto negativo) | 100% de las semillas (umbral 80%) | ✅ |
| (c) La razonable gana con 2–3 estrellas en la mayoría de semillas | 88% con ≥ 2 estrellas (umbral 60%); cesada en 10% (máx. 10%) | ✅ |
| (d) El azar importa, pero no decide | CV de la puntuación 0,25 (mín. 0.05); estrella más frecuente 73% (máx. 95%); razonable con ≥ estrellas que nada en 100% (mín. 90%), con más puntuación en 100% (mín. 70%); diferencia pareada 2436,6 (IC 95 % desde 2335,0, debe ser > 0) | ✅ |

## Resultado por estrategia

Media y, entre paréntesis, percentiles 10–90 entre semillas.

| Estrategia | Puntuación | Estrellas 0/1/2/3 | Cesado | € gastados | Presupuesto final < 0 |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 398 (191–555) | 100% / 0% / 0% / 0% | 42% (confianza 42%, reputación 0%) | 0 (0–0) | 0% |
| Todo al máximo | 1089 (499–1657) | 100% / 0% / 0% / 0% | 100% (confianza 100%, reputación 0%) | 17.613 (16.125–20.815) | 0% |
| Razonable rápida | 2835 (1981–3843) | 13% / 0% / 15% / 73% | 10% (confianza 10%, reputación 0%) | 41.815 (35.085–49.410) | 0% |
| Respuesta tardía | 1959 (1397–2557) | 62% / 0% / 20% / 19% | 7% (confianza 7%, reputación 0%) | 33.242 (28.110–38.350) | 0% |
| Ciega a la vigilancia | 2279 (1412–3268) | 66% / 0% / 23% / 12% | 14% (confianza 14%, reputación 0%) | 18.931 (18.310–19.810) | 0% |
| Atención habitual | 636 (222–1083) | 100% / 0% / 0% / 0% | 59% (confianza 59%, reputación 0%) | 5393 (4180–6620) | 0% |
| Experta | 3034 (2161–3892) | 38% / 0% / 5% / 57% | 38% (confianza 38%, reputación 0%) | 44.129 (37.885–50.035) | 0% |

## Salud: la partida frente a su contrafactual (verdad)

Colonizaciones **adquiridas en la unidad** (manos, entorno y desagües), infecciones y muertes atribuibles, frente a la misma semilla sin intervenir. En las partidas con cese, el contrafactual se corta en el mismo día.

| Estrategia | Adquiridas | Contrafactual | Evitadas | Infecciones (cf.) | Muertes atribuibles (cf.) | Días-cama perdidos |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 66,4 (55,0–79,0) | 66,4 (55,0–79,0) | 0,0 | 23,0 (23,0) | 1,28 (1,28) | 0,0 |
| Todo al máximo | 0,3 (0,0–1,0) | 20,7 (11,0–30,0) | 20,4 | 1,1 (6,5) | 0,06 (0,22) | 491,0 |
| Razonable rápida | 21,2 (13,0–30,0) | 69,2 (57,0–82,0) | 48,0 | 10,7 (24,0) | 0,37 (1,38) | 176,6 |
| Respuesta tardía | 36,4 (24,0–48,0) | 69,2 (57,0–81,0) | 32,8 | 15,6 (24,1) | 0,72 (1,37) | 147,0 |
| Ciega a la vigilancia | 39,0 (25,0–54,0) | 68,8 (56,0–82,0) | 29,8 | 12,6 (23,8) | 0,39 (1,35) | 0,0 |
| Atención habitual | 61,3 (48,0–74,0) | 65,0 (53,0–78,0) | 3,7 | 21,6 (22,5) | 0,64 (1,23) | 0,0 |
| Experta | 15,7 (9,0–24,0) | 66,2 (54,0–80,0) | 50,5 | 7,5 (23,0) | 0,23 (1,28) | 198,4 |

## Medidores al final

| Estrategia | Confianza | Moral | Reputación |
| --- | --- | --- | --- |
| No hacer nada | 6 (0–17) | 45 (42–50) | 48 (48–48) |
| Todo al máximo | 0 (0–0) | 34 (28–40) | 69 (64–70) |
| Razonable rápida | 20 (0–36) | 27 (19–36) | 69 (63–73) |
| Respuesta tardía | 16 (2–29) | 25 (17–32) | 63 (55–71) |
| Ciega a la vigilancia | 17 (0–35) | 42 (39–46) | 60 (58–66) |
| Atención habitual | 4 (0–14) | 31 (21–39) | 49 (48–48) |
| Experta | 11 (0–26) | 26 (19–33) | 68 (60–73) |

## Detección y alertas (lo que ve el jugador)

| Estrategia | Portadores reales | Detectados | Día de detección del brote (mediana) | Alertas / partida | Falsas alarmas | SIR conocido final |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 83,9 | 25% | 6 (sin detectar: 0%) | 4,72 | 6% | 6,99 |
| Todo al máximo | 4,9 | 76% | 2 (sin detectar: 5%) | 0,04 | 86% | 6,49 |
| Razonable rápida | 39,2 | 70% | 2 (sin detectar: 0%) | 1,91 | 18% | 7,00 |
| Respuesta tardía | 54,8 | 55% | 6 (sin detectar: 0%) | 3,18 | 12% | 9,09 |
| Ciega a la vigilancia | 57,9 | 28% | 8 (sin detectar: 0%) | 2,45 | 12% | 5,29 |
| Atención habitual | 78,8 | 27% | 6 (sin detectar: 0%) | 4,97 | 6% | 7,30 |
| Experta | 32,7 | 74% | 1 (sin detectar: 0%) | 1,00 | 23% | 6,99 |

## Objetivos de estrellas cumplidos

| Estrategia | controlTransmission | earlyDetection | noClosure |
| --- | --- | --- | --- |
| No hacer nada | 0% | 58% | 100% |
| Todo al máximo | 100% | 84% | 0% |
| Razonable rápida | 96% | 84% | 100% |
| Respuesta tardía | 38% | 58% | 100% |
| Ciega a la vigilancia | 35% | 49% | 100% |
| Atención habitual | 0% | 59% | 100% |
| Experta | 100% | 94% | 100% |

## Vías de adquisición (verdad)

Reparto de las colonizaciones adquiridas en la unidad por vía, y colonizados importados por partida.

| Estrategia | Manos | Entorno | Desagües | Material compartido | Importados / partida |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 96% | 3% | 0% | 1% | 11,4 |
| Todo al máximo | 50% | 0% | 0% | 50% | 3,0 |
| Razonable rápida | 91% | 4% | 0% | 5% | 11,2 |
| Respuesta tardía | 94% | 3% | 0% | 3% | 11,1 |
| Ciega a la vigilancia | 97% | 0% | 0% | 3% | 11,9 |
| Atención habitual | 96% | 3% | 0% | 2% | 11,3 |
| Experta | 89% | 3% | 0% | 8% | 10,8 |

## Comparaciones pareadas (misma semilla)

| Comparación | Gana la primera | Diferencia media de puntuación |
| --- | --- | --- |
| Razonable rápida frente a No hacer nada | 100% | 2437 |
| Experta frente a Razonable rápida | 63% | 199 |
| Razonable rápida frente a Respuesta tardía | 92% | 876 |
| Razonable rápida frente a Ciega a la vigilancia | 76% | 556 |
| Razonable rápida frente a Todo al máximo | 100% | 1746 |

_Tiempo: 293.6 s en 15 hilos; 2713 ms por partida (incluido el debrief)._
