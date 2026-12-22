# Análisis de sensibilidad

Generado con `npm run sensitivity`: 600 partidas por escenario. En cada una, todos los parámetros epidemiológicos se multiplican a la vez por un factor al azar entre 0,67 y 1,50 (log-uniforme e independiente; las probabilidades mayores de 0,5 se mueven por su complementaria) y se juega dos veces con la misma semilla: sin intervenir y con la estrategia «razonable». Una de cada tres semillas se juega además con los valores del juego, como referencia.

La elasticidad sale de una regresión de Poisson con errores estándar robustos sobre todos los parámetros a la vez. Solo aparecen los que pasan |z| > 3,5 (un 5 % repartido entre todos). Quedan fuera los parámetros de diseño de juego (economía, medidores, puntuación, horarios y plantilla) y las herramientas a pie de cama, que la estrategia automática no usa.

Sirve para dos cosas: saber qué valores orientativos (`REF_TODO`) merece la pena documentar primero y comprobar que lo que el juego enseña no depende de que estén bien afinados.

## uci-kpc

### Colonizaciones adquiridas

Por partida, sin intervenir: 9,5 con los valores del juego y 12,7 de media al variarlos todos.

**¿Aguanta la conclusión?** Con los valores del juego, la estrategia razonable evita el 72 % de las colonizaciones adquiridas (IC 95 % 68–75); con todos los parámetros variados a la vez, el 69 % (67–71). En el 95 % de las combinaciones la reducción esperada está entre el 24 % y el 91 %. La partida con medidas acaba igual o mejor que la otra en el 96 % y el 93 % de los casos.

De qué depende el número de casos sin intervenir (elasticidad: % de cambio por cada 1 % que sube el parámetro):

| Parámetro | Valor | Tipo | Elasticidad (IC 95 %) |
|---|---|---|---|
| `services.0.los.medianDays` | 4 | — | 1,35 (1,07 a 1,62) |
| `staffing.mechanicalVentilationFactor` | 1,3 | — | 0,99 (0,73 a 1,25) |
| `pathogens.0.transmission.handsToPatient` | 0,0175 | calibrado | 0,97 (0,71 a 1,22) |
| `services.0.admissionsPerDay` | 1,8 | REF_TODO | 0,75 (0,48 a 1,01) |
| `pathogens.0.cleaningEfficacy.routine` | 0,5 | REF_TODO | −0,68 (−0,97 a −0,39) |
| `staffing.compliance.after.aux` | 0,6 | calibrado | −0,52 (−0,79 a −0,26) |
| `staffing.severityFactor.2` | 1,3 | — | 0,50 (0,22 a 0,78) |
| `pathogens.0.transmission.infectedMultiplier` | 1,5 | REF_TODO | 0,49 (0,22 a 0,75) |
| `pathogens.0.transmission.broadAbxSusceptibility` | 1,5 | REF_TODO | 0,45 (0,20 a 0,71) |

De qué depende lo que se evita (positivo: cuanto mayor es el parámetro, menos se evita):

| Parámetro | Valor | Tipo | Elasticidad de la razón de tasas (IC 95 %) |
|---|---|---|---|
| `staffing.workloadReference` | 2 | — | 0,65 (0,29 a 1,02) |

### Infecciones

Por partida, sin intervenir: 2,4 con los valores del juego y 3,2 de media al variarlos todos.

**¿Aguanta la conclusión?** Con los valores del juego, la estrategia razonable evita el 48 % de las infecciones (IC 95 % 42–54); con todos los parámetros variados a la vez, el 52 % (48–55). En el 95 % de las combinaciones la reducción esperada está entre el −12 % y el 79 %. La partida con medidas acaba igual o mejor que la otra en el 93 % y el 92 % de los casos.

De qué depende el número de casos sin intervenir (elasticidad: % de cambio por cada 1 % que sube el parámetro):

