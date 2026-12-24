# Análisis de sensibilidad

Generado con `npm run sensitivity`: 1200 partidas por escenario. En cada una, todos los parámetros epidemiológicos se multiplican a la vez por un factor al azar entre 0,67 y 1,50 (log-uniforme e independiente; las probabilidades mayores de 0,5 se mueven por su complementaria) y se juega dos veces con la misma semilla: sin intervenir y con la estrategia «razonable». Una de cada tres semillas se juega además con los valores del juego, como referencia.

La elasticidad sale de una regresión de Poisson con errores estándar robustos sobre todos los parámetros a la vez. Solo aparecen los que pasan |z| > 3,5 (un 5 % repartido entre todos). Quedan fuera los parámetros de diseño de juego (economía, medidores, puntuación, horarios y plantilla) y las herramientas a pie de cama, que la estrategia automática no usa.

Sirve para dos cosas: saber qué valores orientativos (`REF_TODO`) merece la pena documentar primero y comprobar que lo que el juego enseña no depende de que estén bien afinados.

## uci-kpc

### Colonizaciones adquiridas

Por partida, sin intervenir: 9,4 con los valores del juego y 12,7 de media al variarlos todos.

**¿Aguanta la conclusión?** Con los valores del juego, la estrategia razonable evita el 69 % de las colonizaciones adquiridas (IC 95 % 66–72); con todos los parámetros variados a la vez, el 69 % (67–71). En el 95 % de las combinaciones la reducción esperada está entre el 39 % y el 87 %. La partida con medidas acaba igual o mejor que la otra en el 94 % y el 93 % de los casos.

De qué depende el número de casos sin intervenir (elasticidad: % de cambio por cada 1 % que sube el parámetro):

| Parámetro | Valor | Tipo | Elasticidad (IC 95 %) |
|---|---|---|---|
| `services.0.los.medianDays` | 4 | — | 1,26 (1,09 a 1,44) |
| `pathogens.0.transmission.handsToPatient` | 0,0175 | calibrado | 1,01 (0,84 a 1,18) |
| `services.0.admissionsPerDay` | 1,8 | REF_TODO | 0,72 (0,54 a 0,90) |
| `pathogens.0.cleaningEfficacy.routine` | 0,5 | REF_TODO | −0,71 (−0,90 a −0,52) |
| `staffing.mechanicalVentilationFactor` | 1,3 | — | 0,70 (0,52 a 0,88) |
| `staffing.severityFactor.2` | 1,3 | — | 0,62 (0,44 a 0,81) |
| `pathogens.0.transmission.patientToHands` | 0,1 | calibrado | 0,57 (0,39 a 0,74) |
| `staffing.compliance.after.aux` | 0,6 | calibrado | −0,45 (−0,63 a −0,28) |
| `pathogens.0.transmission.broadAbxSusceptibility` | 1,5 | REF_TODO | 0,42 (0,25 a 0,59) |
| `pathogens.0.transmission.infectedMultiplier` | 1,5 | REF_TODO | 0,41 (0,22 a 0,59) |
| `services.0.broadAbxProb` | 0,5 | REF_TODO | 0,38 (0,20 a 0,55) |
| `staffing.compliance.before.aux` | 0,45 | calibrado | −0,37 (−0,55 a −0,19) |
| `pathogens.0.transmission.sinkToPatientPerDay` | 0,04 | REF_TODO | 0,36 (0,19 a 0,52) |
| `staffing.compliance.after.doctor` | 0,49 | calibrado | −0,35 (−0,53 a −0,17) |

De qué depende lo que se evita (positivo: cuanto mayor es el parámetro, menos se evita):

| Parámetro | Valor | Tipo | Elasticidad de la razón de tasas (IC 95 %) |
|---|---|---|---|
| `pathogens.0.decolonization.delayDays` | 7 | REF_TODO | −0,49 (−0,75 a −0,22) |
| `staffing.nightFactor` | 0,6 | — | −0,47 (−0,72 a −0,21) |

