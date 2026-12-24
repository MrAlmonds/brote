# Parámetros de los escenarios

> Generado con `npx tsx tools/parameters.ts` a partir del código. No editar a mano: cambia el valor
> o el comentario en el fichero fuente y vuelve a generarlo.

Todo es sintético. **REF_TODO** = valor orientativo pendiente de una referencia verificada;
**diseño** = parámetro de diseño de juego (economía, medidores, puntuación), sin pretensión de
realidad; **fuente** = el comentario indica de dónde sale el valor; **sin anotar** = valor estructural
o de diseño sin comentario propio (revisar si alguno debería llevar REF_TODO); **calibrado** = valor
tomado de una fuente comprobada en PubMed o ajustado para reproducir una cifra publicada (la nota
explica la conversión; ver REFERENCES.md y reports/calibration.md). Pendiente de revisión del autor.
Resumen: 678 parámetros, 75 calibrados con fuente, 303 pendientes de referencia (REF_TODO).


## Todos los escenarios: deterioro clínico y causas de muerte

Fichero: `src/scenarios/shared/deterioration.ts`

| Parámetro | Valor | Tipo | Nota |
|---|---|---|---|
| `defaultDeterioration.baselineCauseWeights.cardiac` | `0.3` | REF_TODO |  |
| `defaultDeterioration.baselineCauseWeights.respiratory` | `0.25` | REF_TODO |  |
| `defaultDeterioration.baselineCauseWeights.postoperative` | `0.2` | REF_TODO | solo pacientes quirúrgicos |
| `defaultDeterioration.baselineCauseWeights.multiOrgan` | `0.25` | REF_TODO |  |
| `defaultDeterioration.warningHours` | `48` | REF_TODO | antelación de los signos de deterioro |
| `defaultDeterioration.scareProb` | `0.4` | diseño | diseño de juego (infectados que empeoran y se recuperan) |
| `defaultDeterioration.scareHours` | `30` | diseño | diseño de juego |
| `defaultDeterioration.rescueInfection` | `0.5` | REF_TODO | efecto de actuar a tiempo ante una sepsis |
| `defaultDeterioration.rescueBaseline` | `0.08` | REF_TODO |  |
| `defaultDeterioration.bodyRemovalHours` | `4` | diseño | diseño de juego |
| `defaultDeterioration.rescuedExtraDays` | `4` | diseño | diseño de juego |

## Todos los escenarios: herramientas a pie de cama

Fichero: `src/scenarios/shared/bedside.ts`

| Parámetro | Valor | Tipo | Nota |
|---|---|---|---|
| `bedside.cleaning.points.tap` | `0.8` | fuente | Carling 2008, PMID 18171180 (lavabos, > 75 %) |
| `bedside.cleaning.points.table` | `0.8` | fuente | Carling 2008, PMID 18171180 (mesas auxiliares, > 75 %) |
| `bedside.cleaning.points.rail` | `0.5` | fuente | Carling 2008, PMID 18171180 (barandillas, irregular) |
| `bedside.cleaning.points.call` | `0.5` | fuente | Carling 2008, PMID 18171180 (timbre, irregular) |
| `bedside.cleaning.points.phone` | `0.5` | fuente | Carling 2008, PMID 18171180 (teléfono, irregular) |
| `bedside.cleaning.points.locker` | `0.5` | REF_TODO | mesilla |
| `bedside.cleaning.points.chair` | `0.45` | REF_TODO | sillón |
| `bedside.cleaning.points.pole` | `0.4` | REF_TODO | palo de gotero |
| `bedside.cleaning.points.switch` | `0.25` | fuente | Carling 2008, PMID 18171180 (interruptores, < 30 %) |
| `bedside.cleaning.points.door` | `0.25` | fuente | Carling 2008, PMID 18171180 (tiradores, < 30 %) |
| `bedside.cleaning.checkWindowHours` | `24` | diseño | diseño de juego |
| `bedside.cleaning.gainPerCheck` | `0.3` | REF_TODO | Carling 2010 llegó al 82 % tras varios ciclos |
| `bedside.cleaning.halfLifeDays` | `28` | REF_TODO | sin comprobaciones, la mejora se pierde |
| `bedside.coaching.boost` | `0.15` | fuente | Fuller 2012, PMID 23110040 (13–18 puntos en UCI y 10–13 en geriatría, por protocolo) |
| `bedside.coaching.gainPerSession` | `0.5` | REF_TODO |  |
| `bedside.coaching.halfLifeDays` | `28` | REF_TODO | el ensayo repetía el ciclo cada 4 semanas |
| `bedside.coaching.contacts` | `3` | diseño | diseño de juego |
| `bedside.coaching.maxHours` | `3` | diseño | diseño de juego |
| `bedside.coaching.maxContacts` | `5` | diseño | diseño de juego (los 20 minutos del ensayo no dan para más) |
| `bedside.coaching.praiseMorale` | `1` | diseño | diseño de juego (en el ensayo, el pleno se felicitaba con un certificado) |
| `bedside.swab.turnaround` | `{ min: 48, max: 72 }` | REF_TODO | cultivo del entorno |
| `bedside.swab.sensitivity` | `0.8` | REF_TODO |  |
| `bedside.swab.fullAt` | `0.3` | REF_TODO | nivel desde el que ya no se escapa por poca carga |
| `bedside.costs.checkCleaning` | `{ euros: 10, hours: 0.5 }` | diseño | diseño de juego (gel, linterna y repasar lo que falte) |
| `bedside.costs.coachStaff` | `{ euros: 0, hours: 0.5 }` | diseño | diseño de juego (20 minutos mirando y otro rato hablando) |
| `bedside.costs.inspectLine` | `{ euros: 0, hours: 0.25 }` | diseño | diseño de juego |
| `bedside.costs.swab` | `{ euros: 40, hours: 0.25 }` | diseño | diseño de juego |

## UCI–KPC: escenario y pacientes

Fichero: `src/scenarios/uci-kpc/index.ts`

| Parámetro | Valor | Tipo | Nota |
|---|---|---|---|
| `uciKpc.durationDays` | `84` | fuente | 12 semanas (SPEC §8). |
| `uciKpc.initialOccupancy` | `0.8` | calibrado | ocupación del 79,5 % en los servicios de medicina intensiva españoles (PMID 24011639). |
| `uciKpc.services.admissionsPerDay` | `1.8` | REF_TODO |  |
| `uciKpc.services.los` | `{ medianDays: 4, sigma: 0.8 }` | REF_TODO |  |
| `uciKpc.services.baselineMortality` | `0.114` | calibrado | mortalidad bruta del 11,4 % en 142.859 ingresos en 188 UCI españolas (PMID 26456793). |
| `uciKpc.services.severityWeights` | `[0.3, 0.45, 0.25]` | REF_TODO |  |
| `uciKpc.services.deviceProb.cvc` | `0.78` | calibrado | ajuste a diana: puestos y retiradas elegidos para reproducir los días de dispositivo por día de estancia de 44 UCI catalanas: central 0,60, sonda 0,66 y ventilación 0,39 (PMID 40082118). |
| `uciKpc.services.deviceProb.urinary` | `0.88` | fuente | ajustado (PMID 40082118) |
| `uciKpc.services.deviceProb.mv` | `0.56` | fuente | ajustado (PMID 40082118) |
| `uciKpc.services.deviceRemovalPerDay.cvc` | `0.065` | fuente | ajustado (PMID 40082118) |
| `uciKpc.services.deviceRemovalPerDay.urinary` | `0.07` | fuente | ajustado (PMID 40082118) |
| `uciKpc.services.deviceRemovalPerDay.mv` | `0.09` | fuente | ajustado (PMID 40082118) |
| `uciKpc.services.abxProb` | `0.7` | calibrado | recibe antibiótico el 70 % de los pacientes de UCI en un día cualquiera (PMID 32207816). |
| `uciKpc.services.broadAbxProb` | `0.5` | REF_TODO | fracción de amplio espectro entre los tratados |
| `uciKpc.services.surgicalProb` | `0.25` | REF_TODO |  |
| `uciKpc.services.transferInProb` | `0.1` | REF_TODO |  |
| `uciKpc.pathogens` | `[kpc]` | diseño | diseño de juego (estructura del escenario) |
| `uciKpc.transferPatient.severity` | `3` | diseño |  |
| `uciKpc.transferPatient.devices` | `{ cvc: true, urinary: true, mv: true }` | diseño |  |
| `uciKpc.transferPatient.minStayDays` | `14` | diseño |  |
| `uciKpc.transferPatient.refusedReturnProb` | `0.6` | diseño | diseño de juego (rechazar no es gratis: la cepa circula en la comarca) |
| `uciKpc.transferPatient.refusedReturnDays` | `{ min: 6, max: 16 }` | diseño | diseño de juego |

## UCI–KPC: patógeno (EPC tipo KPC) y laboratorio

Fichero: `src/scenarios/uci-kpc/pathogen-kpc.ts`

| Parámetro | Valor | Tipo | Nota |
|---|---|---|---|
| `kpc.importPrevalence` | `0.01` | calibrado | validado: da un 1,4 % de colonizados al ingreso, por debajo del 2,9 % de BGN multirresistentes de MURAN-UCI, que incluye microorganismos no productores de carbapenemasa (PMID 41451987). |
| `kpc.transferMultiplier` | `5` | REF_TODO | riesgo relativo en traslados interhospitalarios |
| `kpc.transmission.patientToHands` | `0.1` | calibrado | guantes o bata contaminados en el 10 % de las interacciones con portadores de EPC (PMID 33358930). |
| `kpc.transmission.infectedMultiplier` | `1.5` | REF_TODO |  |
| `kpc.transmission.handsToPatient` | `0.0175` | calibrado | ajuste a diana: elegido para que la adquisición sin intervenir caiga en 5–13 por 1.000 pacientes-día (PMID 41451987, 25537877). No hay medida directa por contacto. |
| `kpc.transmission.environmentToHands` | `0.15` | REF_TODO | × nivel de contaminación |
| `kpc.transmission.environmentToPatientPerDay` | `0.5` | REF_TODO | × nivel de contaminación |
| `kpc.transmission.sheddingPerDay` | `0.6` | REF_TODO |  |
| `kpc.transmission.surfaceHalfLifeDays` | `4` | REF_TODO | persistencia en superficies secas |
| `kpc.transmission.sinkSeedingPerDay` | `0.08` | REF_TODO | colonización del desagüe por paciente colonizado |
| `kpc.transmission.sinkToPatientPerDay` | `0.04` | REF_TODO | × nivel del desagüe |
| `kpc.transmission.sinkHalfLifeDays` | `120` | REF_TODO | biopelícula persistente en desagües |
| `kpc.transmission.broadAbxSusceptibility` | `1.5` | REF_TODO | presión selectiva del amplio espectro |
| `kpc.handHygieneEfficacy.alcoholRub` | `0.95` | REF_TODO |  |
| `kpc.handHygieneEfficacy.soapAndWater` | `0.9` | REF_TODO |  |
| `kpc.ppeEfficacy` | `0.7` | REF_TODO | guantes + bata |
| `kpc.cleaningEfficacy.routine` | `0.5` | REF_TODO |  |
| `kpc.cleaningEfficacy.reinforced` | `0.8` | REF_TODO |  |
| `kpc.cleaningEfficacy.terminal` | `0.9` | REF_TODO |  |
| `kpc.cleaningEfficacy.uv` | `0.98` | REF_TODO |  |
| `kpc.progression.infectionPerDay` | `0.012` | calibrado | validado: con los factores de riesgo de la UCI, el 19 % de los colonizados se infecta durante el ingreso (diana 16,5 %, PMID 26899297; 21 % de bacteriemias en UCI, PMID 30688629) y la mediana de colonización a infección es de 3 días (4 días en PMID 30688629). |
| `kpc.progression.relativeRisk.cvc` | `2` | REF_TODO |  |
| `kpc.progression.relativeRisk.mv` | `2.5` | REF_TODO |  |
| `kpc.progression.relativeRisk.urinary` | `1.5` | REF_TODO |  |
| `kpc.progression.relativeRisk.broadAbx` | `2` | REF_TODO |  |
| `kpc.progression.relativeRisk.surgical` | `1.5` | REF_TODO |  |
| `kpc.progression.relativeRisk.severity` | `[0.7, 1, 1.5]` | REF_TODO |  |
| `kpc.progression.maxRelativeRisk` | `6` | REF_TODO | tope conjunto de los factores de riesgo |
| `kpc.progression.attributableMortality` | `0.26` | calibrado | entre el 26 % y el 44 % de las muertes se atribuyen a la resistencia (PMID 24959688); se toma el extremo inferior para no exagerar. |
| `kpc.progression.extraLos` | `{ medianDays: 7, sigma: 0.6 }` | REF_TODO | prolongación de estancia |
| `kpc.progression.clearancePerDay` | `0.0077` | calibrado | el 50 % se descoloniza en 3 meses (PMID 29111353) → 1 − 0,5^(1/90) ≈ 0,0077 al día. Coherente con Lübbert 2014 (41 % negativo a los 3 meses, PMID 24679563). |
| `kpc.decolonization.successProb` | `0.1` | REF_TODO | eficacia baja: no es una práctica habitual en EPC |
| `kpc.decolonization.delayDays` | `7` | REF_TODO |  |
| `kpc.lab.clinical.requestProbOnInfection` | `0.85` | REF_TODO |  |
| `kpc.lab.clinical.collectionDelay` | `{ min: 0, max: 12 }` | REF_TODO | horas. |
| `kpc.lab.clinical.turnaround` | `{ min: 48, max: 72 }` | fuente | horas (SPEC §3.4) |
| `kpc.lab.clinical.sensitivity` | `0.9` | REF_TODO |  |
| `kpc.lab.clinical.backgroundPerPatientDay` | `0.08` | REF_TODO | cultivos por otros motivos |
| `kpc.lab.clinical.backgroundSensitivityColonized` | `0.25` | REF_TODO |  |
| `kpc.lab.screening.turnaround` | `{ min: 24, max: 48 }` | REF_TODO | horas. (cultivo en medio cromogénico) |
| `kpc.lab.screening.sensitivity.colonized` | `0.8` | REF_TODO |  |
| `kpc.lab.screening.sensitivity.infected` | `0.9` | REF_TODO |  |
| `kpc.lab.screening.specificity` | `0.98` | REF_TODO |  |
| `kpc.lab.screening.pcr.turnaround` | `{ min: 4, max: 24 }` | fuente | horas. PMID 22622443, 27345126 (incluye el transporte y la tanda) |
| `kpc.lab.screening.pcr.sensitivity.colonized` | `0.94` | fuente | PMID 32142746, 22622443 |
| `kpc.lab.screening.pcr.sensitivity.infected` | `0.97` | fuente | PMID 22622443 |
| `kpc.lab.screening.pcr.specificity` | `0.985` | fuente | PMID 32142746 |
| `kpc.lab.typing.turnaround` | `{ min: 5 * 24, max: 10 * 24 }` | REF_TODO | horas. |