| Parámetro | Valor | Tipo | Elasticidad (IC 95 %) |
|---|---|---|---|
| `services.0.los.medianDays` | 4 | — | 1,24 (0,94 a 1,54) |
| `staffing.mechanicalVentilationFactor` | 1,3 | — | 0,86 (0,56 a 1,15) |
| `pathogens.0.progression.infectionPerDay` | 0,012 | calibrado | 0,79 (0,49 a 1,08) |
| `pathogens.0.transmission.broadAbxSusceptibility` | 1,5 | REF_TODO | 0,56 (0,29 a 0,83) |
| `services.0.broadAbxProb` | 0,5 | REF_TODO | 0,50 (0,22 a 0,77) |

De qué depende lo que se evita (positivo: cuanto mayor es el parámetro, menos se evita):

| Parámetro | Valor | Tipo | Elasticidad de la razón de tasas (IC 95 %) |
|---|---|---|---|
| `services.0.los.medianDays` | 4 | — | −0,70 (−1,01 a −0,39) |
| `staffing.mechanicalVentilationFactor` | 1,3 | — | −0,57 (−0,88 a −0,26) |

## medicina-sarm

### Colonizaciones adquiridas

Por partida, sin intervenir: 11,4 con los valores del juego y 17,7 de media al variarlos todos.

**¿Aguanta la conclusión?** Con los valores del juego, la estrategia razonable evita el 71 % de las colonizaciones adquiridas (IC 95 % 66–74); con todos los parámetros variados a la vez, el 77 % (75–79). En el 95 % de las combinaciones la reducción esperada está entre el 36 % y el 93 %. La partida con medidas acaba igual o mejor que la otra en el 93 % y el 94 % de los casos.

De qué depende el número de casos sin intervenir (elasticidad: % de cambio por cada 1 % que sube el parámetro):

| Parámetro | Valor | Tipo | Elasticidad (IC 95 %) |
|---|---|---|---|
| `pathogens.0.transmission.handsToPatient` | 0,015 | calibrado | 1,55 (1,28 a 1,82) |
| `services.0.los.medianDays` | 7,7 | — | 1,41 (1,13 a 1,69) |
| `services.0.admissionsPerDay` | 2,5 | REF_TODO | 1,06 (0,78 a 1,33) |
| `staffing.workloadReference` | 5 | — | −0,93 (−1,18 a −0,67) |
| `pathogens.0.transmission.patientToHands` | 0,1 | REF_TODO | 0,92 (0,62 a 1,22) |
| `staffing.contactsPerPatientHour.doctor` | 0,2 | REF_TODO | 0,69 (0,39 a 1,00) |
| `staffing.contactsPerPatientHour.aux` | 0,5 | REF_TODO | 0,58 (0,30 a 0,87) |
| `staffing.compliance.before.doctor` | 0,28 | calibrado | −0,58 (−0,86 a −0,30) |
| `staffing.compliance.after.nurse` | 0,55 | calibrado | −0,52 (−0,80 a −0,25) |
| `staffing.compliance.before.nurse` | 0,4 | calibrado | −0,52 (−0,77 a −0,26) |

De qué depende lo que se evita (positivo: cuanto mayor es el parámetro, menos se evita):

Ninguno pasa el umbral.

### Infecciones

Por partida, sin intervenir: 3,3 con los valores del juego y 4,0 de media al variarlos todos.

**¿Aguanta la conclusión?** Con los valores del juego, la estrategia razonable evita el 69 % de las infecciones (IC 95 % 65–72); con todos los parámetros variados a la vez, el 72 % (70–74). En el 95 % de las combinaciones la reducción esperada está entre el 33 % y el 90 %. La partida con medidas acaba igual o mejor que la otra en el 100 % y el 99 % de los casos.

De qué depende el número de casos sin intervenir (elasticidad: % de cambio por cada 1 % que sube el parámetro):

| Parámetro | Valor | Tipo | Elasticidad (IC 95 %) |
|---|---|---|---|
| `services.0.los.medianDays` | 7,7 | — | 0,94 (0,72 a 1,17) |
| `services.0.admissionsPerDay` | 2,5 | REF_TODO | 0,64 (0,43 a 0,84) |
| `lines.phlebitis.perDay` | 0,038 | calibrado | 0,62 (0,39 a 0,84) |

