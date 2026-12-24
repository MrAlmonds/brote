# Calibración frente a la literatura

Partidas sin intervenir (contrafactual), 200 semillas por escenario. Media y percentiles 10–90 de cada métrica por partida. Generado con `npm run calibrate`.

Una diana «en rango» indica que la media cae dentro del intervalo aceptado. Los intervalos y su justificación están en `tools/calibrationTargets.ts`; las fuentes, en `REFERENCES.md`.

## uci-kpc

| Métrica | Modelo (media) | P10–P90 | Diana | Fuente | |
|---|---|---|---|---|---|
| Adquisiciones por 1.000 pacientes-día | 12.4 | 1.4–25.8 | 5.0–13.0 | PMID 41451987, 25537877 | en rango |
| Colonizados al ingreso | 1.3 % | 0.0 %–2.7 % | 0.5 %–2.9 % | PMID 41451987 | en rango |
| Colonizados que se infectan | 19.7 % | 0.0 %–33.3 % | 12.0 %–22.0 % | PMID 26899297, 30688629 | en rango |
| Días de colonización a infección (mediana) | 3.5 | 0.7–7.7 | 2.0–8.0 | PMID 30688629 | en rango |
| Cumplimiento de higiene de manos | 45 % | 42 %–48 % | 30 %–50 % | PMID 20088678 | en rango |

## medicina-sarm

| Métrica | Modelo (media) | P10–P90 | Diana | Fuente | |
|---|---|---|---|---|---|
| Adquisiciones por 1.000 pacientes-día | 5.9 | 1.8–10.6 | 1.5–6.0 | PMID 24836438 | en rango |
| Colonizados que se infectan durante el ingreso | 4.5 % | 0.0 %–10.0 % | 1.5 %–5.0 % | PMID 30107401 | en rango |
| Cumplimiento de higiene de manos | 33 % | 31 %–36 % | 30 %–50 % | PMID 20088678 | en rango |

### medicina-sarm: vías, flebitis y bacteriemia

Sucesos raros: se suman las 200 partidas antes de dividir (591 bacteriemias) y el intervalo del 95 % sale de remuestrear partidas enteras. En el juego las bacteriemias son 10 veces más frecuentes que en la realidad para que quepan en doce semanas; aquí las tasas se comparan sin esa amplificación.

| Métrica | Modelo | IC 95 % | Diana | Fuente | |
|---|---|---|---|---|---|
| Ingresados con vía periférica un día cualquiera | 79.0 % | 78.8 %–79.2 % | 70.0 %–85.0 % | PMID 25824558 | en rango |
| Flebitis por 1.000 días de vía | 39.9 | 39.3–40.5 | 24.5–51.4 | PMID 23084473 | en rango |
| Flebitis por 100 vías | 19.3 | 19.0–19.6 | 12.0–31.0 | PMID 23084473, 33016412, 28045921, 31547791 | en rango |
| Vías con signos locales un día cualquiera | 9.3 % | 9.1 %–9.5 % | 5.0 %–10.0 % | PMID 25824558, 29813140 | en rango |
| Bacteriemias por vía periférica y S. aureus por 1.000 pacientes-día (sin amplificar) | 0.12 | 0.11–0.13 | 0.06–0.15 | PMID 17719678, 29928942 | en rango |
| Bacteriemias por catéter central y S. aureus por 1.000 días de catéter (sin amplificar) | 0.70 | 0.56–0.85 | 0.50–1.20 | PMID 16970212, 17719678 | en rango |
| Bacteriemias por vía periférica pasadas las 72 h | 63.2 % | 59.4 %–66.8 % | 50.0 %–72.0 % | PMID 23130638, 17719678 | en rango |
| Bacteriemias que acaban en endocarditis | 6.8 % | 4.2 %–9.1 % | 4.0 %–13.0 % | PMID 25810284, 24247070, 26916042 | en rango |
| Bacteriemias con endocarditis o foco a distancia | 14.7 % | 11.5 %–17.3 % | 7.0 %–17.0 % | PMID 15714415, 17719678 | en rango |
| Mortalidad por cualquier causa a los 30 días de la bacteriemia | 20.1 % | 16.8 %–23.6 % | 13.0 %–22.0 % | PMID 35339678, 29928942, 33961992 | en rango |
| Revisión sistemática: reducción de flebitis por 100 vías | 47.3 % | 46.7 %–47.9 % | 35.0 %–60.0 % | PMID 23084473 | en rango |
| Revisión sistemática: reducción de bacteriemias por vía periférica | 70.1 % | 65.8 %–73.9 % | 50.0 %–80.0 % | PMID 29928942 | en rango |

## geriatria-cdiff

| Métrica | Modelo (media) | P10–P90 | Diana | Fuente | |
|---|---|---|---|---|---|
| Portadores al ingreso | 7.7 % | 5.0 %–10.4 % | 5.7 %–11.1 % | PMID 25732416 | en rango |
| Portadores que desarrollan infección | 27.5 % | 20.5 %–34.2 % | 10.0 %–35.0 % | PMID 25732416 | en rango |
| Cumplimiento de higiene de manos | 34 % | 31 %–37 % | 30 %–50 % | PMID 20088678 | en rango |

## cirugia-isq

| Métrica | Modelo (media) | P10–P90 | Diana | Fuente | |
|---|---|---|---|---|---|
| ISQ que aparecen tras el alta | 80 % | 64 %–100 % | 40 %–80 % | PMID 27463235 | en rango |
| ISQ por S. aureus por 100 ingresos | 4.0 | 2.4–5.9 | 1.0–9.9 | PMID 27463235 | en rango |
| Cumplimiento de higiene de manos | 35 % | 32 %–37 % | 30 %–50 % | PMID 20088678 | en rango |

## onco-aspergillus

| Métrica | Modelo (media) | P10–P90 | Diana | Fuente | |
|---|---|---|---|---|---|
| Cumplimiento de higiene de manos | 36 % | 34 %–39 % | 30 %–50 % | PMID 20088678 | en rango |