## UCI–KPC: plantilla y conducta asistencial

Fichero: `src/scenarios/uci-kpc/staffing.ts`

| Parámetro | Valor | Tipo | Nota |
|---|---|---|---|
| `uciStaffing.contactsPerPatientHour.nurse` | `1.2` | calibrado | dentro del intervalo: 5,5 entradas por paciente y hora, el 45 % de enfermería, y se toca al paciente en el 45 % (PMID 23240264): 1,1 contactos, o 1,9 si se cuenta su entorno; aquí, con auxiliares. |
| `uciStaffing.contactsPerPatientHour.aux` | `0.6` | REF_TODO |  |
| `uciStaffing.contactsPerPatientHour.doctor` | `0.25` | REF_TODO |  |
| `uciStaffing.nightHours` | `[0, 6]` | diseño | diseño de juego (franja nocturna) |
| `uciStaffing.nightFactor` | `0.6` | REF_TODO |  |
| `uciStaffing.doctorRoundHours` | `[9, 13]` | diseño | diseño de juego (pase de visita de mañana) |
| `uciStaffing.doctorRoundFactor` | `3` | REF_TODO | concentración de contactos médicos en el pase de visita |
| `uciStaffing.severityFactor` | `[0.8, 1, 1.3]` | REF_TODO |  |
| `uciStaffing.mechanicalVentilationFactor` | `1.3` | REF_TODO |  |
| `uciStaffing.compliance.before` | `{ nurse: 0.5, aux: 0.45, doctor: 0.38 }` | calibrado | dentro del intervalo: entre el 32 % con observación encubierta (PMID 34368699) y el 59,6 % de media en 61 estudios de UCI con alguien mirando (PMID 31219838); más bajo antes que después (PMID 20088678). Auxiliares, OR de incumplir 1,3 frente a enfermería (PMID 10068358); médicos, 0,75 veces (PMID 31219838). |
| `uciStaffing.compliance.after` | `{ nurse: 0.65, aux: 0.6, doctor: 0.49 }` | calibrado | dentro del intervalo: entre el 32 % con observación encubierta (PMID 34368699) y el 59,6 % de media en 61 estudios de UCI con alguien mirando (PMID 31219838); más bajo antes que después (PMID 20088678). Auxiliares, OR de incumplir 1,3 frente a enfermería (PMID 10068358); médicos, 0,75 veces (PMID 31219838). |
| `uciStaffing.ppeCompliance` | `0.74` | calibrado | bata en el 74,3 % y guantes en el 80,1 % de las entradas (PMID 24521583); se toma el más bajo. |
| `uciStaffing.workloadReference` | `2` | diseño | diseño de juego (pacientes por enfermera sin penalización) |
| `uciStaffing.workloadPenalty` | `0.1` | calibrado | dentro del intervalo: al doblar las oportunidades por hora, la OR de incumplir es 1,3–2,1 (PMID 10068358), entre un 13 % y un 35 % menos de cumplimiento, repartido por paciente de más. |
| `uciStaffing.fatiguePenalty` | `0.35` | REF_TODO |  |
| `uciStaffing.routineCleaningHour` | `10` | diseño | diseño de juego |
| `uciStaffing.terminalCleaning.baseline` | `0.495` | fuente | Carling 2010, PMID 20081531 (27 UCI: 49,5 % de los puntos marcados) |
| `uciStaffing.terminalCleaning.withFeedback` | `0.82` | fuente | Carling 2010, PMID 20081531 (82 % tras varios ciclos de enseñar los resultados) |

## UCI–KPC: vigilancia y referencia

Fichero: `src/scenarios/uci-kpc/surveillance.ts`

| Parámetro | Valor | Tipo | Nota |
|---|---|---|---|
| `uciSurveillance.acquiredAfterHours` | `48` | fuente | criterio de caso adquirido en la unidad (> 48 h tras el ingreso) |
| `uciSurveillance.negativeValidDays` | `7` | diseño | diseño de juego (un frotis negativo se da por bueno una semana) |
| `uciSurveillance.referenceRates.acquisition` | `2` | REF_TODO | casos adquiridos de EPC detectados por 1.000 pacientes-día |
| `uciSurveillance.referenceRates.infection` | `0.5` | REF_TODO | infecciones por EPC adquiridas por 1.000 pacientes-día |
| `uciSurveillance.referenceHospitals.count` | `40` | diseño | diseño de juego (hospitales simulados en el funnel plot) |
| `uciSurveillance.referenceHospitals.patientDays` | `{ min: 600, max: 6000 }` | REF_TODO | UCIs de 6 a 20 camas en el periodo. |
| `uciSurveillance.referenceHospitals.overdispersionShape` | `8` | REF_TODO | heterogeneidad entre hospitales |
| `uciSurveillance.defaultAlertRule` | `{ method: 'threshold', metric: 'acquisition', alpha: 0.05, minCases: 2 }` | diseño |  |

## UCI–KPC: intervenciones, economía, medidores y puntuación

Fichero: `src/scenarios/uci-kpc/rules.ts`