### Infecciones

Por partida, sin intervenir: 2,5 con los valores del juego y 3,2 de media al variarlos todos.

**¿Aguanta la conclusión?** Con los valores del juego, la estrategia razonable evita el 48 % de las infecciones (IC 95 % 43–52); con todos los parámetros variados a la vez, el 53 % (50–55). En el 95 % de las combinaciones la reducción esperada está entre el 2 % y el 75 %. La partida con medidas acaba igual o mejor que la otra en el 91 % y el 93 % de los casos.

De qué depende el número de casos sin intervenir (elasticidad: % de cambio por cada 1 % que sube el parámetro):

| Parámetro | Valor | Tipo | Elasticidad (IC 95 %) |
|---|---|---|---|
| `services.0.los.medianDays` | 4 | — | 1,33 (1,14 a 1,52) |
| `pathogens.0.progression.infectionPerDay` | 0,012 | calibrado | 0,91 (0,71 a 1,11) |
| `pathogens.0.transmission.handsToPatient` | 0,0175 | calibrado | 0,60 (0,41 a 0,79) |
| `services.0.admissionsPerDay` | 1,8 | REF_TODO | 0,55 (0,36 a 0,75) |
| `pathogens.0.cleaningEfficacy.routine` | 0,5 | REF_TODO | −0,49 (−0,69 a −0,29) |
| `pathogens.0.transmission.patientToHands` | 0,1 | calibrado | 0,48 (0,29 a 0,68) |
| `staffing.mechanicalVentilationFactor` | 1,3 | — | 0,48 (0,28 a 0,67) |
| `pathogens.0.transmission.broadAbxSusceptibility` | 1,5 | REF_TODO | 0,46 (0,27 a 0,65) |
| `services.0.broadAbxProb` | 0,5 | REF_TODO | 0,43 (0,25 a 0,62) |
| `staffing.severityFactor.2` | 1,3 | — | 0,43 (0,24 a 0,62) |
| `pathogens.0.progression.relativeRisk.broadAbx` | 2 | REF_TODO | 0,41 (0,23 a 0,60) |
| `pathogens.0.progression.maxRelativeRisk` | 6 | REF_TODO | 0,41 (0,22 a 0,61) |

De qué depende lo que se evita (positivo: cuanto mayor es el parámetro, menos se evita):

| Parámetro | Valor | Tipo | Elasticidad de la razón de tasas (IC 95 %) |
|---|---|---|---|
| `services.0.los.medianDays` | 4 | — | −0,70 (−0,91 a −0,49) |
| `pathogens.0.transmission.handsToPatient` | 0,0175 | calibrado | −0,39 (−0,61 a −0,18) |

## medicina-sarm

### Colonizaciones adquiridas

Por partida, sin intervenir: 11,8 con los valores del juego y 18,8 de media al variarlos todos.

**¿Aguanta la conclusión?** Con los valores del juego, la estrategia razonable evita el 69 % de las colonizaciones adquiridas (IC 95 % 66–71); con todos los parámetros variados a la vez, el 75 % (74–76). En el 95 % de las combinaciones la reducción esperada está entre el 45 % y el 87 %. La partida con medidas acaba igual o mejor que la otra en el 91 % y el 94 % de los casos.

De qué depende el número de casos sin intervenir (elasticidad: % de cambio por cada 1 % que sube el parámetro):