De qué depende lo que se evita (positivo: cuanto mayor es el parámetro, menos se evita):

Ninguno pasa el umbral.

### Bacteriemias por catéter

Por partida, sin intervenir: 3,0 con los valores del juego y 3,5 de media al variarlos todos.

**¿Aguanta la conclusión?** Con los valores del juego, la estrategia razonable evita el 72 % de las bacteriemias por catéter (IC 95 % 69–76); con todos los parámetros variados a la vez, el 75 % (73–77). En el 95 % de las combinaciones la reducción esperada está entre el 31 % y el 93 %. La partida con medidas acaba igual o mejor que la otra en el 100 % y el 100 % de los casos.

De qué depende el número de casos sin intervenir (elasticidad: % de cambio por cada 1 % que sube el parámetro):

| Parámetro | Valor | Tipo | Elasticidad (IC 95 %) |
|---|---|---|---|
| `services.0.los.medianDays` | 7,7 | — | 0,85 (0,63 a 1,08) |
| `lines.phlebitis.perDay` | 0,038 | calibrado | 0,68 (0,45 a 0,91) |
| `services.0.admissionsPerDay` | 2,5 | REF_TODO | 0,65 (0,44 a 0,86) |
| `lines.bacteremia.perDayByGrade.2` | 0,005 | calibrado | 0,47 (0,24 a 0,71) |

De qué depende lo que se evita (positivo: cuanto mayor es el parámetro, menos se evita):

Ninguno pasa el umbral.

## geriatria-cdiff

### Colonizaciones adquiridas

Por partida, sin intervenir: 68,3 con los valores del juego y 64,9 de media al variarlos todos.

**¿Aguanta la conclusión?** Con los valores del juego, la estrategia razonable evita el 75 % de las colonizaciones adquiridas (IC 95 % 73–76); con todos los parámetros variados a la vez, el 67 % (66–68). En el 95 % de las combinaciones la reducción esperada está entre el 50 % y el 84 %. La partida con medidas acaba igual o mejor que la otra en el 100 % y el 100 % de los casos.

De qué depende el número de casos sin intervenir (elasticidad: % de cambio por cada 1 % que sube el parámetro):

| Parámetro | Valor | Tipo | Elasticidad (IC 95 %) |
|---|---|---|---|
| `pathogens.0.transmission.handsToPatient` | 0,008 | REF_TODO | 0,72 (0,63 a 0,82) |
| `services.0.admissionsPerDay` | 1,8 | REF_TODO | 0,61 (0,52 a 0,70) |
| `pathogens.0.handHygieneEfficacy.alcoholRub` | 0,2 | REF_TODO | −0,49 (−0,58 a −0,41) |
| `services.0.los.medianDays` | 9 | — | 0,45 (0,35 a 0,55) |
| `staffing.contactsPerPatientHour.nurse` | 1,1 | calibrado | 0,42 (0,33 a 0,52) |
| `pathogens.0.transmission.environmentToHands` | 0,06 | REF_TODO | 0,28 (0,19 a 0,37) |
| `staffing.severityFactor.2` | 1,3 | — | 0,21 (0,11 a 0,30) |
| `services.0.broadAbxProb` | 0,35 | REF_TODO | 0,20 (0,12 a 0,29) |
| `staffing.nightFactor` | 0,5 | — | 0,20 (0,11 a 0,29) |
| `staffing.compliance.after.aux` | 0,5 | calibrado | −0,18 (−0,27 a −0,09) |
| `pathogens.0.transmission.broadAbxSusceptibility` | 2,5 | REF_TODO | 0,18 (0,09 a 0,27) |
| `pathogens.0.transmission.patientToHands` | 0,03 | REF_TODO | 0,18 (0,09 a 0,26) |
| `services.0.abxProb` | 0,55 | REF_TODO | 0,17 (0,08 a 0,25) |
| `staffing.compliance.after.nurse` | 0,55 | calibrado | −0,17 (−0,25 a −0,08) |