| Parámetro | Valor | Tipo | Nota |
|---|---|---|---|
| `uciEconomy.monthlyBudget` | `15_000` | diseño | diseño de juego |
| `uciEconomy.weeklyPciHours` | `30` | diseño | diseño de juego |
| `uciEconomy.costs.hygieneCampaign` | `{ euros: 1500, hours: 8 }` | diseño |  |
| `uciEconomy.costs.auditPerWeek` | `{ euros: 0, hours: 6 }` | diseño |  |
| `uciEconomy.costs.contactPrecautionsPerPatientDay` | `{ euros: 20, hours: 0 }` | diseño |  |
| `uciEconomy.costs.isolationPerPatientDay` | `{ euros: 20, hours: 0 }` | diseño |  |
| `uciEconomy.costs.movePatient` | `{ euros: 0, hours: 0.5 }` | diseño |  |
| `uciEconomy.costs.cohortPerDay` | `{ euros: 300, hours: 0 }` | diseño |  |
| `uciEconomy.costs.screeningSample` | `{ euros: 30, hours: 0 }` | diseño |  |
| `uciEconomy.costs.screeningPcrSample` | `{ euros: 90, hours: 0 }` | diseño | diseño de juego (la PCR cuesta más que el cultivo) |
| `uciEconomy.costs.pointPrevalence` | `{ euros: 0, hours: 3 }` | diseño |  |
| `uciEconomy.costs.reinforcedCleaningPerDay` | `{ euros: 150, hours: 0 }` | diseño |  |
| `uciEconomy.costs.terminalCleaning` | `{ euros: 150, hours: 0.5 }` | diseño |  |
| `uciEconomy.costs.uvDisinfection` | `{ euros: 600, hours: 1 }` | diseño |  |
| `uciEconomy.costs.drainDisinfection` | `{ euros: 250, hours: 0.5 }` | diseño |  |
| `uciEconomy.costs.stewardshipPerWeek` | `{ euros: 0, hours: 4 }` | diseño |  |
| `uciEconomy.costs.soapWaterPerWeek` | `{ euros: 50, hours: 1 }` | diseño |  |
| `uciEconomy.costs.followUpPerWeek` | `{ euros: 150, hours: 2 }` | diseño | diseño de juego (solo se usa con vigilancia tras el alta) |
| `uciEconomy.costs.bundlePerWeek` | `{ euros: 100, hours: 2 }` | diseño |  |
| `uciEconomy.costs.typingPerIsolate` | `{ euros: 120, hours: 0.5 }` | diseño |  |
| `uciEconomy.costs.investigation` | `{ euros: 0, hours: 10 }` | diseño |  |
| `uciEconomy.costs.investigationPerWeek` | `{ euros: 0, hours: 3 }` | diseño |  |
| `uciEconomy.costs.communication` | `{ euros: 0, hours: 2 }` | diseño |  |
| `uciEconomy.costs.decolonization` | `{ euros: 200, hours: 0 }` | diseño |  |
| `uciEconomy.costs.escalateCare` | `{ euros: 150, hours: 0.5 }` | diseño |  |
| `uciEconomy.costs.orDeepClean` | `{ euros: 300, hours: 1 }` | diseño |  |
| `uciEconomy.costs.orThoroughTurnoverPerCase` | `{ euros: 60, hours: 0 }` | diseño |  |
| `uciEconomy.costs.sterilizationRecall` | `{ euros: 400, hours: 3 }` | diseño | diseño de juego |
| `uciEconomy.costs.weeklyScreeningReviewPerWeek` | `{ euros: 0, hours: 3 }` | diseño |  |
| `uciEconomy.costs.admissionScreeningReviewPerWeek` | `{ euros: 0, hours: 1.5 }` | diseño |  |
| `uciEconomy.costs.reinforcedCleaningReviewPerWeek` | `{ euros: 0, hours: 2 }` | diseño |  |
| `uciInterventions.campaign.boost` | `0.1` | REF_TODO | mejora del cumplimiento tras una campaña multimodal |
| `uciInterventions.campaign.delayDays` | `3` | REF_TODO |  |
| `uciInterventions.campaign.halfLifeDays` | `14` | REF_TODO | pérdida del efecto con el tiempo |
| `uciInterventions.campaign.repeatWindowDays` | `28` | diseño | diseño de juego |
| `uciInterventions.campaign.repeatFactor` | `0.5` | diseño | diseño de juego |
| `uciInterventions.campaign.withEvidenceFactor` | `1.3` | diseño | diseño de juego: con datos que la justifican, la campaña cala más |
| `uciInterventions.campaign.withoutEvidenceFactor` | `0.6` | diseño | diseño de juego: «porque sí», el personal la vive como un trámite |
| `uciInterventions.audit.boost` | `0.08` | calibrado | observar y comentarlo en el momento sube el cumplimiento 7–9 puntos en UCI (PMID 23110040). |
| `uciInterventions.audit.rampDays` | `5` | REF_TODO |  |
| `uciInterventions.audit.halfLifeAfterStopDays` | `10` | REF_TODO |  |
| `uciInterventions.isolationHygieneBoost` | `0.1` | REF_TODO |  |
| `uciInterventions.investigationBoost` | `0.03` | REF_TODO |  |
| `uciInterventions.stewardship.delayDays` | `3` | REF_TODO |  |
| `uciInterventions.stewardship.deescalationPerDay` | `0.25` | calibrado | con un programa, el 58 % de los tratamientos sigue la política (PMID 28178770); 0,25 al día da un 58 % a los 3 días. Sin programa, en UCI se desescala el 16 % en ese plazo (PMID 32519003). |
| `uciInterventions.bundles.cvc.riskReduction` | `0.56` | calibrado | IRR 0,44 (IC 95 % 0,39–0,50) de bacteriemia por catéter central con bundles (PMID 26907734). |
| `uciInterventions.bundles.cvc.delayDays` | `5` | REF_TODO |  |
| `uciInterventions.bundles.cvc.removalMultiplier` | `1.5` | REF_TODO |  |
| `uciInterventions.bundles.urinary.riskReduction` | `0.53` | calibrado | razón de tasas 0,47 (IC 95 % 0,30–0,64) con recordatorios u órdenes de retirada (PMID 24077850). |
| `uciInterventions.bundles.urinary.delayDays` | `5` | REF_TODO |  |
| `uciInterventions.bundles.urinary.removalMultiplier` | `1.5` | REF_TODO |  |
| `uciInterventions.bundles.mv.riskReduction` | `0.56` | calibrado | de 9,83 a 4,34 neumonías por 1.000 días de ventilación en 181 UCI españolas (PMID 29023261): 1 − 4,34/9,83. |
| `uciInterventions.bundles.mv.delayDays` | `5` | REF_TODO |  |
| `uciInterventions.bundles.mv.removalMultiplier` | `1.3` | REF_TODO |  |
| `uciInterventions.bundles.ssi.riskReduction` | `0.45` | calibrado | riesgo relativo 0,55 (IC 95 % 0,39–0,77) en cirugía colorrectal (PMID 25920911). |
| `uciInterventions.bundles.ssi.delayDays` | `7` | REF_TODO |  |
| `uciInterventions.bundles.ssi.removalMultiplier` | `1` | fuente | no se retira nada |
| `uciInterventions.drainDisinfectionEfficacy` | `0.5` | REF_TODO | la biopelícula del desagüe se regenera |
| `uciInterventions.stockoutCompliancePenalty` | `0.25` | REF_TODO |  |
| `uciMeters.initial` | `{ trust: 60, morale: 70, reputation: 70 }` | diseño |  |
| `uciMeters.morale.baseline` | `70` | diseño |  |
| `uciMeters.morale.recoveryPerDay` | `0.1` | diseño |  |
| `uciMeters.morale.perPrecautionPatientDay` | `0.3` | diseño |  |
| `uciMeters.morale.cohortPerDay` | `0.8` | diseño |  |
| `uciMeters.morale.auditPerDay` | `0.3` | diseño |  |
| `uciMeters.morale.stewardshipPerDay` | `0.2` | diseño |  |
| `uciMeters.morale.campaignRepeat` | `4` | diseño |  |
| `uciMeters.morale.workloadPerDay` | `0.5` | diseño |  |
| `uciMeters.trust.perThousandEuros` | `0.5` | diseño |  |
| `uciMeters.trust.closedAdmissionsPerDay` | `2` | diseño |  |
| `uciMeters.trust.blockedBedPerDay` | `0.3` | diseño |  |
| `uciMeters.trust.negativeBudgetPerDay` | `3` | diseño |  |
| `uciMeters.trust.quietWeek` | `1.5` | diseño |  |
| `uciMeters.trust.quietCoverage` | `0.5` | diseño |  |
| `uciMeters.trust.alertHandled` | `3` | diseño |  |
| `uciMeters.trust.alertIgnored` | `-4` | diseño |  |
| `uciMeters.trust.perKnownInfection` | `1.5` | diseño |  |
| `uciMeters.trust.perKnownInfectedDeath` | `3` | diseño |  |
| `uciMeters.leak` | `{ perRecentInfection: 0.01, perRecentDeath: 0.04, windowDays: 28 }` | diseño |  |
| `uciMeters.memory` | `{ unjustifiedClosureTrust: 8, repeatClosureFactor: 0.5, leakPerClosure: 0.02 }` | diseño |  |
| `uciScoring.base` | `500` | diseño |  |
| `uciScoring.perAvoidedAcquisition` | `80` | diseño |  |
| `uciScoring.perAvoidedInfection` | `60` | diseño |  |
| `uciScoring.perAttributableDeath` | `120` | diseño |  |
| `uciScoring.perThousandEuros` | `3` | diseño |  |
| `uciScoring.perLostBedDay` | `4` | diseño |  |
| `uciScoring.perDetectionDay` | `25` | diseño |  |
| `uciScoring.detectionCapDays` | `14` | diseño |  |
| `uciScoring.perTrustPoint` | `1` | diseño |  |
| `uciScoring.perMoralePoint` | `1` | diseño |  |

## Medicina–SARM: escenario y pacientes

Fichero: `src/scenarios/medicina-sarm/index.ts`

| Parámetro | Valor | Tipo | Nota |
|---|---|---|---|
| `medicinaSarm.durationDays` | `84` | fuente | 12 semanas |
| `medicinaSarm.initialOccupancy` | `0.85` | REF_TODO | ocupación inicial típica de una planta de medicina |
| `medicinaSarm.services.admissionsPerDay` | `2.5` | REF_TODO |  |
| `medicinaSarm.services.los` | `{ medianDays: 7.7, sigma: 0.7 }` | calibrado | estancia media de 9,84 días en 2.134.363 ingresos en medicina interna (PMID 23992405); con sigma 0,7, la mediana es 9,84 / e^0,245. |
| `medicinaSarm.services.baselineMortality` | `0.098` | calibrado | mortalidad del 9,8 % en medicina interna en España (PMID 24679445). |
| `medicinaSarm.services.severityWeights` | `[0.5, 0.35, 0.15]` | REF_TODO |  |
| `medicinaSarm.services.deviceProb.cvc` | `0.06` | calibrado | ajuste a diana: el 81,9 % lleva catéter y el 95,4 % de ellos es periférico (PMID 25824558); queda un 4 % con catéter central. |
| `medicinaSarm.services.deviceProb.urinary` | `0.22` | calibrado | ajuste a diana: el 12,1 % de los ingresados en medicina lleva sonda (PMID 23601704). |
| `medicinaSarm.services.deviceProb.mv` | `0` | fuente | diseño del escenario |
| `medicinaSarm.services.deviceRemovalPerDay.cvc` | `0.1` | REF_TODO |  |
| `medicinaSarm.services.deviceRemovalPerDay.urinary` | `0.12` | REF_TODO |  |
| `medicinaSarm.services.deviceRemovalPerDay.mv` | `0.15` | fuente | diseño del escenario (sin uso: en planta no hay ventilación mecánica) |
| `medicinaSarm.services.abxProb` | `0.5` | REF_TODO |  |
| `medicinaSarm.services.broadAbxProb` | `0.3` | REF_TODO |  |
| `medicinaSarm.services.surgicalProb` | `0.1` | REF_TODO |  |
| `medicinaSarm.services.transferInProb` | `0.08` | REF_TODO |  |
| `medicinaSarm.pathogens` | `[mrsa]` | diseño | diseño de juego (estructura del escenario) |
| `medicinaSarm.transferPatient.severity` | `2` | diseño |  |
| `medicinaSarm.transferPatient.devices` | `{ cvc: false, urinary: true, mv: false }` | diseño |  |
| `medicinaSarm.transferPatient.minStayDays` | `10` | diseño |  |
| `medicinaSarm.transferPatient.refusedReturnProb` | `0.6` | diseño | diseño de juego |
| `medicinaSarm.transferPatient.refusedReturnDays` | `{ min: 6, max: 16 }` | diseño | diseño de juego |

## Medicina–SARM: patógeno (SARM) y laboratorio

Fichero: `src/scenarios/medicina-sarm/pathogen-mrsa.ts`

| Parámetro | Valor | Tipo | Nota |
|---|---|---|---|
| `mrsa.importPrevalence` | `0.04` | REF_TODO | colonización nasal por SARM al ingreso en medicina |
| `mrsa.transferMultiplier` | `3` | REF_TODO | riesgo relativo en traslados desde residencias |
| `mrsa.transmission.patientToHands` | `0.1` | REF_TODO | por contacto con paciente colonizado |
| `mrsa.transmission.infectedMultiplier` | `1.6` | REF_TODO |  |
| `mrsa.transmission.handsToPatient` | `0.015` | calibrado | ajuste a diana: sin intervenir da ≈ 3,7 adquisiciones por 1.000 pacientes-día, del orden de las 2,6–2,8 publicadas en plantas con SARM endémico (PMID 24836438). No hay medida directa por contacto. |
| `mrsa.transmission.environmentToHands` | `0.08` | REF_TODO | × nivel de contaminación |
| `mrsa.transmission.environmentToPatientPerDay` | `0.1` | REF_TODO | × nivel de contaminación |
| `mrsa.transmission.sheddingPerDay` | `0.4` | REF_TODO |  |
| `mrsa.transmission.surfaceHalfLifeDays` | `6` | REF_TODO | persistencia en superficies |
| `mrsa.transmission.sinkSeedingPerDay` | `0` | fuente | diseño del escenario: el SARM no forma reservorio en los desagües |
| `mrsa.transmission.sinkToPatientPerDay` | `0` | fuente | diseño del escenario |
| `mrsa.transmission.sinkHalfLifeDays` | `1` | fuente | diseño del escenario (no se usa) |
| `mrsa.transmission.broadAbxSusceptibility` | `1.3` | REF_TODO | presión selectiva |
| `mrsa.handHygieneEfficacy.alcoholRub` | `0.95` | REF_TODO |  |
| `mrsa.handHygieneEfficacy.soapAndWater` | `0.9` | REF_TODO |  |
| `mrsa.ppeEfficacy` | `0.7` | REF_TODO | guantes + bata |
| `mrsa.cleaningEfficacy.routine` | `0.5` | REF_TODO |  |
| `mrsa.cleaningEfficacy.reinforced` | `0.8` | REF_TODO |  |
| `mrsa.cleaningEfficacy.terminal` | `0.9` | REF_TODO |  |
| `mrsa.cleaningEfficacy.uv` | `0.98` | REF_TODO |  |
| `mrsa.progression.infectionPerDay` | `0.0015` | calibrado | ajuste a diana: el 4,1 % de los colonizados se infecta durante el ingreso. Fuera de UCI, el 5,5–7 % se infecta antes del alta o en 180 días y ≈ 61–64 % de esas infecciones son tras el alta (PMID 30107401) → ≈ 2–3 % durante el ingreso. Aquí van solo las infecciones que no entran por una vía: las bacteriemias de catéter se suman aparte (lines.ts) y son algo más de la mitad del total. |
| `mrsa.progression.relativeRisk.cvc` | `3` | REF_TODO |  |
| `mrsa.progression.relativeRisk.mv` | `1` | fuente | diseño del escenario (en planta no hay ventilación mecánica) |
| `mrsa.progression.relativeRisk.urinary` | `1.5` | REF_TODO |  |
| `mrsa.progression.relativeRisk.broadAbx` | `1.3` | REF_TODO |  |
| `mrsa.progression.relativeRisk.surgical` | `3` | REF_TODO | herida quirúrgica |
| `mrsa.progression.relativeRisk.severity` | `[0.8, 1, 1.4]` | REF_TODO |  |
| `mrsa.progression.maxRelativeRisk` | `6` | REF_TODO | tope conjunto de los factores de riesgo |
| `mrsa.progression.attributableMortality` | `0.12` | REF_TODO | mortalidad atribuible de la infección por SARM |
| `mrsa.progression.extraLos` | `{ medianDays: 6, sigma: 0.6 }` | REF_TODO | prolongación de estancia |
| `mrsa.progression.clearancePerDay` | `0.005` | REF_TODO | pérdida espontánea de la colonización |
| `mrsa.decolonization.successProb` | `0.45` | calibrado | la mupirocina nasal en portadores reduce las infecciones por S. aureus con RR 0,55 (PMID 18843708); si los descolonizados no se infectan, RR ≈ 1 − éxito → éxito ≈ 0,45. |
| `mrsa.decolonization.delayDays` | `5` | REF_TODO |  |
| `mrsa.lab.clinical.requestProbOnInfection` | `0.85` | REF_TODO |  |
| `mrsa.lab.clinical.collectionDelay` | `{ min: 0, max: 12 }` | REF_TODO | horas. |
| `mrsa.lab.clinical.turnaround` | `{ min: 36, max: 60 }` | REF_TODO | horas. |
| `mrsa.lab.clinical.sensitivity` | `0.9` | REF_TODO |  |
| `mrsa.lab.clinical.backgroundPerPatientDay` | `0.05` | REF_TODO | cultivos por otros motivos |
| `mrsa.lab.clinical.backgroundSensitivityColonized` | `0.2` | REF_TODO |  |
| `mrsa.lab.screening.turnaround` | `{ min: 12, max: 36 }` | REF_TODO | horas. (cultivo cromogénico o PCR) |
| `mrsa.lab.screening.sensitivity.colonized` | `0.85` | REF_TODO |  |
| `mrsa.lab.screening.sensitivity.infected` | `0.9` | REF_TODO |  |
| `mrsa.lab.screening.specificity` | `0.98` | REF_TODO |  |
| `mrsa.lab.screening.pcr.turnaround` | `{ min: 6, max: 16 }` | fuente | horas. PMID 24836438 (la PCR al ingreso da el resultado en unas 11 h) |
| `mrsa.lab.screening.pcr.sensitivity.colonized` | `0.9` | REF_TODO |  |
| `mrsa.lab.screening.pcr.sensitivity.infected` | `0.95` | REF_TODO |  |
| `mrsa.lab.screening.pcr.specificity` | `0.97` | REF_TODO |  |
| `mrsa.lab.typing.turnaround` | `{ min: 4 * 24, max: 8 * 24 }` | REF_TODO | horas. |

