# Balance — escenario `geriatria-cdiff`

Monte Carlo headless con **200 semillas** (1–200) × 7 estrategias, 84 días por partida, con la misión dentro del hospital completo. Generado con `npm run balance -- --n 200`.

> Las tasas principales están calibradas con estudios publicados (ver `reports/calibration.md`); el resto de parámetros epidemiológicos son orientativos (`REF_TODO`). Este informe mide el **equilibrio del juego**, no estima nada del mundo real. Los costes, medidores y puntuación son parámetros de diseño.

## Criterios de SPEC §7

| Criterio | Medida | Resultado |
| --- | --- | --- |
| (a) No hacer nada pierde casi siempre (≤ 1 estrella) | 100% de las semillas (umbral 80%) | ✅ |
| (b) Todo al máximo también sale mal (cese o presupuesto negativo) | 100% de las semillas (umbral 80%) | ✅ |
| (c) La razonable gana con 2–3 estrellas en la mayoría de semillas | 92% con ≥ 2 estrellas (umbral 60%); cesada en 8% (máx. 10%) | ✅ |
| (d) El azar importa, pero no decide | CV de la puntuación 0,23 (mín. 0.05); estrella más frecuente 78% (máx. 95%); razonable con ≥ estrellas que nada en 100% (mín. 90%), con más puntuación en 100% (mín. 70%); diferencia pareada 2583,6 (IC 95 % desde 2487,7, debe ser > 0) | ✅ |

## Resultado por estrategia

Media y, entre paréntesis, percentiles 10–90 entre semillas.

| Estrategia | Puntuación | Estrellas 0/1/2/3 | Cesado | € gastados | Presupuesto final < 0 |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 378 (184–560) | 100% / 0% / 0% / 0% | 37% (confianza 37%, reputación 0%) | 0 (0–0) | 0% |
| Todo al máximo | 1227 (660–1839) | 100% / 0% / 0% / 0% | 100% (confianza 100%, reputación 0%) | 18.505 (16.395–22.100) | 0% |
| Razonable rápida | 2962 (2217–3783) | 9% / 0% / 14% / 78% | 8% (confianza 8%, reputación 0%) | 42.656 (33.670–51.010) | 0% |
| Respuesta tardía | 2010 (1475–2580) | 66% / 0% / 17% / 18% | 5% (confianza 5%, reputación 0%) | 33.470 (28.310–38.455) | 0% |
| Ciega a la vigilancia | 2284 (1342–3316) | 74% / 0% / 17% / 10% | 19% (confianza 19%, reputación 0%) | 19.491 (18.160–20.560) | 0% |
| Atención habitual | 620 (161–1118) | 100% / 0% / 0% / 0% | 45% (confianza 45%, reputación 0%) | 5598 (4580–6710) | 0% |
| Experta | 3206 (2363–4063) | 30% / 0% / 6% / 65% | 30% (confianza 30%, reputación 0%) | 45.494 (39.720–51.500) | 0% |

## Salud: la partida frente a su contrafactual (verdad)

Colonizaciones **adquiridas en la unidad** (manos, entorno y desagües), infecciones y muertes atribuibles, frente a la misma semilla sin intervenir. En las partidas con cese, el contrafactual se corta en el mismo día.

| Estrategia | Adquiridas | Contrafactual | Evitadas | Infecciones (cf.) | Muertes atribuibles (cf.) | Días-cama perdidos |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 70,1 (58,0–81,0) | 70,1 (58,0–81,0) | 0,0 | 24,0 (24,0) | 1,48 (1,48) | 0,0 |
| Todo al máximo | 0,3 (0,0–1,0) | 23,7 (13,0–34,0) | 23,4 | 1,1 (7,2) | 0,06 (0,26) | 510,0 |
| Razonable rápida | 22,1 (14,0–31,0) | 72,2 (62,0–84,0) | 50,0 | 10,8 (24,9) | 0,38 (1,56) | 173,2 |
| Respuesta tardía | 38,5 (28,0–49,0) | 72,3 (62,0–84,0) | 33,8 | 16,1 (24,9) | 0,86 (1,56) | 143,7 |
| Ciega a la vigilancia | 41,0 (26,0–55,0) | 70,9 (60,0–83,0) | 29,9 | 13,2 (24,5) | 0,41 (1,51) | 0,0 |
| Atención habitual | 65,9 (54,0–79,0) | 69,2 (56,0–81,0) | 3,3 | 22,8 (23,8) | 0,75 (1,44) | 0,0 |
| Experta | 16,1 (8,0–25,0) | 69,7 (58,0–81,0) | 53,6 | 7,7 (24,1) | 0,28 (1,49) | 200,2 |