| Parámetro | Valor | Tipo | Elasticidad (IC 95 %) |
|---|---|---|---|
| `services.0.los.medianDays` | 7,7 | — | 1,46 (1,31 a 1,62) |
| `pathogens.0.transmission.handsToPatient` | 0,015 | calibrado | 1,28 (1,12 a 1,43) |
| `services.0.admissionsPerDay` | 2,5 | REF_TODO | 1,08 (0,92 a 1,24) |
| `pathogens.0.transmission.patientToHands` | 0,1 | REF_TODO | 0,97 (0,80 a 1,15) |
| `staffing.workloadReference` | 5 | — | −0,95 (−1,12 a −0,78) |
| `pathogens.0.cleaningEfficacy.routine` | 0,5 | REF_TODO | −0,56 (−0,72 a −0,40) |
| `staffing.compliance.after.nurse` | 0,55 | calibrado | −0,54 (−0,71 a −0,37) |
| `staffing.contactsPerPatientHour.aux` | 0,5 | REF_TODO | 0,50 (0,33 a 0,67) |
| `staffing.nightFactor` | 0,5 | — | 0,49 (0,33 a 0,65) |
| `staffing.compliance.after.aux` | 0,5 | calibrado | −0,48 (−0,64 a −0,32) |
| `staffing.contactsPerPatientHour.doctor` | 0,2 | REF_TODO | 0,46 (0,29 a 0,62) |
| `staffing.fatiguePenalty` | 0,35 | — | 0,40 (0,24 a 0,57) |
| `staffing.workloadPenalty` | 0,06 | — | 0,39 (0,22 a 0,55) |
| `pathogens.0.importPrevalence` | 0,04 | — | 0,39 (0,21 a 0,56) |

De qué depende lo que se evita (positivo: cuanto mayor es el parámetro, menos se evita):

| Parámetro | Valor | Tipo | Elasticidad de la razón de tasas (IC 95 %) |
|---|---|---|---|
| `services.0.los.medianDays` | 7,7 | — | −0,55 (−0,76 a −0,33) |
| `staffing.workloadReference` | 5 | — | 0,39 (0,18 a 0,61) |

### Infecciones

Por partida, sin intervenir: 3,4 con los valores del juego y 4,1 de media al variarlos todos.

**¿Aguanta la conclusión?** Con los valores del juego, la estrategia razonable evita el 69 % de las infecciones (IC 95 % 66–71); con todos los parámetros variados a la vez, el 72 % (71–74). En el 95 % de las combinaciones la reducción esperada está entre el 43 % y el 87 %. La partida con medidas acaba igual o mejor que la otra en el 100 % y el 99 % de los casos.

De qué depende el número de casos sin intervenir (elasticidad: % de cambio por cada 1 % que sube el parámetro):

| Parámetro | Valor | Tipo | Elasticidad (IC 95 %) |
|---|---|---|---|
| `services.0.los.medianDays` | 7,7 | — | 0,90 (0,75 a 1,05) |
| `services.0.admissionsPerDay` | 2,5 | REF_TODO | 0,71 (0,57 a 0,84) |
| `lines.phlebitis.perDay` | 0,038 | calibrado | 0,70 (0,56 a 0,84) |
| `pathogens.0.transmission.handsToPatient` | 0,015 | calibrado | 0,32 (0,18 a 0,45) |
| `services.0.los.sigma` | 0,7 | — | 0,25 (0,11 a 0,38) |

De qué depende lo que se evita (positivo: cuanto mayor es el parámetro, menos se evita):

| Parámetro | Valor | Tipo | Elasticidad de la razón de tasas (IC 95 %) |
|---|---|---|---|
| `services.0.los.medianDays` | 7,7 | — | −0,44 (−0,66 a −0,23) |

### Bacteriemias por catéter

Por partida, sin intervenir: 3,1 con los valores del juego y 3,5 de media al variarlos todos.

**¿Aguanta la conclusión?** Con los valores del juego, la estrategia razonable evita el 72 % de las bacteriemias por catéter (IC 95 % 69–74); con todos los parámetros variados a la vez, el 75 % (74–77). En el 95 % de las combinaciones la reducción esperada está entre el 47 % y el 90 %. La partida con medidas acaba igual o mejor que la otra en el 100 % y el 99 % de los casos.