## Medicina–SARM: vías, flebitis, bacteriemia por S. aureus y sus complicaciones

Fichero: `src/scenarios/medicina-sarm/lines.ts`

| Parámetro | Valor | Tipo | Nota |
|---|---|---|---|
| `medicinaLines.pvcAtAdmission` | `0.78` | calibrado | un día cualquiera, el 81,9 % de los ingresados en 47 servicios españoles de medicina interna lleva un catéter y el 95,4 % de los catéteres son periféricos → ≈ 78 % (PMID 25824558). |
| `medicinaLines.pvcNewPerDay` | `0.35` | calibrado | con la retirada de abajo, mantiene esa prevalencia durante todo el ingreso (PMID 25824558). |
| `medicinaLines.pvcRemovalPerDay` | `0.07` | calibrado | deja una permanencia media de unos 4–5 días; en una serie española, 23,3 flebitis por 100 vías y 37,9 por 1.000 días de vía equivalen a unos 6 días (PMID 23084473). El 19 % de las vías ya no hace falta (PMID 25824558). |
| `medicinaLines.dwellThresholdDays` | `4` | fuente | PMID 34533191: la política comparada es la sustitución sistemática a las 96 h. |
| `medicinaLines.phlebitis.perDay` | `0.038` | calibrado | 37,9 flebitis por 1.000 días de vía (IC 95 % 24,5–51,4; PMID 23084473) y 12–31 por cada 100 vías (PMID 23084473, 33016412, 28045921, 31547791). |
| `medicinaLines.phlebitis.perExtraDay` | `0.1` | REF_TODO | más de 4 días de vía aumentan las bacteriemias: PMID 34533191; el efecto por día sobre la flebitis no está claro: PMID 22998716 |
| `medicinaLines.phlebitis.recognizePerDay` | `0.6` | calibrado | el 36 % de las vías no tiene revisión diaria anotada (PMID 29813140) → la ve cada día el 60–64 %. |
| `medicinaLines.phlebitis.recognizeWithCarePerDay` | `0.85` | REF_TODO | revisión en cada turno |
| `medicinaLines.phlebitis.removeSeenPerDay` | `0.7` | calibrado | un día cualquiera, entre el 5 % (PMID 25824558) y el 10 % (PMID 29813140) de las vías tiene signos. |
| `medicinaLines.phlebitis.removeSeenWithCarePerDay` | `0.95` | calibrado | con el programa, las bacteriemias por vía periférica bajan un 69 % (de 1,17 a 0,36 por 10.000 pacientes-día en 13 años; PMID 29928942). |
| `medicinaLines.phlebitis.careRiskReduction` | `0.1` | calibrado | el programa no baja las flebitis por día de vía (48,6 frente a 37,9 por 1.000, p > 0,05; PMID 23084473): su efecto viene de llevar la vía menos días. Se deja un 10 % por la fijación y el apósito, que son los dos factores de riesgo principales en PMID 28045921. |
| `medicinaLines.phlebitis.careRemovalMultiplier` | `3` | calibrado | con el programa, las flebitis por cada 100 vías bajan un 48 % (de 23,3 a 12,1; PMID 23084473). |
| `medicinaLines.phlebitis.gradeWeights` | `[0.65, 0.28, 0.07]` | calibrado | con el empeoramiento diario, en torno al 12 % de las flebitis llega a ser grave (3,6 de cada 30,7; PMID 31547791). |
| `medicinaLines.phlebitis.worsenPerDay` | `0.15` | REF_TODO | las flebitis graves dependen también de cuánto se tarda en retirar la vía |
| `medicinaLines.bacteremia.amplification` | `10` | diseño | diseño de juego |
| `medicinaLines.bacteremia.publishedPer1000PatientDays` | `0.16` | fuente | PMID 17719678: 0,19 por vía periférica (53 % por S. aureus) y 0,18 por catéter central (33 %) por 1.000 pacientes-día. |
| `medicinaLines.bacteremia.perDayByGrade` | `[0.0004, 0.002, 0.005]` | calibrado | sin amplificar, ≈ 0,10 por 1.000 pacientes-día por S. aureus (0,19 por cualquier germen, el 53 % por S. aureus; PMID 17719678) y ≈ 0,1–0,2 por cada 100 vías (PMID 16970212, 29020252). El reparto por grado es un supuesto. |
| `medicinaLines.bacteremia.colonizedFactor` | `4` | fuente | PMID 15325835 (RR 3,0 en portadores nasales de S. aureus) y 18374690 (OR 4,08 de SARM frente a SASM). |
| `medicinaLines.bacteremia.cvcPerDay` | `0.0007` | calibrado | 2,7 bacteriemias por 1.000 días de catéter central no tunelizado (PMID 16970212), el 33 % por S. aureus (PMID 17719678) → ≈ 0,9 por 1.000 con los colonizados incluidos. |
| `medicinaLines.bacteremia.baseResistantShare` | `0.08` | calibrado | con los colonizados, en torno a un tercio de las bacteriemias sale resistente; en Europa el 16–30 % de los S. aureus en sangre es SARM (PMID 34794536) y en cuatro países, el 20,6 % (PMID 24247070). Esta planta tiene un brote. |
| `medicinaLines.bacteremia.resistantSharePerPressure` | `0.003` | diseño | diseño de juego (presión antibiótica → resistencia) |
| `medicinaLines.bacteremia.maxResistantShare` | `0.5` | diseño | diseño de juego |
| `medicinaLines.bacteremia.extraLos` | `{ medianDays: 9, sigma: 0.4 }` | fuente | PMID 22022233 (9 días de más por episodio de SARM) y 27562950 (11,5–13,3). El paciente tampoco se va hasta completar los 14 días de tratamiento, así que este valor solo cuenta en los cursos cortos. |
| `medicinaLines.diagnosis.clinicalCulturePerDay` | `0.6` | REF_TODO | hemocultivos por fiebre sin que nadie los pida |
| `medicinaLines.diagnosis.afterPhlebitisFactor` | `1.5` | diseño | diseño de juego (la flebitis vista pone en alerta) |
| `medicinaLines.diagnosis.afebrileFactor` | `0.4` | REF_TODO | sin fiebre se sospecha más tarde |
| `medicinaLines.diagnosis.usualSourceControlPerDay` | `0.4` | REF_TODO | retirada del catéter en la práctica habitual; mejora con un programa: OR 4,56, PMID 23929889 |
| `medicinaLines.diagnosis.sensitivity` | `0.9` | fuente | PMID 17881544: el primer hemocultivo detecta en torno al 90 % de los S. aureus |
| `medicinaLines.diagnosis.gramTurnaround` | `{ min: 16, max: 30 }` | fuente | PMID 16080079: mediana de 15,5 h de incubación hasta que crece, más traslado y lectura |
| `medicinaLines.diagnosis.antibiogramExtra` | `{ min: 12, max: 30 }` | REF_TODO | método convencional; con técnicas rápidas, horas |
| `medicinaLines.diagnosis.imagingSensitivity.tte` | `0.6` | fuente | PMID 28483353: 61 % (IC 95 % 45–75 %) frente al transesofágico |
| `medicinaLines.diagnosis.imagingSensitivity.tee` | `0.92` | fuente | PMID 1856406 (94 %) y 2768712 (90 %) |
| `medicinaLines.diagnosis.imagingSensitivity.imaging` | `0.9` | fuente | PMID 20660384: PET/TC, 100 % en 115 pacientes; se baja porque no siempre es esta prueba |
| `medicinaLines.diagnosis.imagingTurnaround.tte` | `{ min: 4, max: 24 }` | REF_TODO |  |
| `medicinaLines.diagnosis.imagingTurnaround.tee` | `{ min: 12, max: 48 }` | REF_TODO |  |
| `medicinaLines.diagnosis.imagingTurnaround.imaging` | `{ min: 24, max: 72 }` | REF_TODO |  |
| `medicinaLines.course.clearPerDay` | `0.39` | calibrado | el 63 % de las bacteriemias dura 1–2 días, el 28 % 3–6 y el 9 % 7 o más (PMID 30949675) → 1 − (1 − p)² = 0,63. |
| `medicinaLines.course.focusPresentFactor` | `0.4` | REF_TODO | las que duran más tardan 3 días en controlar el foco, y las cortas 1: PMID 30949675 |
| `medicinaLines.course.focusPresentComplicationFactor` | `2.3` | fuente | PMID 15714415: no retirar el catéter, RR 2,28 (IC 95 % 1,22–4,27) de complicación. |
| `medicinaLines.course.glycopeptideOnSusceptible` | `0.75` | calibrado | tratar un sensible con vancomicina y no con betalactámico multiplica el riesgo de muerte por 1/0,65 = 1,54 (HR 0,65; PMID 25900170). Con los riesgos diarios de abajo eso pide una eficacia relativa de ≈ 0,75. |
| `medicinaLines.course.broadOnSusceptible` | `0.5` | calibrado | con betalactámico e inhibidor en vez de cloxacilina o cefazolina, OR de muerte de 1,98 a 2,68 (PMID 21073629) → el riesgo diario se multiplica por ≈ 2 con una eficacia relativa de 0,5. |
| `medicinaLines.course.toEndocarditisPerDay` | `{ untreated: 0.02, treated: 0.006 }` | calibrado | endocarditis en el 7 % de las bacteriemias nosocomiales (PMID 25810284), entre el 8 % y el 13 % de todas (PMID 24247070, 26916042, 25810284). Cada día de síntomas cuenta: OR 1,14 (PMID 15714415). |
| `medicinaLines.course.toMetastaticPerDay` | `{ untreated: 0.02, treated: 0.008 }` | calibrado | con la endocarditis, el 13 % de las bacteriemias por catéter tiene complicaciones a distancia (PMID 15714415). |
| `medicinaLines.course.deathPerDay` | `{ untreated: 0.04, treated: 0.013 }` | calibrado | mortalidad por cualquier causa a los 30 días del 18,1 % (IC 95 % 16,3–20,0; PMID 35339678), del 13 % en las de vía periférica (PMID 29928942) y del 22 % en las bacteriemias nosocomiales en España (PMID 33961992). Retrasar el tratamiento más de 45 h, OR 3,8 (PMID 12766837). |
| `medicinaLines.course.complicatedDeathPerDay` | `{ untreated: 0.04, treated: 0.008 }` | calibrado | con endocarditis muere el 26 % en 6 meses, y sin ella el 15 % (PMID 21685200) → ≈ 0,7–0,8 % al día durante 6 semanas. |
| `medicinaLines.course.courseDays` | `{ uncomplicated: 14, complicated: 42 }` | fuente | PMID 30866024: al menos 14 días sin complicaciones y de 4 a 6 semanas con ellas; con menos de 14 días recae el 7,9 %, y con 14 o más, ninguna (PMID 23254436). |
| `medicinaLines.course.empiricMaxDays` | `3` | diseño | diseño de juego |
| `medicinaLines.course.feverProb` | `0.75` | calibrado | en los mayores, la fiebre falta o es leve en el 20–30 % de las infecciones (PMID 10913413). |
| `medicinaLines.pressure.perTherapyDay` | `{ glycopeptide: 1, broad: 2 }` | diseño | diseño de juego |
| `medicinaLines.pressure.decayPerDay` | `0.05` | diseño | diseño de juego |
| `medicinaLines.costs.removeLine` | `{ euros: 5, hours: 0.25 }` | diseño | diseño de juego |
| `medicinaLines.costs.lineCarePerWeek` | `{ euros: 150, hours: 2 }` | diseño | diseño de juego |
| `medicinaLines.costs.bloodCultures` | `{ euros: 40, hours: 0.25 }` | diseño | diseño de juego |
| `medicinaLines.costs.startTherapy` | `{ euros: 20, hours: 0.25 }` | diseño | diseño de juego |
| `medicinaLines.costs.imaging.tte` | `{ euros: 200, hours: 0.5 }` | diseño | diseño de juego |
| `medicinaLines.costs.imaging.tee` | `{ euros: 450, hours: 1 }` | diseño | diseño de juego |
| `medicinaLines.costs.imaging.imaging` | `{ euros: 800, hours: 1 }` | diseño | diseño de juego |