De qué depende lo que se evita (positivo: cuanto mayor es el parámetro, menos se evita):

| Parámetro | Valor | Tipo | Elasticidad de la razón de tasas (IC 95 %) |
|---|---|---|---|
| `pathogens.0.transmission.handsToPatient` | 0,008 | REF_TODO | 0,50 (0,35 a 0,64) |
| `staffing.compliance.after.aux` | 0,5 | calibrado | −0,38 (−0,53 a −0,23) |
| `staffing.fatiguePenalty` | 0,35 | — | 0,30 (0,15 a 0,45) |
| `pathogens.0.transmission.environmentToHands` | 0,06 | REF_TODO | 0,29 (0,15 a 0,43) |

### Infecciones

Por partida, sin intervenir: 22,3 con los valores del juego y 22,3 de media al variarlos todos.

**¿Aguanta la conclusión?** Con los valores del juego, la estrategia razonable evita el 60 % de las infecciones (IC 95 % 58–61); con todos los parámetros variados a la vez, el 55 % (54–57). En el 95 % de las combinaciones la reducción esperada está entre el 38 % y el 70 %. La partida con medidas acaba igual o mejor que la otra en el 100 % y el 99 % de los casos.

De qué depende el número de casos sin intervenir (elasticidad: % de cambio por cada 1 % que sube el parámetro):

| Parámetro | Valor | Tipo | Elasticidad (IC 95 %) |
|---|---|---|---|
| `pathogens.0.progression.infectionPerDay` | 0,03 | calibrado | 0,88 (0,77 a 0,98) |
| `services.0.los.medianDays` | 9 | — | 0,76 (0,64 a 0,88) |
| `pathogens.0.transmission.handsToPatient` | 0,008 | REF_TODO | 0,54 (0,42 a 0,65) |
| `services.0.admissionsPerDay` | 1,8 | REF_TODO | 0,51 (0,40 a 0,62) |
| `pathogens.0.progression.relativeRisk.broadAbx` | 3 | REF_TODO | 0,34 (0,23 a 0,45) |
| `services.0.broadAbxProb` | 0,35 | REF_TODO | 0,33 (0,22 a 0,44) |
| `pathogens.0.handHygieneEfficacy.alcoholRub` | 0,2 | REF_TODO | −0,32 (−0,43 a −0,22) |
| `services.0.abxProb` | 0,55 | REF_TODO | 0,30 (0,19 a 0,41) |
| `staffing.contactsPerPatientHour.nurse` | 1,1 | calibrado | 0,28 (0,18 a 0,39) |
| `pathogens.0.transmission.environmentToHands` | 0,06 | REF_TODO | 0,26 (0,15 a 0,37) |
| `pathogens.0.importPrevalence` | 0,06 | — | 0,21 (0,10 a 0,33) |

De qué depende lo que se evita (positivo: cuanto mayor es el parámetro, menos se evita):

Ninguno pasa el umbral.

## cirugia-isq

### Colonizaciones adquiridas

Por partida, sin intervenir: 12,3 con los valores del juego y 14,4 de media al variarlos todos.

**¿Aguanta la conclusión?** Con los valores del juego, la estrategia razonable evita el 67 % de las colonizaciones adquiridas (IC 95 % 64–70); con todos los parámetros variados a la vez, el 68 % (66–70). En el 95 % de las combinaciones la reducción esperada está entre el 32 % y el 85 %. La partida con medidas acaba igual o mejor que la otra en el 96 % y el 96 % de los casos.

De qué depende el número de casos sin intervenir (elasticidad: % de cambio por cada 1 % que sube el parámetro):