De qué depende el número de casos sin intervenir (elasticidad: % de cambio por cada 1 % que sube el parámetro):

| Parámetro | Valor | Tipo | Elasticidad (IC 95 %) |
|---|---|---|---|
| `services.0.los.medianDays` | 7,7 | — | 0,80 (0,65 a 0,95) |
| `lines.phlebitis.perDay` | 0,038 | calibrado | 0,74 (0,60 a 0,88) |
| `services.0.admissionsPerDay` | 2,5 | REF_TODO | 0,71 (0,57 a 0,85) |
| `lines.bacteremia.perDayByGrade.2` | 0,005 | calibrado | 0,33 (0,18 a 0,48) |
| `lines.bacteremia.perDayByGrade.1` | 0,002 | calibrado | 0,30 (0,15 a 0,45) |
| `services.0.los.sigma` | 0,7 | — | 0,26 (0,13 a 0,40) |

De qué depende lo que se evita (positivo: cuanto mayor es el parámetro, menos se evita):

| Parámetro | Valor | Tipo | Elasticidad de la razón de tasas (IC 95 %) |
|---|---|---|---|
| `services.0.los.medianDays` | 7,7 | — | −0,48 (−0,72 a −0,25) |

## geriatria-cdiff

### Colonizaciones adquiridas

Por partida, sin intervenir: 67,6 con los valores del juego y 64,2 de media al variarlos todos.

**¿Aguanta la conclusión?** Con los valores del juego, la estrategia razonable evita el 75 % de las colonizaciones adquiridas (IC 95 % 74–76); con todos los parámetros variados a la vez, el 68 % (67–69). En el 95 % de las combinaciones la reducción esperada está entre el 52 % y el 82 %. La partida con medidas acaba igual o mejor que la otra en el 100 % y el 100 % de los casos.

De qué depende el número de casos sin intervenir (elasticidad: % de cambio por cada 1 % que sube el parámetro):

| Parámetro | Valor | Tipo | Elasticidad (IC 95 %) |
|---|---|---|---|
| `pathogens.0.transmission.handsToPatient` | 0,008 | REF_TODO | 0,77 (0,71 a 0,83) |
| `services.0.admissionsPerDay` | 1,8 | REF_TODO | 0,61 (0,55 a 0,67) |
| `pathogens.0.handHygieneEfficacy.alcoholRub` | 0,2 | REF_TODO | −0,50 (−0,56 a −0,44) |
| `services.0.los.medianDays` | 9 | — | 0,42 (0,36 a 0,49) |
| `staffing.contactsPerPatientHour.nurse` | 1,1 | calibrado | 0,41 (0,35 a 0,47) |
| `pathogens.0.transmission.environmentToHands` | 0,06 | REF_TODO | 0,28 (0,22 a 0,34) |
| `pathogens.0.transmission.patientToHands` | 0,03 | REF_TODO | 0,27 (0,21 a 0,33) |
| `staffing.severityFactor.2` | 1,3 | — | 0,21 (0,15 a 0,27) |
| `pathogens.0.transmission.broadAbxSusceptibility` | 2,5 | REF_TODO | 0,18 (0,12 a 0,24) |
| `staffing.compliance.after.aux` | 0,5 | calibrado | −0,18 (−0,23 a −0,12) |
| `services.0.broadAbxProb` | 0,35 | REF_TODO | 0,17 (0,11 a 0,23) |
| `staffing.nightFactor` | 0,5 | — | 0,15 (0,09 a 0,21) |
| `staffing.workloadReference` | 6 | — | −0,15 (−0,21 a −0,09) |
| `staffing.fatiguePenalty` | 0,35 | — | 0,15 (0,09 a 0,21) |

De qué depende lo que se evita (positivo: cuanto mayor es el parámetro, menos se evita):