## Medicina–SARM: plantilla y conducta asistencial

Fichero: `src/scenarios/medicina-sarm/staffing.ts`

| Parámetro | Valor | Tipo | Nota |
|---|---|---|---|
| `medicinaStaffing.contactsPerPatientHour.nurse` | `0.9` | calibrado | dentro del intervalo: 5,5 entradas por paciente y hora, el 45 % de enfermería, y se toca al paciente en el 45 % (PMID 23240264): 1,1 contactos, o 1,9 si se cuenta su entorno; aquí, con auxiliares. |
| `medicinaStaffing.contactsPerPatientHour.aux` | `0.5` | REF_TODO |  |
| `medicinaStaffing.contactsPerPatientHour.doctor` | `0.2` | REF_TODO |  |
| `medicinaStaffing.nightHours` | `[0, 6]` | diseño | diseño de juego (franja nocturna) |
| `medicinaStaffing.nightFactor` | `0.5` | REF_TODO |  |
| `medicinaStaffing.doctorRoundHours` | `[9, 13]` | diseño | diseño de juego (pase de visita de mañana) |
| `medicinaStaffing.doctorRoundFactor` | `3` | REF_TODO |  |
| `medicinaStaffing.severityFactor` | `[0.8, 1, 1.3]` | REF_TODO |  |
| `medicinaStaffing.mechanicalVentilationFactor` | `1` | fuente | diseño del escenario (en planta no hay ventilación mecánica) |
| `medicinaStaffing.compliance.before` | `{ nurse: 0.4, aux: 0.35, doctor: 0.28 }` | calibrado | dentro del intervalo: Erasmus 2010, 40 % de mediana, 50–60 % fuera de UCI y menos antes que después del contacto (PMID 20088678). Auxiliares, OR de incumplir 1,3 frente a enfermería (PMID 10068358); médicos, 0,7 veces lo de enfermería (32 % frente a 48 %, PMID 20088678). |
| `medicinaStaffing.compliance.after` | `{ nurse: 0.55, aux: 0.5, doctor: 0.39 }` | calibrado | dentro del intervalo: Erasmus 2010, 40 % de mediana, 50–60 % fuera de UCI y menos antes que después del contacto (PMID 20088678). Auxiliares, OR de incumplir 1,3 frente a enfermería (PMID 10068358); médicos, 0,7 veces lo de enfermería (32 % frente a 48 %, PMID 20088678). |
| `medicinaStaffing.ppeCompliance` | `0.74` | calibrado | bata en el 74,3 % y guantes en el 80,1 % de las entradas (PMID 24521583); se toma el más bajo. |
| `medicinaStaffing.workloadReference` | `5` | diseño | diseño de juego (pacientes por enfermera sin penalización) |
| `medicinaStaffing.workloadPenalty` | `0.06` | calibrado | dentro del intervalo: al doblar las oportunidades por hora, la OR de incumplir es 1,3–2,1 (PMID 10068358), entre un 13 % y un 35 % menos de cumplimiento, repartido por paciente de más. |
| `medicinaStaffing.fatiguePenalty` | `0.35` | REF_TODO |  |
| `medicinaStaffing.routineCleaningHour` | `10` | diseño | diseño de juego |
| `medicinaStaffing.terminalCleaning.baseline` | `0.6` | fuente | Mitchell 2019, PMID 30858014 (ensayo REACH: 55 % en baños y 64 % en habitaciones) |
| `medicinaStaffing.terminalCleaning.withFeedback` | `0.81` | fuente | Mitchell 2019, PMID 30858014 (REACH: 76 % en baños y 86 % en habitaciones) |

## Medicina–SARM: vigilancia y referencia

Fichero: `src/scenarios/medicina-sarm/surveillance.ts`

| Parámetro | Valor | Tipo | Nota |
|---|---|---|---|
| `medicinaSurveillance.acquiredAfterHours` | `48` | fuente | criterio de caso adquirido en la unidad (> 48 h tras el ingreso) |
| `medicinaSurveillance.negativeValidDays` | `7` | diseño | diseño de juego |
| `medicinaSurveillance.referenceRates.acquisition` | `1.5` | REF_TODO | casos adquiridos de SARM por 1.000 pacientes-día |
| `medicinaSurveillance.referenceRates.infection` | `0.3` | REF_TODO | infecciones por SARM adquiridas por 1.000 pacientes-día |
| `medicinaSurveillance.referenceHospitals.count` | `40` | diseño | diseño de juego (hospitales simulados en el funnel plot) |
| `medicinaSurveillance.referenceHospitals.patientDays` | `{ min: 1500, max: 6000 }` | REF_TODO | plantas de 20 a 70 camas en el periodo. |
| `medicinaSurveillance.referenceHospitals.overdispersionShape` | `8` | REF_TODO |  |
| `medicinaSurveillance.defaultAlertRule` | `{ method: 'threshold', metric: 'acquisition', alpha: 0.05, minCases: 2 }` | diseño |  |

## Medicina–SARM: economía, medidores y puntuación

Fichero: `src/scenarios/medicina-sarm/rules.ts`

| Parámetro | Valor | Tipo | Nota |
|---|---|---|---|
| `medicinaEconomy.monthlyBudget` | `30_000` | diseño | diseño de juego |
| `medicinaEconomy.weeklyPciHours` | `36` | diseño | diseño de juego |
| `medicinaEconomy.costs.contactPrecautionsPerPatientDay` | `{ euros: 8, hours: 0 }` | diseño |  |
| `medicinaEconomy.costs.isolationPerPatientDay` | `{ euros: 8, hours: 0 }` | diseño |  |
| `medicinaEconomy.costs.screeningSample` | `{ euros: 12, hours: 0 }` | diseño |  |
| `medicinaEconomy.costs.screeningPcrSample` | `{ euros: 35, hours: 0 }` | diseño | diseño de juego (la PCR cuesta más que el cultivo) |
| `medicinaEconomy.costs.cohortPerDay` | `{ euros: 150, hours: 0 }` | diseño |  |
| `medicinaEconomy.costs.reinforcedCleaningPerDay` | `{ euros: 120, hours: 0 }` | diseño |  |
| `medicinaEconomy.costs.terminalCleaning` | `{ euros: 80, hours: 0.5 }` | diseño |  |
| `medicinaEmergency.boxes` | `8` | diseño | diseño de juego |
| `medicinaEmergency.arrivalsPerDay` | `58` | diseño | diseño de juego (un hospital comarcal pequeño) |
| `medicinaEmergency.hoursPerPatient` | `2.6` | diseño | diseño de juego (lo que ocupa un box cada persona atendida) |
| `medicinaEmergency.admitProb` | `0.12` | fuente | CALIBRADO (orden de magnitud): la mayoría de las urgencias se van de alta sin ingresar |
| `medicinaEmergency.crowdedAt` | `10` | diseño | diseño de juego |
| `medicinaEmergency.trustPerCrowdedDay` | `0.4` | diseño | diseño de juego (la planta no manda en la puerta: la pérdida es pequeña y constante) |
| `medicinaEmergency.corridorRisk` | `0.1` | diseño | diseño de juego (sobre la base de PMID 26356832 y PMID 29573904) |
| `medicinaEmergency.doorTestCost` | `{ euros: 38, hours: 0.2 }` | diseño | diseño de juego (PCR rápida en la puerta) |
| `medicinaRadiology.studiesPerDay` | `7` | diseño | diseño de juego |
| `medicinaRadiology.carryProb` | `0.16` | fuente | CALIBRADO (orden de magnitud): 16,2 % de chasis con SARM tras el uso (PMID 22563556) |
| `medicinaRadiology.acquireProb` | `0.012` | diseño | diseño de juego (ajustado con `npm run balance`) |
| `medicinaRadiology.dailyCleanProb` | `0.33` | calibrado | de los puntos de alto contacto marcados fuera de las habitaciones solo se limpió el 33 % en una encuesta de cuatro hospitales y cinco centros ambulatorios (PMID 34294185). |
| `medicinaRadiology.cleanCost` | `{ euros: 4, hours: 0.15 }` | diseño | diseño de juego (por estudio) |
| `medicinaMeters.trust` | `{ ...uciMeters.trust, perThousandEuros: 0.25, blockedBedPerDay: 0.12 }` | diseño | diseño de juego |

## Geriatría–C. difficile: escenario y pacientes

Fichero: `src/scenarios/geriatria-cdiff/index.ts`

| Parámetro | Valor | Tipo | Nota |
|---|---|---|---|
| `geriatriaCdiff.durationDays` | `84` | fuente | 12 semanas |
| `geriatriaCdiff.initialOccupancy` | `0.85` | REF_TODO | ocupación inicial típica de geriatría |
| `geriatriaCdiff.services.admissionsPerDay` | `1.8` | REF_TODO |  |
| `geriatriaCdiff.services.los` | `{ medianDays: 9, sigma: 0.7 }` | REF_TODO |  |
| `geriatriaCdiff.services.baselineMortality` | `0.08` | REF_TODO |  |
| `geriatriaCdiff.services.severityWeights` | `[0.35, 0.45, 0.2]` | REF_TODO |  |
| `geriatriaCdiff.services.deviceProb.cvc` | `0.03` | REF_TODO |  |
| `geriatriaCdiff.services.deviceProb.urinary` | `0.45` | REF_TODO |  |
| `geriatriaCdiff.services.deviceProb.mv` | `0` | fuente | diseño del escenario |
| `geriatriaCdiff.services.deviceRemovalPerDay.cvc` | `0.1` | REF_TODO |  |
| `geriatriaCdiff.services.deviceRemovalPerDay.urinary` | `0.08` | REF_TODO |  |
| `geriatriaCdiff.services.deviceRemovalPerDay.mv` | `0.15` | fuente | diseño del escenario (sin uso: no hay ventilación mecánica) |
| `geriatriaCdiff.services.abxProb` | `0.55` | REF_TODO |  |
| `geriatriaCdiff.services.broadAbxProb` | `0.35` | REF_TODO |  |
| `geriatriaCdiff.services.surgicalProb` | `0.05` | REF_TODO |  |
| `geriatriaCdiff.services.transferInProb` | `0.12` | REF_TODO |  |
| `geriatriaCdiff.pathogens` | `[cdiff]` | diseño | diseño de juego (estructura del escenario) |
| `geriatriaCdiff.transferPatient.severity` | `2` | diseño |  |
| `geriatriaCdiff.transferPatient.devices` | `{ cvc: false, urinary: true, mv: false }` | diseño |  |
| `geriatriaCdiff.transferPatient.minStayDays` | `12` | diseño |  |
| `geriatriaCdiff.transferPatient.refusedReturnProb` | `0.6` | diseño | diseño de juego |
| `geriatriaCdiff.transferPatient.refusedReturnDays` | `{ min: 6, max: 16 }` | diseño | diseño de juego |