| Parámetro | Valor | Tipo | Elasticidad (IC 95 %) |
|---|---|---|---|
| `services.0.los.medianDays` | 5 | — | 0,99 (0,80 a 1,19) |
| `pathogens.0.transmission.handsToPatient` | 0,02 | REF_TODO | 0,91 (0,73 a 1,09) |
| `pathogens.0.cleaningEfficacy.routine` | 0,5 | REF_TODO | −0,65 (−0,84 a −0,46) |
| `pathogens.0.importPrevalence` | 0,1 | — | 0,56 (0,38 a 0,75) |
| `pathogens.0.transmission.patientToHands` | 0,05 | REF_TODO | 0,53 (0,35 a 0,71) |
| `services.0.admissionsPerDay` | 3,4 | REF_TODO | 0,53 (0,34 a 0,71) |
| `staffing.compliance.after.aux` | 0,5 | calibrado | −0,51 (−0,70 a −0,31) |
| `staffing.compliance.after.nurse` | 0,55 | calibrado | −0,48 (−0,65 a −0,30) |
| `staffing.compliance.before.nurse` | 0,4 | calibrado | −0,47 (−0,66 a −0,28) |
| `pathogens.0.transmission.environmentToHands` | 0,08 | REF_TODO | 0,47 (0,29 a 0,64) |
| `staffing.contactsPerPatientHour.aux` | 0,5 | REF_TODO | 0,45 (0,26 a 0,64) |
| `staffing.compliance.after.doctor` | 0,39 | calibrado | −0,44 (−0,62 a −0,25) |
| `staffing.fatiguePenalty` | 0,35 | — | 0,43 (0,24 a 0,61) |
| `pathogens.0.transmission.infectedMultiplier` | 1,6 | REF_TODO | 0,38 (0,21 a 0,56) |

De qué depende lo que se evita (positivo: cuanto mayor es el parámetro, menos se evita):

| Parámetro | Valor | Tipo | Elasticidad de la razón de tasas (IC 95 %) |
|---|---|---|---|
| `services.0.los.medianDays` | 5 | — | −0,79 (−1,05 a −0,53) |
| `staffing.doctorRoundFactor` | 3 | — | −0,44 (−0,67 a −0,22) |

### Infecciones

Por partida, sin intervenir: 14,3 con los valores del juego y 14,6 de media al variarlos todos.

**¿Aguanta la conclusión?** Con los valores del juego, la estrategia razonable evita el 50 % de las infecciones (IC 95 % 48–52); con todos los parámetros variados a la vez, el 51 % (49–53). En el 95 % de las combinaciones la reducción esperada está entre el 22 % y el 71 %. La partida con medidas acaba igual o mejor que la otra en el 99 % y el 98 % de los casos.

De qué depende el número de casos sin intervenir (elasticidad: % de cambio por cada 1 % que sube el parámetro):

| Parámetro | Valor | Tipo | Elasticidad (IC 95 %) |
|---|---|---|---|
| `pathogens.0.importPrevalence` | 0,1 | — | 0,83 (0,70 a 0,97) |
| `pathogens.0.progression.infectionPerDay` | 0,006 | calibrado | 0,76 (0,63 a 0,90) |
| `pathogens.0.progression.relativeRisk.surgical` | 5 | REF_TODO | 0,56 (0,42 a 0,71) |
| `services.0.admissionsPerDay` | 3,4 | REF_TODO | 0,51 (0,38 a 0,65) |
| `postDischarge.windowDays` | 21 | REF_TODO | 0,38 (0,26 a 0,51) |
| `services.0.surgicalProb` | 0,8 | REF_TODO | 0,31 (0,18 a 0,44) |
| `pathogens.0.transmission.handsToPatient` | 0,02 | REF_TODO | 0,28 (0,15 a 0,41) |
| `pathogens.0.transmission.environmentToHands` | 0,08 | REF_TODO | 0,25 (0,12 a 0,38) |

De qué depende lo que se evita (positivo: cuanto mayor es el parámetro, menos se evita):

| Parámetro | Valor | Tipo | Elasticidad de la razón de tasas (IC 95 %) |
|---|---|---|---|
| `services.0.los.medianDays` | 5 | — | −0,63 (−0,77 a −0,49) |
| `interventions.bundles.ssi.riskReduction` | 0,45 | calibrado | −0,27 (−0,41 a −0,14) |
| `pathogens.0.transmission.handsToPatient` | 0,02 | REF_TODO | −0,24 (−0,37 a −0,10) |