| Parámetro | Valor | Tipo | Elasticidad de la razón de tasas (IC 95 %) |
|---|---|---|---|
| `pathogens.0.transmission.handsToPatient` | 0,008 | REF_TODO | 0,48 (0,38 a 0,57) |
| `staffing.fatiguePenalty` | 0,35 | — | 0,38 (0,29 a 0,48) |
| `staffing.compliance.after.aux` | 0,5 | calibrado | −0,27 (−0,37 a −0,17) |
| `pathogens.0.transmission.environmentToHands` | 0,06 | REF_TODO | 0,27 (0,17 a 0,37) |
| `pathogens.0.transmission.patientToHands` | 0,03 | REF_TODO | 0,23 (0,13 a 0,33) |
| `interventions.audit.boost` | 0,08 | calibrado | −0,17 (−0,27 a −0,08) |

### Infecciones

Por partida, sin intervenir: 21,9 con los valores del juego y 21,7 de media al variarlos todos.

**¿Aguanta la conclusión?** Con los valores del juego, la estrategia razonable evita el 61 % de las infecciones (IC 95 % 59–62); con todos los parámetros variados a la vez, el 55 % (55–56). En el 95 % de las combinaciones la reducción esperada está entre el 40 % y el 67 %. La partida con medidas acaba igual o mejor que la otra en el 100 % y el 98 % de los casos.

De qué depende el número de casos sin intervenir (elasticidad: % de cambio por cada 1 % que sube el parámetro):

| Parámetro | Valor | Tipo | Elasticidad (IC 95 %) |
|---|---|---|---|
| `pathogens.0.progression.infectionPerDay` | 0,03 | calibrado | 0,76 (0,69 a 0,84) |
| `services.0.los.medianDays` | 9 | — | 0,74 (0,66 a 0,82) |
| `pathogens.0.transmission.handsToPatient` | 0,008 | REF_TODO | 0,59 (0,52 a 0,67) |
| `services.0.admissionsPerDay` | 1,8 | REF_TODO | 0,53 (0,46 a 0,61) |
| `pathogens.0.handHygieneEfficacy.alcoholRub` | 0,2 | REF_TODO | −0,37 (−0,45 a −0,30) |
| `services.0.abxProb` | 0,55 | REF_TODO | 0,31 (0,23 a 0,38) |
| `services.0.broadAbxProb` | 0,35 | REF_TODO | 0,31 (0,24 a 0,38) |
| `staffing.contactsPerPatientHour.nurse` | 1,1 | calibrado | 0,29 (0,21 a 0,36) |
| `pathogens.0.progression.relativeRisk.broadAbx` | 3 | REF_TODO | 0,28 (0,21 a 0,35) |
| `pathogens.0.importPrevalence` | 0,06 | — | 0,27 (0,20 a 0,35) |
| `pathogens.0.transmission.patientToHands` | 0,03 | REF_TODO | 0,25 (0,18 a 0,33) |
| `pathogens.0.transmission.environmentToHands` | 0,06 | REF_TODO | 0,23 (0,16 a 0,31) |
| `pathogens.0.progression.relativeRisk.severity.2` | 1,4 | REF_TODO | 0,22 (0,14 a 0,30) |
| `pathogens.0.transmission.broadAbxSusceptibility` | 2,5 | REF_TODO | 0,19 (0,12 a 0,27) |

De qué depende lo que se evita (positivo: cuanto mayor es el parámetro, menos se evita):

| Parámetro | Valor | Tipo | Elasticidad de la razón de tasas (IC 95 %) |
|---|---|---|---|
| `staffing.fatiguePenalty` | 0,35 | — | 0,22 (0,13 a 0,31) |
| `pathogens.0.importPrevalence` | 0,06 | — | 0,20 (0,11 a 0,29) |

## cirugia-isq

### Colonizaciones adquiridas

Por partida, sin intervenir: 12,0 con los valores del juego y 14,9 de media al variarlos todos.