## Geriatría–C. difficile: patógeno y laboratorio

Fichero: `src/scenarios/geriatria-cdiff/pathogen-cdiff.ts`

| Parámetro | Valor | Tipo | Nota |
|---|---|---|---|
| `cdiff.importPrevalence` | `0.06` | calibrado | validado: da un 7,5 % de portadores al ingreso; metaanálisis 8,1 % (IC 95 % 5,7–11,1 %), PMID 25732416. |
| `cdiff.transferMultiplier` | `3` | REF_TODO | riesgo relativo en traslados desde residencias |
| `cdiff.transmission.patientToHands` | `0.03` | REF_TODO | por contacto con paciente portador |
| `cdiff.transmission.infectedMultiplier` | `3` | REF_TODO | la diarrea multiplica la excreción de esporas |
| `cdiff.transmission.handsToPatient` | `0.008` | REF_TODO | por contacto con manos contaminadas |
| `cdiff.transmission.environmentToHands` | `0.06` | REF_TODO | × nivel de contaminación |
| `cdiff.transmission.environmentToPatientPerDay` | `0.04` | REF_TODO | × nivel de contaminación |
| `cdiff.transmission.sheddingPerDay` | `0.5` | REF_TODO |  |
| `cdiff.transmission.surfaceHalfLifeDays` | `14` | REF_TODO | las esporas persisten semanas en superficies |
| `cdiff.transmission.sinkSeedingPerDay` | `0` | fuente | diseño del escenario: sin reservorio en los desagües |
| `cdiff.transmission.sinkToPatientPerDay` | `0` | fuente | diseño del escenario |
| `cdiff.transmission.sinkHalfLifeDays` | `1` | fuente | diseño del escenario (no se usa) |
| `cdiff.transmission.broadAbxSusceptibility` | `2.5` | REF_TODO | el amplio espectro altera la microbiota |
| `cdiff.handHygieneEfficacy.alcoholRub` | `0.2` | REF_TODO | la solución hidroalcohólica no elimina las esporas |
| `cdiff.handHygieneEfficacy.soapAndWater` | `0.85` | REF_TODO | el lavado con agua y jabón las arrastra |
| `cdiff.ppeEfficacy` | `0.7` | REF_TODO | guantes + bata |
| `cdiff.cleaningEfficacy.routine` | `0.2` | REF_TODO | los detergentes habituales no son esporicidas |
| `cdiff.cleaningEfficacy.reinforced` | `0.8` | REF_TODO | cloro o esporicida |
| `cdiff.cleaningEfficacy.terminal` | `0.9` | REF_TODO |  |
| `cdiff.cleaningEfficacy.uv` | `0.9` | REF_TODO |  |
| `cdiff.progression.infectionPerDay` | `0.03` | calibrado | validado: el 29 % de los portadores desarrolla infección; metaanálisis 21,8 % (IC 95 % 7,9–40,1 %), PMID 25732416. |
| `cdiff.progression.relativeRisk.cvc` | `1` | fuente | diseño del escenario (sin efecto) |
| `cdiff.progression.relativeRisk.mv` | `1` | fuente | diseño del escenario (sin efecto) |
| `cdiff.progression.relativeRisk.urinary` | `1` | fuente | diseño del escenario (sin efecto) |
| `cdiff.progression.relativeRisk.broadAbx` | `3` | REF_TODO |  |
| `cdiff.progression.relativeRisk.surgical` | `1` | fuente | diseño del escenario (sin efecto) |
| `cdiff.progression.relativeRisk.severity` | `[0.8, 1, 1.4]` | REF_TODO |  |
| `cdiff.progression.maxRelativeRisk` | `6` | REF_TODO | tope conjunto de los factores de riesgo |
| `cdiff.progression.attributableMortality` | `0.08` | REF_TODO | mortalidad atribuible de la infección |
| `cdiff.progression.extraLos` | `{ medianDays: 6, sigma: 0.6 }` | REF_TODO | prolongación de estancia |
| `cdiff.progression.clearancePerDay` | `0.01` | REF_TODO | pérdida espontánea de la colonización |
| `cdiff.decolonization.successProb` | `0` | fuente | diseño del escenario: no existe una descolonización establecida |
| `cdiff.decolonization.delayDays` | `7` | fuente | diseño del escenario (no se usa) |
| `cdiff.lab.clinical.requestProbOnInfection` | `0.9` | REF_TODO | diarrea → prueba de toxina |
| `cdiff.lab.clinical.collectionDelay` | `{ min: 0, max: 12 }` | REF_TODO | horas. |
| `cdiff.lab.clinical.turnaround` | `{ min: 12, max: 36 }` | REF_TODO | horas. |
| `cdiff.lab.clinical.sensitivity` | `0.9` | REF_TODO |  |
| `cdiff.lab.clinical.backgroundPerPatientDay` | `0.02` | REF_TODO | pruebas por otros motivos |
| `cdiff.lab.clinical.backgroundSensitivityColonized` | `0.05` | REF_TODO | sin diarrea casi nunca da positivo |
| `cdiff.lab.screening.turnaround` | `{ min: 24, max: 48 }` | REF_TODO | horas. |
| `cdiff.lab.screening.sensitivity.colonized` | `0.7` | REF_TODO |  |
| `cdiff.lab.screening.sensitivity.infected` | `0.9` | REF_TODO |  |
| `cdiff.lab.screening.specificity` | `0.97` | REF_TODO |  |
| `cdiff.lab.screening.pcr.turnaround` | `{ min: 4, max: 16 }` | REF_TODO | horas. (PCR de toxina B) |
| `cdiff.lab.screening.pcr.sensitivity.colonized` | `0.9` | REF_TODO |  |
| `cdiff.lab.screening.pcr.sensitivity.infected` | `0.95` | REF_TODO |  |
| `cdiff.lab.screening.pcr.specificity` | `0.96` | REF_TODO |  |
| `cdiff.lab.typing.turnaround` | `{ min: 5 * 24, max: 10 * 24 }` | REF_TODO | horas. (ribotipado) |

## Geriatría–C. difficile: plantilla y conducta asistencial

Fichero: `src/scenarios/geriatria-cdiff/staffing.ts`

| Parámetro | Valor | Tipo | Nota |
|---|---|---|---|
| `geriatriaStaffing.contactsPerPatientHour.nurse` | `1.1` | calibrado | dentro del intervalo: 5,5 entradas por paciente y hora, el 45 % de enfermería, y se toca al paciente en el 45 % (PMID 23240264): 1,1 contactos, o 1,9 si se cuenta su entorno; aquí, con auxiliares. |
| `geriatriaStaffing.contactsPerPatientHour.aux` | `1` | REF_TODO | higiene y movilización de pacientes dependientes |
| `geriatriaStaffing.contactsPerPatientHour.doctor` | `0.15` | REF_TODO |  |
| `geriatriaStaffing.nightHours` | `[0, 6]` | diseño | diseño de juego (franja nocturna) |
| `geriatriaStaffing.nightFactor` | `0.5` | REF_TODO |  |
| `geriatriaStaffing.doctorRoundHours` | `[9, 13]` | diseño | diseño de juego (pase de visita de mañana) |
| `geriatriaStaffing.doctorRoundFactor` | `3` | REF_TODO |  |
| `geriatriaStaffing.severityFactor` | `[0.8, 1, 1.3]` | REF_TODO |  |
| `geriatriaStaffing.mechanicalVentilationFactor` | `1` | fuente | diseño del escenario (sin ventilación mecánica) |
| `geriatriaStaffing.compliance.before` | `{ nurse: 0.4, aux: 0.35, doctor: 0.28 }` | calibrado | dentro del intervalo: Erasmus 2010, 40 % de mediana, 50–60 % fuera de UCI y menos antes que después del contacto (PMID 20088678). Auxiliares, OR de incumplir 1,3 frente a enfermería (PMID 10068358); médicos, 0,7 veces lo de enfermería (32 % frente a 48 %, PMID 20088678). |
| `geriatriaStaffing.compliance.after` | `{ nurse: 0.55, aux: 0.5, doctor: 0.39 }` | calibrado | dentro del intervalo: Erasmus 2010, 40 % de mediana, 50–60 % fuera de UCI y menos antes que después del contacto (PMID 20088678). Auxiliares, OR de incumplir 1,3 frente a enfermería (PMID 10068358); médicos, 0,7 veces lo de enfermería (32 % frente a 48 %, PMID 20088678). |
| `geriatriaStaffing.ppeCompliance` | `0.74` | calibrado | bata en el 74,3 % y guantes en el 80,1 % de las entradas (PMID 24521583); se toma el más bajo. |
| `geriatriaStaffing.workloadReference` | `6` | diseño | diseño de juego (pacientes por enfermera sin penalización) |
| `geriatriaStaffing.workloadPenalty` | `0.05` | calibrado | dentro del intervalo: al doblar las oportunidades por hora, la OR de incumplir es 1,3–2,1 (PMID 10068358), entre un 13 % y un 35 % menos de cumplimiento, repartido por paciente de más. |
| `geriatriaStaffing.fatiguePenalty` | `0.35` | REF_TODO |  |
| `geriatriaStaffing.routineCleaningHour` | `10` | diseño | diseño de juego |
| `geriatriaStaffing.terminalCleaning.baseline` | `0.6` | fuente | Mitchell 2019, PMID 30858014 (ensayo REACH: 55 % en baños y 64 % en habitaciones) |
| `geriatriaStaffing.terminalCleaning.withFeedback` | `0.81` | fuente | Mitchell 2019, PMID 30858014 (REACH: 76 % en baños y 86 % en habitaciones) |

## Geriatría–C. difficile: vigilancia y referencia

Fichero: `src/scenarios/geriatria-cdiff/surveillance.ts`

| Parámetro | Valor | Tipo | Nota |
|---|---|---|---|
| `geriatriaSurveillance.acquiredAfterHours` | `48` | fuente | criterio de caso adquirido en la unidad (> 48 h tras el ingreso) |
| `geriatriaSurveillance.negativeValidDays` | `7` | diseño | diseño de juego |
| `geriatriaSurveillance.referenceRates.acquisition` | `1.5` | REF_TODO | portadores adquiridos por 1.000 pacientes-día |
| `geriatriaSurveillance.referenceRates.infection` | `0.8` | REF_TODO | infecciones por C. difficile adquiridas por 1.000 pacientes-día |
| `geriatriaSurveillance.referenceHospitals.count` | `40` | diseño | diseño de juego (hospitales simulados en el funnel plot) |
| `geriatriaSurveillance.referenceHospitals.patientDays` | `{ min: 1000, max: 4500 }` | REF_TODO | unidades de 15 a 55 camas en el periodo. |
| `geriatriaSurveillance.referenceHospitals.overdispersionShape` | `8` | REF_TODO |  |
| `geriatriaSurveillance.defaultAlertRule` | `{ method: 'threshold', metric: 'infection', alpha: 0.05, minCases: 2 }` | diseño |  |

## Geriatría–C. difficile: economía, medidores y puntuación

Fichero: `src/scenarios/geriatria-cdiff/rules.ts`