## Medidores al final

| Estrategia | Confianza | Moral | Reputación |
| --- | --- | --- | --- |
| No hacer nada | 8 (0–22) | 45 (42–50) | 42 (38–46) |
| Todo al máximo | 0 (0–0) | 34 (26–41) | 71 (67–74) |
| Razonable rápida | 21 (4–40) | 26 (18–34) | 73 (68–77) |
| Respuesta tardía | 19 (5–33) | 24 (16–32) | 61 (46–71) |
| Ciega a la vigilancia | 16 (0–34) | 42 (39–46) | 64 (61–70) |
| Atención habitual | 6 (0–16) | 31 (22–39) | 43 (38–46) |
| Experta | 11 (0–28) | 26 (19–33) | 71 (64–77) |

## Detección y alertas (lo que ve el jugador)

| Estrategia | Portadores reales | Detectados | Día de detección del brote (mediana) | Alertas / partida | Falsas alarmas | SIR conocido final |
| --- | --- | --- | --- | --- | --- | --- |
| No hacer nada | 88,1 | 25% | 6 (sin detectar: 0%) | 4,91 | 5% | 7,16 |
| Todo al máximo | 5,3 | 77% | 2 (sin detectar: 4%) | 0,03 | 100% | 6,35 |
| Razonable rápida | 40,6 | 69% | 2 (sin detectar: 0%) | 1,92 | 16% | 7,01 |
| Respuesta tardía | 57,4 | 55% | 6 (sin detectar: 0%) | 3,15 | 10% | 9,26 |
| Ciega a la vigilancia | 60,2 | 28% | 7 (sin detectar: 0%) | 2,65 | 11% | 5,46 |
| Atención habitual | 83,9 | 27% | 6 (sin detectar: 0%) | 5,31 | 5% | 7,57 |
| Experta | 33,6 | 74% | 1 (sin detectar: 0%) | 1,04 | 21% | 6,88 |

## Objetivos de estrellas cumplidos

| Estrategia | controlTransmission | earlyDetection | noClosure |
| --- | --- | --- | --- |
| No hacer nada | 0% | 60% | 100% |
| Todo al máximo | 100% | 84% | 0% |
| Razonable rápida | 98% | 85% | 100% |
| Respuesta tardía | 35% | 60% | 100% |
| Ciega a la vigilancia | 27% | 51% | 100% |
| Atención habitual | 0% | 61% | 100% |
| Experta | 100% | 93% | 100% |

## Vías de adquisición (verdad)

Reparto de las colonizaciones adquiridas en la unidad por vía, y colonizados importados por partida.

| Estrategia | Manos | Entorno | Desagües | Material compartido | Importados / partida |
| --- | --- | --- | --- | --- | --- |
| No hacer nada | 96% | 3% | 0% | 1% | 11,5 |
| Todo al máximo | 50% | 0% | 0% | 50% | 3,1 |
| Razonable rápida | 90% | 4% | 0% | 6% | 11,3 |
| Respuesta tardía | 94% | 3% | 0% | 3% | 11,4 |
| Ciega a la vigilancia | 97% | 0% | 0% | 3% | 12,0 |
| Atención habitual | 96% | 3% | 0% | 2% | 11,4 |
| Experta | 89% | 4% | 0% | 8% | 11,1 |

## Comparaciones pareadas (misma semilla)

| Comparación | Gana la primera | Diferencia media de puntuación |
| --- | --- | --- |
| Razonable rápida frente a No hacer nada | 100% | 2584 |
| Experta frente a Razonable rápida | 68% | 244 |
| Razonable rápida frente a Respuesta tardía | 93% | 952 |
| Razonable rápida frente a Ciega a la vigilancia | 80% | 677 |
| Razonable rápida frente a Todo al máximo | 100% | 1735 |

_Tiempo: 469.1 s en 3 hilos; 887 ms por partida (incluido el debrief)._