**¿Aguanta la conclusión?** Con los valores del juego, la estrategia razonable evita el 65 % de las colonizaciones adquiridas (IC 95 % 63–68); con todos los parámetros variados a la vez, el 68 % (67–70). En el 95 % de las combinaciones la reducción esperada está entre el 36 % y el 83 %. La partida con medidas acaba igual o mejor que la otra en el 97 % y el 95 % de los casos.

De qué depende el número de casos sin intervenir (elasticidad: % de cambio por cada 1 % que sube el parámetro):

| Parámetro | Valor | Tipo | Elasticidad (IC 95 %) |
|---|---|---|---|
| `pathogens.0.transmission.handsToPatient` | 0,02 | REF_TODO | 1,09 (0,97 a 1,21) |
| `services.0.los.medianDays` | 5 | — | 0,88 (0,76 a 1,00) |
| `services.0.admissionsPerDay` | 3,4 | REF_TODO | 0,77 (0,64 a 0,90) |
| `pathogens.0.cleaningEfficacy.routine` | 0,5 | REF_TODO | −0,68 (−0,81 a −0,56) |
| `pathogens.0.importPrevalence` | 0,1 | — | 0,68 (0,55 a 0,80) |
| `staffing.compliance.after.nurse` | 0,55 | calibrado | −0,53 (−0,64 a −0,41) |
| `pathogens.0.transmission.patientToHands` | 0,05 | REF_TODO | 0,52 (0,41 a 0,64) |
| `staffing.fatiguePenalty` | 0,35 | — | 0,45 (0,33 a 0,58) |
| `staffing.contactsPerPatientHour.aux` | 0,5 | REF_TODO | 0,44 (0,32 a 0,56) |
| `staffing.compliance.after.aux` | 0,5 | calibrado | −0,41 (−0,54 a −0,28) |
| `pathogens.0.transmission.environmentToHands` | 0,08 | REF_TODO | 0,41 (0,29 a 0,53) |
| `staffing.workloadReference` | 5 | — | −0,40 (−0,53 a −0,28) |
| `staffing.compliance.before.nurse` | 0,4 | calibrado | −0,40 (−0,51 a −0,28) |
| `pathogens.0.transmission.infectedMultiplier` | 1,6 | REF_TODO | 0,34 (0,22 a 0,46) |

De qué depende lo que se evita (positivo: cuanto mayor es el parámetro, menos se evita):

| Parámetro | Valor | Tipo | Elasticidad de la razón de tasas (IC 95 %) |
|---|---|---|---|
| `services.0.los.medianDays` | 5 | — | −0,65 (−0,81 a −0,49) |
| `pathogens.0.transmission.handsToPatient` | 0,02 | REF_TODO | −0,50 (−0,66 a −0,34) |

### Infecciones

Por partida, sin intervenir: 14,2 con los valores del juego y 14,7 de media al variarlos todos.

**¿Aguanta la conclusión?** Con los valores del juego, la estrategia razonable evita el 48 % de las infecciones (IC 95 % 46–50); con todos los parámetros variados a la vez, el 51 % (50–53). En el 95 % de las combinaciones la reducción esperada está entre el 27 % y el 69 %. La partida con medidas acaba igual o mejor que la otra en el 99 % y el 98 % de los casos.

De qué depende el número de casos sin intervenir (elasticidad: % de cambio por cada 1 % que sube el parámetro):