| Parámetro | Valor | Tipo | Nota |
|---|---|---|---|
| `geriatriaEconomy.monthlyBudget` | `24_000` | diseño | diseño de juego |
| `geriatriaEconomy.weeklyPciHours` | `34` | diseño | diseño de juego |
| `geriatriaEconomy.costs.contactPrecautionsPerPatientDay` | `{ euros: 10, hours: 0 }` | diseño |  |
| `geriatriaEconomy.costs.isolationPerPatientDay` | `{ euros: 10, hours: 0 }` | diseño |  |
| `geriatriaEconomy.costs.screeningSample` | `{ euros: 15, hours: 0 }` | diseño |  |
| `geriatriaEconomy.costs.screeningPcrSample` | `{ euros: 40, hours: 0 }` | diseño | diseño de juego (la PCR cuesta más que el cultivo) |
| `geriatriaEconomy.costs.cohortPerDay` | `{ euros: 150, hours: 0 }` | diseño |  |
| `geriatriaEconomy.costs.reinforcedCleaningPerDay` | `{ euros: 110, hours: 0 }` | diseño |  |
| `geriatriaEconomy.costs.terminalCleaning` | `{ euros: 90, hours: 0.5 }` | diseño |  |
| `geriatriaEconomy.costs.soapWaterPerWeek` | `{ euros: 40, hours: 1 }` | diseño |  |
| `geriatriaMeters.trust` | `{ ...uciMeters.trust, perThousandEuros: 0.3, blockedBedPerDay: 0.15 }` | diseño | diseño de juego |
| `geriatriaScoring.perAvoidedAcquisition` | `40` | diseño | diseño de juego |
| `geriatriaScoring.perThousandEuros` | `5` | diseño | diseño de juego |
| `geriatriaScoring.perLostBedDay` | `1` | diseño | diseño de juego |

## Cirugía–ISQ: escenario y pacientes

Fichero: `src/scenarios/cirugia-isq/index.ts`

| Parámetro | Valor | Tipo | Nota |
|---|---|---|---|
| `cirugiaIsq.durationDays` | `84` | fuente | 12 semanas |
| `cirugiaIsq.initialOccupancy` | `0.85` | REF_TODO |  |
| `cirugiaIsq.services.admissionsPerDay` | `3.4` | REF_TODO |  |
| `cirugiaIsq.services.los` | `{ medianDays: 5, sigma: 0.7 }` | REF_TODO |  |
| `cirugiaIsq.services.baselineMortality` | `0.02` | REF_TODO |  |
| `cirugiaIsq.services.severityWeights` | `[0.55, 0.35, 0.1]` | REF_TODO |  |
| `cirugiaIsq.services.deviceProb.cvc` | `0.08` | REF_TODO |  |
| `cirugiaIsq.services.deviceProb.urinary` | `0.4` | REF_TODO |  |
| `cirugiaIsq.services.deviceProb.mv` | `0` | fuente | diseño del escenario |
| `cirugiaIsq.services.deviceRemovalPerDay.cvc` | `0.12` | REF_TODO |  |
| `cirugiaIsq.services.deviceRemovalPerDay.urinary` | `0.25` | REF_TODO |  |
| `cirugiaIsq.services.deviceRemovalPerDay.mv` | `0.15` | fuente | diseño del escenario (sin uso) |
| `cirugiaIsq.services.abxProb` | `0.7` | REF_TODO | profilaxis y tratamientos |
| `cirugiaIsq.services.broadAbxProb` | `0.15` | REF_TODO |  |
| `cirugiaIsq.services.surgicalProb` | `0.8` | REF_TODO |  |
| `cirugiaIsq.services.transferInProb` | `0.03` | REF_TODO |  |
| `cirugiaIsq.pathogens` | `[staph]` | diseño | diseño de juego (estructura del escenario) |
| `cirugiaIsq.surgery.hours` | `{ from: 8, to: 17 }` | diseño | diseño de juego |
| `cirugiaIsq.surgery.preOpHours` | `12` | diseño | diseño de juego |
| `cirugiaIsq.surgery.duration` | `{ medianHours: 2, sigma: 0.4 }` | REF_TODO |  |
| `cirugiaIsq.surgery.turnoverHours` | `{ standard: 1, thorough: 2 }` | REF_TODO |  |
| `cirugiaIsq.surgery.deepCleanHours` | `4` | diseño | diseño de juego |
| `cirugiaIsq.surgery.shedByCarrier` | `0.35` | REF_TODO | contaminación que deja un portador |
| `cirugiaIsq.surgery.woundSeedingPerLevel` | `0.2` | REF_TODO | siembra de la herida desde el quirófano |
| `cirugiaIsq.surgery.postOpMinHours` | `24` | REF_TODO |  |
| `cirugiaIsq.sterilization.autoclaves` | `2` | diseño | diseño de juego |
| `cirugiaIsq.sterilization.loadHours` | `[7, 13]` | diseño | diseño de juego (dos cargas por autoclave y día) |
| `cirugiaIsq.sterilization.cycleHours` | `2` | REF_TODO | ciclo completo con secado |
| `cirugiaIsq.sterilization.indicatorHours` | `24` | calibrado | el control biológico convencional se incuba 48 h y el de lectura rápida, 1 h (PMID 34926019 y PMID 8354870). El juego usa un término medio para que la decisión de liberar antes o esperar quepa en un día de programa. |
| `cirugiaIsq.sterilization.setsPerCycle` | `2` | diseño | diseño de juego (cajas completas de instrumental por ciclo) |
| `cirugiaIsq.sterilization.failureProb` | `0.02` | calibrado | 2 de 100 cargas de vapor con control biológico positivo en un hospital con mantenimiento correcto (PMID 34926019). En centros con autoclaves mal mantenidos la cifra es muchísimo peor (71 % de ciclos inefectivos, PMID 31751421). |
| `cirugiaIsq.sterilization.shelfLifeDays` | `30` | REF_TODO | caducidad del envasado |
| `cirugiaIsq.sterilization.storeCapacity` | `6` | diseño | diseño de juego (el almacén de estéril da para dos días de programa) |
| `cirugiaIsq.sterilization.failedSetRisk` | `0.25` | diseño |  |
| `cirugiaIsq.postDischarge.windowDays` | `21` | REF_TODO | ventana de vigilancia tras la cirugía |
| `cirugiaIsq.postDischarge.hazardFactor` | `0.8` | REF_TODO |  |
| `cirugiaIsq.postDischarge.passive` | `{ prob: 0.3, delayDays: { min: 7, max: 25 } }` | diseño | diseño de juego |
| `cirugiaIsq.postDischarge.followUp` | `{ prob: 0.85, delayDays: { min: 2, max: 8 } }` | diseño | diseño de juego |
| `cirugiaIsq.transferPatient.severity` | `2` | diseño |  |
| `cirugiaIsq.transferPatient.devices` | `{ cvc: false, urinary: true, mv: false }` | diseño |  |
| `cirugiaIsq.transferPatient.minStayDays` | `7` | diseño |  |
| `cirugiaIsq.transferPatient.refusedReturnProb` | `0` | diseño |  |
| `cirugiaIsq.transferPatient.refusedReturnDays` | `{ min: 6, max: 16 }` | diseño |  |

## Cirugía–ISQ: patógeno (S. aureus) y laboratorio

Fichero: `src/scenarios/cirugia-isq/pathogen-staph.ts`

| Parámetro | Valor | Tipo | Nota |
|---|---|---|---|
| `staph.importPrevalence` | `0.1` | REF_TODO | portadores nasales de S. aureus al ingreso |
| `staph.transferMultiplier` | `1` | fuente | diseño del escenario (sin traslados guionizados) |
| `staph.transmission.patientToHands` | `0.05` | REF_TODO | por contacto con paciente colonizado |
| `staph.transmission.infectedMultiplier` | `1.6` | REF_TODO |  |
| `staph.transmission.handsToPatient` | `0.02` | REF_TODO | por contacto con manos contaminadas |
| `staph.transmission.environmentToHands` | `0.08` | REF_TODO | × nivel de contaminación |
| `staph.transmission.environmentToPatientPerDay` | `0.1` | REF_TODO | × nivel de contaminación |
| `staph.transmission.sheddingPerDay` | `0.4` | REF_TODO |  |
| `staph.transmission.surfaceHalfLifeDays` | `6` | REF_TODO | persistencia en superficies |
| `staph.transmission.sinkSeedingPerDay` | `0` | fuente | diseño del escenario: el SARM no forma reservorio en los desagües |
| `staph.transmission.sinkToPatientPerDay` | `0` | fuente | diseño del escenario |
| `staph.transmission.sinkHalfLifeDays` | `1` | fuente | diseño del escenario (no se usa) |
| `staph.transmission.broadAbxSusceptibility` | `1.3` | REF_TODO | presión selectiva |
| `staph.handHygieneEfficacy.alcoholRub` | `0.95` | REF_TODO |  |
| `staph.handHygieneEfficacy.soapAndWater` | `0.9` | REF_TODO |  |
| `staph.ppeEfficacy` | `0.7` | REF_TODO | guantes + bata |
| `staph.cleaningEfficacy.routine` | `0.5` | REF_TODO |  |
| `staph.cleaningEfficacy.reinforced` | `0.8` | REF_TODO |  |
| `staph.cleaningEfficacy.terminal` | `0.9` | REF_TODO |  |
| `staph.cleaningEfficacy.uv` | `0.98` | REF_TODO |  |
| `staph.progression.infectionPerDay` | `0.006` | calibrado | ajuste a diana: da ≈ 3,7 ISQ por S. aureus por 100 ingresos, por debajo del 9,9 % de ISQ por cualquier microorganismo (PMID 27463235), y un 78 % de ellas tras el alta (60,1 %, rango 13,5–94,8 %). |
| `staph.progression.relativeRisk.cvc` | `3` | REF_TODO |  |
| `staph.progression.relativeRisk.mv` | `1` | fuente | diseño del escenario (en planta no hay ventilación mecánica) |
| `staph.progression.relativeRisk.urinary` | `1.5` | REF_TODO |  |
| `staph.progression.relativeRisk.broadAbx` | `1.3` | REF_TODO |  |
| `staph.progression.relativeRisk.surgical` | `5` | REF_TODO | herida quirúrgica |
| `staph.progression.relativeRisk.severity` | `[0.8, 1, 1.4]` | REF_TODO |  |
| `staph.progression.maxRelativeRisk` | `8` | REF_TODO | tope conjunto de los factores de riesgo |
| `staph.progression.attributableMortality` | `0.04` | REF_TODO | mortalidad atribuible de la ISQ |
| `staph.progression.extraLos` | `{ medianDays: 6, sigma: 0.6 }` | REF_TODO | prolongación de estancia |
| `staph.progression.clearancePerDay` | `0.005` | REF_TODO | pérdida espontánea de la colonización |
| `staph.decolonization.successProb` | `0.45` | calibrado | la mupirocina nasal en portadores reduce las infecciones por S. aureus con RR 0,55 (PMID 18843708); si los descolonizados no se infectan, RR ≈ 1 − éxito → éxito ≈ 0,45. |
| `staph.decolonization.delayDays` | `2` | REF_TODO |  |
| `staph.lab.clinical.requestProbOnInfection` | `0.85` | REF_TODO |  |
| `staph.lab.clinical.collectionDelay` | `{ min: 0, max: 12 }` | REF_TODO | horas. |
| `staph.lab.clinical.turnaround` | `{ min: 36, max: 60 }` | REF_TODO | horas. |
| `staph.lab.clinical.sensitivity` | `0.9` | REF_TODO |  |
| `staph.lab.clinical.backgroundPerPatientDay` | `0.05` | REF_TODO | cultivos por otros motivos |
| `staph.lab.clinical.backgroundSensitivityColonized` | `0.2` | REF_TODO |  |
| `staph.lab.screening.turnaround` | `{ min: 12, max: 36 }` | REF_TODO | horas. (cultivo cromogénico o PCR) |
| `staph.lab.screening.sensitivity.colonized` | `0.85` | REF_TODO |  |
| `staph.lab.screening.sensitivity.infected` | `0.9` | REF_TODO |  |
| `staph.lab.screening.specificity` | `0.98` | REF_TODO |  |
| `staph.lab.screening.pcr.turnaround` | `{ min: 4, max: 16 }` | REF_TODO | horas. |
| `staph.lab.screening.pcr.sensitivity.colonized` | `0.9` | REF_TODO |  |
| `staph.lab.screening.pcr.sensitivity.infected` | `0.95` | REF_TODO |  |
| `staph.lab.screening.pcr.specificity` | `0.97` | REF_TODO |  |
| `staph.lab.typing.turnaround` | `{ min: 4 * 24, max: 8 * 24 }` | REF_TODO | horas. |

