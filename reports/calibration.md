# Calibración frente a la literatura

Partidas sin intervenir (contrafactual), 200 semillas por escenario. Media y percentiles 10–90 de cada métrica por partida. Generado con `npm run calibrate`.

Una diana «en rango» indica que la media cae dentro del intervalo aceptado. Los intervalos y su justificación están en `tools/calibrationTargets.ts`; las fuentes, en `REFERENCES.md`.

## uci-kpc

| Métrica | Modelo (media) | P10–P90 | Diana | Fuente | |
|---|---|---|---|---|---|
| Adquisiciones por 1.000 pacientes-día | 11.3 | 1.2–24.8 | 5.0–13.0 | PMID 41451987, 25537877 | en rango |
| Colonizados al ingreso | 1.3 % | 0.0 %–2.6 % | 0.5 %–2.9 % | PMID 41451987 | en rango |
| Colonizados que se infectan | 18.5 % | 0.0 %–36.4 % | 12.0 %–22.0 % | PMID 26899297, 30688629 | en rango |
| Días de colonización a infección (mediana) | 3.6 | 0.7–7.6 | 2.0–8.0 | PMID 30688629 | en rango |
| Cumplimiento de higiene de manos | 46 % | 43 %–49 % | 30 %–50 % | PMID 20088678 | en rango |

## medicina-sarm

| Métrica | Modelo (media) | P10–P90 | Diana | Fuente | |
|---|---|---|---|---|---|
| Adquisiciones por 1.000 pacientes-día | 4.3 | 1.5–7.7 | 1.5–6.0 | PMID 24836438 | en rango |
| Colonizados que se infectan durante el ingreso | 4.3 % | 0.0 %–10.3 % | 1.5 %–5.0 % | PMID 30107401 | en rango |
| Cumplimiento de higiene de manos | 34 % | 32 %–36 % | 30 %–50 % | PMID 20088678 | en rango |

## geriatria-cdiff

| Métrica | Modelo (media) | P10–P90 | Diana | Fuente | |
|---|---|---|---|---|---|
| Portadores al ingreso | 7.7 % | 5.0 %–10.6 % | 5.7 %–11.1 % | PMID 25732416 | en rango |
| Portadores que desarrollan infección | 27.7 % | 20.3 %–34.9 % | 10.0 %–35.0 % | PMID 25732416 | en rango |
| Cumplimiento de higiene de manos | 35 % | 32 %–37 % | 30 %–50 % | PMID 20088678 | en rango |

## cirugia-isq

| Métrica | Modelo (media) | P10–P90 | Diana | Fuente | |
|---|---|---|---|---|---|
| ISQ que aparecen tras el alta | 79 % | 64 %–100 % | 40 %–80 % | PMID 27463235 | en rango |
| ISQ por S. aureus por 100 ingresos | 3.9 | 2.4–5.6 | 1.0–9.9 | PMID 27463235 | en rango |
| Cumplimiento de higiene de manos | 35 % | 33 %–37 % | 30 %–50 % | PMID 20088678 | en rango |