| Parámetro | Valor | Tipo | Elasticidad (IC 95 %) |
|---|---|---|---|
| `pathogens.0.importPrevalence` | 0,1 | — | 0,93 (0,84 a 1,02) |
| `pathogens.0.progression.infectionPerDay` | 0,006 | calibrado | 0,76 (0,67 a 0,85) |
| `pathogens.0.progression.relativeRisk.surgical` | 5 | REF_TODO | 0,63 (0,54 a 0,71) |
| `services.0.admissionsPerDay` | 3,4 | REF_TODO | 0,62 (0,54 a 0,71) |
| `pathogens.0.transmission.handsToPatient` | 0,02 | REF_TODO | 0,38 (0,30 a 0,47) |
| `postDischarge.windowDays` | 21 | REF_TODO | 0,36 (0,27 a 0,44) |
| `services.0.surgicalProb` | 0,8 | REF_TODO | 0,28 (0,20 a 0,37) |
| `pathogens.0.cleaningEfficacy.routine` | 0,5 | REF_TODO | −0,26 (−0,34 a −0,17) |
| `staffing.fatiguePenalty` | 0,35 | — | 0,19 (0,10 a 0,28) |
| `staffing.compliance.after.nurse` | 0,55 | calibrado | −0,18 (−0,26 a −0,10) |
| `pathogens.0.transmission.patientToHands` | 0,05 | REF_TODO | 0,17 (0,09 a 0,26) |
| `pathogens.0.progression.maxRelativeRisk` | 8 | REF_TODO | 0,17 (0,08 a 0,25) |
| `surgery.shedByCarrier` | 0,35 | REF_TODO | 0,16 (0,08 a 0,25) |

De qué depende lo que se evita (positivo: cuanto mayor es el parámetro, menos se evita):

| Parámetro | Valor | Tipo | Elasticidad de la razón de tasas (IC 95 %) |
|---|---|---|---|
| `services.0.los.medianDays` | 5 | — | −0,53 (−0,62 a −0,44) |
| `interventions.bundles.ssi.riskReduction` | 0,45 | calibrado | −0,27 (−0,36 a −0,17) |
| `pathogens.0.transmission.handsToPatient` | 0,02 | REF_TODO | −0,26 (−0,35 a −0,18) |
| `services.0.admissionsPerDay` | 3,4 | REF_TODO | −0,22 (−0,31 a −0,13) |
| `staffing.doctorRoundFactor` | 3 | — | −0,18 (−0,27 a −0,09) |
| `pathogens.0.decolonization.successProb` | 0,45 | calibrado | −0,16 (−0,25 a −0,07) |
| `staffing.compliance.after.nurse` | 0,55 | calibrado | 0,16 (0,07 a 0,24) |

## onco-aspergillus

### Colonizaciones adquiridas

Por partida, sin intervenir: 27,3 con los valores del juego y 28,6 de media al variarlos todos.

**¿Aguanta la conclusión?** Con los valores del juego, la estrategia razonable evita el 71 % de las colonizaciones adquiridas (IC 95 % 70–74); con todos los parámetros variados a la vez, el 69 % (68–70). En el 95 % de las combinaciones la reducción esperada está entre el 50 % y el 83 %. La partida con medidas acaba igual o mejor que la otra en el 97 % y el 97 % de los casos.

De qué depende el número de casos sin intervenir (elasticidad: % de cambio por cada 1 % que sube el parámetro):

| Parámetro | Valor | Tipo | Elasticidad (IC 95 %) |
|---|---|---|---|
| `pathogens.0.transmission.handsToPatient` | 0,0175 | sin anotar | 0,92 (0,80 a 1,04) |
| `services.0.admissionsPerDay` | 1,6 | REF_TODO | 0,51 (0,39 a 0,63) |
| `staffing.severityFactor.2` | 1,4 | — | 0,50 (0,39 a 0,62) |
| `pathogens.0.transmission.patientToHands` | 0,1 | sin anotar | 0,43 (0,31 a 0,55) |
| `pathogens.0.importPrevalence` | 0,05 | — | 0,42 (0,30 a 0,55) |
| `staffing.contactsPerPatientHour.aux` | 0,5 | REF_TODO | 0,39 (0,27 a 0,51) |
| `staffing.compliance.after.aux` | 0,5 | calibrado | −0,38 (−0,49 a −0,26) |
| `pathogens.0.transmission.broadAbxSusceptibility` | 1,5 | sin anotar | 0,36 (0,24 a 0,48) |
| `staffing.compliance.after.nurse` | 0,55 | calibrado | −0,30 (−0,42 a −0,18) |
| `services.0.los.medianDays` | 9 | — | 0,28 (0,16 a 0,40) |
| `pathogens.0.cleaningEfficacy.routine` | 0,5 | REF_TODO | −0,28 (−0,40 a −0,16) |
| `pathogens.0.transmission.environmentToHands` | 0,15 | sin anotar | 0,27 (0,16 a 0,39) |
| `staffing.compliance.before.nurse` | 0,4 | calibrado | −0,25 (−0,36 a −0,14) |
| `staffing.contactsPerPatientHour.doctor` | 0,2 | REF_TODO | 0,24 (0,12 a 0,36) |