## Cirugía–ISQ: plantilla y conducta asistencial

Fichero: `src/scenarios/cirugia-isq/staffing.ts`

| Parámetro | Valor | Tipo | Nota |
|---|---|---|---|
| `cirugiaStaffing.contactsPerPatientHour.nurse` | `0.9` | calibrado | dentro del intervalo: 5,5 entradas por paciente y hora, el 45 % de enfermería, y se toca al paciente en el 45 % (PMID 23240264): 1,1 contactos, o 1,9 si se cuenta su entorno; aquí, con auxiliares. |
| `cirugiaStaffing.contactsPerPatientHour.aux` | `0.5` | REF_TODO |  |
| `cirugiaStaffing.contactsPerPatientHour.doctor` | `0.2` | REF_TODO |  |
| `cirugiaStaffing.nightHours` | `[0, 6]` | diseño | diseño de juego (franja nocturna) |
| `cirugiaStaffing.nightFactor` | `0.5` | REF_TODO |  |
| `cirugiaStaffing.doctorRoundHours` | `[9, 13]` | diseño | diseño de juego (pase de visita de mañana) |
| `cirugiaStaffing.doctorRoundFactor` | `3` | REF_TODO |  |
| `cirugiaStaffing.severityFactor` | `[0.8, 1, 1.3]` | REF_TODO |  |
| `cirugiaStaffing.mechanicalVentilationFactor` | `1` | fuente | diseño del escenario (en planta no hay ventilación mecánica) |
| `cirugiaStaffing.compliance.before` | `{ nurse: 0.4, aux: 0.35, doctor: 0.28 }` | calibrado | dentro del intervalo: Erasmus 2010, 40 % de mediana, 50–60 % fuera de UCI y menos antes que después del contacto (PMID 20088678). Auxiliares, OR de incumplir 1,3 frente a enfermería (PMID 10068358); médicos, 0,7 veces lo de enfermería (32 % frente a 48 %, PMID 20088678). |
| `cirugiaStaffing.compliance.after` | `{ nurse: 0.55, aux: 0.5, doctor: 0.39 }` | calibrado | dentro del intervalo: Erasmus 2010, 40 % de mediana, 50–60 % fuera de UCI y menos antes que después del contacto (PMID 20088678). Auxiliares, OR de incumplir 1,3 frente a enfermería (PMID 10068358); médicos, 0,7 veces lo de enfermería (32 % frente a 48 %, PMID 20088678). |
| `cirugiaStaffing.ppeCompliance` | `0.74` | calibrado | bata en el 74,3 % y guantes en el 80,1 % de las entradas (PMID 24521583); se toma el más bajo. |
| `cirugiaStaffing.workloadReference` | `5` | diseño | diseño de juego (pacientes por enfermera sin penalización) |
| `cirugiaStaffing.workloadPenalty` | `0.06` | calibrado | dentro del intervalo: al doblar las oportunidades por hora, la OR de incumplir es 1,3–2,1 (PMID 10068358), entre un 13 % y un 35 % menos de cumplimiento, repartido por paciente de más. |
| `cirugiaStaffing.fatiguePenalty` | `0.35` | REF_TODO |  |
| `cirugiaStaffing.routineCleaningHour` | `10` | diseño | diseño de juego |
| `cirugiaStaffing.terminalCleaning.baseline` | `0.6` | fuente | Mitchell 2019, PMID 30858014 (ensayo REACH: 55 % en baños y 64 % en habitaciones) |
| `cirugiaStaffing.terminalCleaning.withFeedback` | `0.81` | fuente | Mitchell 2019, PMID 30858014 (REACH: 76 % en baños y 86 % en habitaciones) |

## Cirugía–ISQ: vigilancia y referencia

Fichero: `src/scenarios/cirugia-isq/surveillance.ts`

| Parámetro | Valor | Tipo | Nota |
|---|---|---|---|
| `cirugiaSurveillance.acquiredAfterHours` | `48` | fuente | criterio de caso adquirido en la unidad (> 48 h tras el ingreso) |
| `cirugiaSurveillance.negativeValidDays` | `7` | diseño | diseño de juego |
| `cirugiaSurveillance.referenceRates.acquisition` | `4` | REF_TODO | portadores nasales adquiridos por 1.000 pacientes-día |
| `cirugiaSurveillance.referenceRates.infection` | `1.2` | REF_TODO | infecciones de sitio quirúrgico adquiridas por 1.000 pacientes-día |
| `cirugiaSurveillance.referenceHospitals.count` | `40` | diseño | diseño de juego (hospitales simulados en el funnel plot) |
| `cirugiaSurveillance.referenceHospitals.patientDays` | `{ min: 1500, max: 6000 }` | REF_TODO | plantas de 20 a 70 camas en el periodo. |
| `cirugiaSurveillance.referenceHospitals.overdispersionShape` | `8` | REF_TODO |  |
| `cirugiaSurveillance.defaultAlertRule` | `{ method: 'threshold', metric: 'infection', alpha: 0.05, minCases: 2 }` | diseño |  |

## Cirugía–ISQ: economía, medidores y puntuación

Fichero: `src/scenarios/cirugia-isq/rules.ts`

| Parámetro | Valor | Tipo | Nota |
|---|---|---|---|
| `cirugiaEconomy.monthlyBudget` | `34_000` | diseño | diseño de juego |
| `cirugiaEconomy.weeklyPciHours` | `34` | diseño | diseño de juego |
| `cirugiaEconomy.costs.contactPrecautionsPerPatientDay` | `{ euros: 8, hours: 0 }` | diseño |  |
| `cirugiaEconomy.costs.isolationPerPatientDay` | `{ euros: 8, hours: 0 }` | diseño |  |
| `cirugiaEconomy.costs.screeningSample` | `{ euros: 12, hours: 0 }` | diseño |  |
| `cirugiaEconomy.costs.screeningPcrSample` | `{ euros: 35, hours: 0 }` | diseño | diseño de juego (la PCR cuesta más que el cultivo) |
| `cirugiaEconomy.costs.cohortPerDay` | `{ euros: 140, hours: 0 }` | diseño |  |
| `cirugiaEconomy.costs.reinforcedCleaningPerDay` | `{ euros: 110, hours: 0 }` | diseño |  |
| `cirugiaEconomy.costs.terminalCleaning` | `{ euros: 80, hours: 0.5 }` | diseño |  |
| `cirugiaEconomy.costs.followUpPerWeek` | `{ euros: 120, hours: 2 }` | diseño |  |
| `cirugiaEconomy.costs.escalateCare` | `{ euros: 100, hours: 0.5 }` | diseño |  |
| `cirugiaEconomy.costs.orDeepClean` | `{ euros: 220, hours: 1 }` | diseño |  |
| `cirugiaEconomy.costs.orThoroughTurnoverPerCase` | `{ euros: 20, hours: 0 }` | diseño |  |
| `cirugiaEconomy.costs.sterilizationRecall` | `{ euros: 300, hours: 3 }` | diseño |  |
| `cirugiaMeters.trust` | `{ ...uciMeters.trust, perThousandEuros: 0.15, blockedBedPerDay: 0.06 }` | diseño | diseño de juego |
| `cirugiaScoring.perAvoidedAcquisition` | `40` | diseño | diseño de juego |
| `cirugiaScoring.perLostBedDay` | `0.5` | diseño | diseño de juego |
| `cirugiaScoring.perThousandEuros` | `3` | diseño | diseño de juego |
| `cirugiaScoring.perAvoidedInfection` | `80` | diseño | diseño de juego |

## Personas: rasgos, fatiga y efecto Hawthorne

Fichero: `src/scenarios/people.ts`

| Parámetro | Valor | Tipo | Nota |
|---|---|---|---|
| `staffPeople.hygieneSpread` | `0.15` | REF_TODO | variación del cumplimiento entre profesionales |
| `staffPeople.gloveReuseFraction` | `0.15` | REF_TODO | no se cambian los guantes entre pacientes |
| `staffPeople.fatigue.perHourOnDuty` | `1` | diseño | diseño de juego |
| `staffPeople.fatigue.recoveryPerHourOff` | `0.5` | diseño | diseño de juego |
| `staffPeople.fatigue.proneSpread` | `0.3` | REF_TODO |  |
| `staffPeople.fatigue.visibleAbove` | `40` | diseño | diseño de juego (el equipo nota el cansancio) |
| `staffPeople.hawthorne.observedShare` | `0.1` | diseño | diseño de juego (contactos que ve el auditor durante la auditoría) |
| `staffPeople.hawthorne.boost` | `0.3` | calibrado | Bruchez 2020 (PMID 34368699): en una UCI, 32 % de cumplimiento con observación encubierta frente a 68 % abierta antes de la campaña y 56 % frente a 81 % después (diferencias de 25–36 puntos); coherente con Srigley 2014 (PMID 25002555) y Hagel 2015 (PMID 25903555), unas 3 veces más higienes con el auditor a la vista. Se toma una suma de 0,3; revisar. |

## Organización: laboratorio y notificación obligatoria

Fichero: `src/scenarios/organization.ts`

| Parámetro | Valor | Tipo | Nota |
|---|---|---|---|
| `labOps.cultureCapacityPerDay` | `10` | diseño |  |
| `labOps.mondayReleaseHour` | `14` | diseño | diseño de juego |
| `notification.deadlineHours` | `48` | sin anotar |  |
| `notification.overdue` | `{ trust: 8, reputation: 6 }` | diseño | diseño de juego |
| `notification.onTime` | `{ trust: 2 }` | diseño | diseño de juego |

## Hospital: plantas, traslados, reingresos, material compartido y gripe del personal

Fichero: `src/scenarios/hospital.ts`

| Parámetro | Valor | Tipo | Nota |
|---|---|---|---|
| `hospital.transferWaitHours` | `24` | diseño | diseño de juego |
| `hospital.readmission.prob` | `0.135` | calibrado | reingresa el 13,5 % de los pacientes de medicina interna en España (PMID 24679445). |
| `hospital.readmission.days` | `{ min: 3, max: 30 }` | REF_TODO |  |
| `hospital.equipment.devices` | `['ultrasound', 'xray', 'ecg']` | diseño | diseño de juego |
| `hospital.equipment.visitsPerHour` | `0.6` | REF_TODO | exploraciones por aparato y hora en todo el hospital |
| `hospital.equipment.contaminationProb` | `0.2` | REF_TODO | el aparato se contamina al explorar a un portador |
| `hospital.equipment.transferProb` | `0.03` | REF_TODO | coloniza al siguiente paciente si no se limpió |
| `hospital.equipment.disinfection` | `{ routine: 0.4, reinforced: 0.85 }` | REF_TODO | limpieza entre pacientes |
| `hospital.equipment.reinforcedCostPerWeek` | `{ euros: 200, hours: 1 }` | diseño | diseño de juego |
| `hospital.flu.startDay` | `30` | diseño | diseño de juego (la temporada empieza a mitad de partida) |
| `hospital.flu.seasonDays` | `35` | diseño | diseño de juego |
| `hospital.flu.transmissionPerDay` | `0.6` | REF_TODO | contagio entre el personal, sobre todo en la cafetería |
| `hospital.flu.seedCases` | `3` | diseño | diseño de juego |
| `hospital.flu.infectiousDays` | `3` | REF_TODO |  |
| `hospital.flu.absenceDays` | `4` | REF_TODO | días de baja |
| `hospital.flu.vaccinatedFraction` | `0.3` | calibrado | 30,5 % y 29,5 % del personal vacunado en dos hospitales españoles (PMID 26726108 y 31391453). |
| `hospital.flu.vaccineEffectiveness` | `0.59` | calibrado | eficacia del 59 % (IC 95 % 51–67) en adultos de 18 a 65 años (PMID 22032844). |
| `hospital.flu.campaignCoverage` | `0.6` | REF_TODO | cobertura tras una campaña de vacunación |
| `hospital.flu.campaignCost` | `{ euros: 1200, hours: 6 }` | diseño | diseño de juego |