De qué depende lo que se evita (positivo: cuanto mayor es el parámetro, menos se evita):

| Parámetro | Valor | Tipo | Elasticidad de la razón de tasas (IC 95 %) |
|---|---|---|---|
| `staffing.fatiguePenalty` | 0,35 | — | 0,32 (0,15 a 0,49) |

### Infecciones

Por partida, sin intervenir: 9,0 con los valores del juego y 9,2 de media al variarlos todos.

**¿Aguanta la conclusión?** Con los valores del juego, la estrategia razonable evita el 47 % de las infecciones (IC 95 % 44–49); con todos los parámetros variados a la vez, el 48 % (47–50). En el 95 % de las combinaciones la reducción esperada está entre el 21 % y el 66 %. La partida con medidas acaba igual o mejor que la otra en el 93 % y el 92 % de los casos.

De qué depende el número de casos sin intervenir (elasticidad: % de cambio por cada 1 % que sube el parámetro):

| Parámetro | Valor | Tipo | Elasticidad (IC 95 %) |
|---|---|---|---|
| `pathogens.0.transmission.handsToPatient` | 0,0175 | sin anotar | 0,62 (0,50 a 0,73) |
| `pathogens.0.progression.infectionPerDay` | 0,012 | REF_TODO | 0,58 (0,45 a 0,70) |
| `services.0.los.medianDays` | 9 | — | 0,46 (0,33 a 0,58) |
| `pathogens.0.importPrevalence` | 0,05 | — | 0,45 (0,32 a 0,57) |
| `services.0.admissionsPerDay` | 1,6 | REF_TODO | 0,43 (0,31 a 0,55) |
| `staffing.severityFactor.2` | 1,4 | — | 0,37 (0,25 a 0,49) |
| `pathogens.0.progression.relativeRisk.cvc` | 2 | fuente | 0,32 (0,19 a 0,44) |
| `services.0.broadAbxProb` | 0,45 | REF_TODO | 0,29 (0,17 a 0,41) |
| `staffing.contactsPerPatientHour.aux` | 0,5 | REF_TODO | 0,25 (0,12 a 0,37) |
| `pathogens.0.transmission.environmentToHands` | 0,15 | sin anotar | 0,24 (0,13 a 0,36) |
| `pathogens.0.transmission.patientToHands` | 0,1 | sin anotar | 0,24 (0,11 a 0,36) |
| `pathogens.0.transmission.broadAbxSusceptibility` | 1,5 | sin anotar | 0,23 (0,11 a 0,36) |
| `pathogens.0.progression.relativeRisk.severity.2` | 1,5 | REF_TODO | 0,23 (0,11 a 0,35) |
| `pathogens.0.progression.relativeRisk.broadAbx` | 2 | REF_TODO | 0,21 (0,09 a 0,33) |

De qué depende lo que se evita (positivo: cuanto mayor es el parámetro, menos se evita):

| Parámetro | Valor | Tipo | Elasticidad de la razón de tasas (IC 95 %) |
|---|---|---|---|
| `pathogens.0.progression.relativeRisk.cvc` | 2 | fuente | −0,23 (−0,36 a −0,11) |
