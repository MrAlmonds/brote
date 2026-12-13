# Parámetros de los escenarios

> Generado con `npx tsx tools/parameters.ts` a partir del código. No editar a mano: cambia el valor
> o el comentario en el fichero fuente y vuelve a generarlo.

Todo es sintético. **REF_TODO** = valor orientativo pendiente de una referencia verificada;
**diseño** = parámetro de diseño de juego (economía, medidores, puntuación), sin pretensión de
realidad; **fuente** = el comentario indica de dónde sale el valor; **sin anotar** = valor estructural
o de diseño sin comentario propio (revisar si alguno debería llevar REF_TODO).
Resumen: 258 parámetros, 160 pendientes de referencia (REF_TODO).


## UCI–KPC: escenario y pacientes

Fichero: `src/scenarios/uci-kpc/index.ts`

| Parámetro | Valor | Tipo | Nota |
|---|---|---|---|
| `uciKpc.durationDays` | `84` | fuente | 12 semanas (SPEC §8). |
| `uciKpc.initialOccupancy` | `0.8` | REF_TODO | ocupación inicial típica de UCI |
| `uciKpc.services.admissionsPerDay` | `1.8` | REF_TODO |  |
| `uciKpc.services.los` | `{ medianDays: 4, sigma: 0.8 }` | REF_TODO |  |
| `uciKpc.services.baselineMortality` | `0.12` | REF_TODO | mortalidad bruta en UCI no atribuible |
| `uciKpc.services.severityWeights` | `[0.3, 0.45, 0.25]` | REF_TODO |  |
| `uciKpc.services.deviceProb.cvc` | `0.6` | REF_TODO |  |
| `uciKpc.services.deviceProb.urinary` | `0.8` | REF_TODO |  |
| `uciKpc.services.deviceProb.mv` | `0.45` | REF_TODO |  |
| `uciKpc.services.deviceRemovalPerDay.cvc` | `0.1` | REF_TODO |  |
| `uciKpc.services.deviceRemovalPerDay.urinary` | `0.1` | REF_TODO |  |
| `uciKpc.services.deviceRemovalPerDay.mv` | `0.15` | REF_TODO |  |
| `uciKpc.services.abxProb` | `0.6` | REF_TODO |  |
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
| `kpc.importPrevalence` | `0.01` | REF_TODO | colonización por EPC al ingreso en UCI |
| `kpc.transferMultiplier` | `5` | REF_TODO | riesgo relativo en traslados interhospitalarios |
| `kpc.transmission.patientToHands` | `0.07` | REF_TODO | por contacto con paciente colonizado |
| `kpc.transmission.infectedMultiplier` | `1.5` | REF_TODO |  |
| `kpc.transmission.handsToPatient` | `0.045` | REF_TODO | por contacto con manos contaminadas |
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
| `kpc.progression.infectionPerDay` | `0.012` | REF_TODO | colonizado → infección clínica |
| `kpc.progression.relativeRisk.cvc` | `2` | REF_TODO |  |
| `kpc.progression.relativeRisk.mv` | `2.5` | REF_TODO |  |
| `kpc.progression.relativeRisk.urinary` | `1.5` | REF_TODO |  |
| `kpc.progression.relativeRisk.broadAbx` | `2` | REF_TODO |  |
| `kpc.progression.relativeRisk.surgical` | `1.5` | REF_TODO |  |
| `kpc.progression.relativeRisk.severity` | `[0.7, 1, 1.5]` | REF_TODO |  |
| `kpc.progression.maxRelativeRisk` | `6` | REF_TODO | tope conjunto de los factores de riesgo |
| `kpc.progression.attributableMortality` | `0.25` | REF_TODO | mortalidad atribuible de la infección por EPC |
| `kpc.progression.extraLos` | `{ medianDays: 7, sigma: 0.6 }` | REF_TODO | prolongación de estancia |
| `kpc.progression.clearancePerDay` | `0.003` | REF_TODO | pérdida espontánea de la colonización |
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
| `kpc.lab.typing.turnaround` | `{ min: 5 * 24, max: 10 * 24 }` | REF_TODO | horas. |

## UCI–KPC: plantilla y conducta asistencial

Fichero: `src/scenarios/uci-kpc/staffing.ts`

| Parámetro | Valor | Tipo | Nota |
|---|---|---|---|
| `uciStaffing.contactsPerPatientHour.nurse` | `1.5` | REF_TODO |  |
| `uciStaffing.contactsPerPatientHour.aux` | `0.6` | REF_TODO |  |
| `uciStaffing.contactsPerPatientHour.doctor` | `0.25` | REF_TODO |  |
| `uciStaffing.nightHours` | `[0, 6]` | diseño | diseño de juego (franja nocturna) |
| `uciStaffing.nightFactor` | `0.6` | REF_TODO |  |
| `uciStaffing.doctorRoundHours` | `[9, 13]` | diseño | diseño de juego (pase de visita de mañana) |
| `uciStaffing.doctorRoundFactor` | `3` | REF_TODO | concentración de contactos médicos en el pase de visita |
| `uciStaffing.severityFactor` | `[0.8, 1, 1.3]` | REF_TODO |  |
| `uciStaffing.mechanicalVentilationFactor` | `1.3` | REF_TODO |  |
| `uciStaffing.compliance.before` | `{ nurse: 0.5, aux: 0.45, doctor: 0.4 }` | REF_TODO |  |
| `uciStaffing.compliance.after` | `{ nurse: 0.65, aux: 0.6, doctor: 0.55 }` | REF_TODO |  |
| `uciStaffing.ppeCompliance` | `0.7` | REF_TODO |  |
| `uciStaffing.workloadReference` | `2` | diseño | diseño de juego (pacientes por enfermera sin penalización) |
| `uciStaffing.workloadPenalty` | `0.1` | REF_TODO |  |
| `uciStaffing.fatiguePenalty` | `0.35` | REF_TODO |  |
| `uciStaffing.routineCleaningHour` | `10` | diseño | diseño de juego |
| `uciStaffing.terminalCleaningCompliance` | `0.8` | REF_TODO |  |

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
| `uciEconomy.costs.pointPrevalence` | `{ euros: 0, hours: 3 }` | diseño |  |
| `uciEconomy.costs.reinforcedCleaningPerDay` | `{ euros: 150, hours: 0 }` | diseño |  |
| `uciEconomy.costs.terminalCleaning` | `{ euros: 150, hours: 0.5 }` | diseño |  |
| `uciEconomy.costs.uvDisinfection` | `{ euros: 600, hours: 1 }` | diseño |  |
| `uciEconomy.costs.drainDisinfection` | `{ euros: 250, hours: 0.5 }` | diseño |  |
| `uciEconomy.costs.stewardshipPerWeek` | `{ euros: 0, hours: 4 }` | diseño |  |
| `uciEconomy.costs.bundlePerWeek` | `{ euros: 100, hours: 2 }` | diseño |  |
| `uciEconomy.costs.typingPerIsolate` | `{ euros: 120, hours: 0.5 }` | diseño |  |
| `uciEconomy.costs.investigation` | `{ euros: 0, hours: 10 }` | diseño |  |
| `uciEconomy.costs.investigationPerWeek` | `{ euros: 0, hours: 3 }` | diseño |  |
| `uciEconomy.costs.communication` | `{ euros: 0, hours: 2 }` | diseño |  |
| `uciEconomy.costs.decolonization` | `{ euros: 200, hours: 0 }` | diseño |  |
| `uciInterventions.campaign.boost` | `0.1` | REF_TODO | mejora del cumplimiento tras una campaña multimodal |
| `uciInterventions.campaign.delayDays` | `3` | REF_TODO |  |
| `uciInterventions.campaign.halfLifeDays` | `14` | REF_TODO | pérdida del efecto con el tiempo |
| `uciInterventions.campaign.repeatWindowDays` | `28` | diseño | diseño de juego |
| `uciInterventions.campaign.repeatFactor` | `0.5` | diseño | diseño de juego |
| `uciInterventions.audit.boost` | `0.08` | REF_TODO | observación directa con feedback |
| `uciInterventions.audit.rampDays` | `5` | REF_TODO |  |
| `uciInterventions.audit.halfLifeAfterStopDays` | `10` | REF_TODO |  |
| `uciInterventions.isolationHygieneBoost` | `0.1` | REF_TODO |  |
| `uciInterventions.investigationBoost` | `0.03` | REF_TODO |  |
| `uciInterventions.stewardship.delayDays` | `3` | REF_TODO |  |
| `uciInterventions.stewardship.deescalationPerDay` | `0.25` | REF_TODO | desescalada de amplio espectro con PROA |
| `uciInterventions.bundles.cvc` | `{ delayDays: 5, riskReduction: 0.5, removalMultiplier: 1.5 }` | REF_TODO |  |
| `uciInterventions.bundles.urinary` | `{ delayDays: 5, riskReduction: 0.4, removalMultiplier: 1.5 }` | REF_TODO |  |
| `uciInterventions.bundles.mv` | `{ delayDays: 5, riskReduction: 0.4, removalMultiplier: 1.3 }` | REF_TODO |  |
| `uciInterventions.bundles.ssi` | `{ delayDays: 7, riskReduction: 0.4, removalMultiplier: 1 }` | REF_TODO |  |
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
| `uciScoring.base` | `500` | diseño |  |
| `uciScoring.perAvoidedAcquisition` | `40` | diseño |  |
| `uciScoring.perAvoidedInfection` | `60` | diseño |  |
| `uciScoring.perAttributableDeath` | `120` | diseño |  |
| `uciScoring.perThousandEuros` | `5` | diseño |  |
| `uciScoring.perLostBedDay` | `4` | diseño |  |
| `uciScoring.perTrustPoint` | `1` | diseño |  |
| `uciScoring.perMoralePoint` | `1` | diseño |  |

## Medicina–SARM: escenario y pacientes

Fichero: `src/scenarios/medicina-sarm/index.ts`

| Parámetro | Valor | Tipo | Nota |
|---|---|---|---|
| `medicinaSarm.durationDays` | `84` | fuente | 12 semanas |
| `medicinaSarm.initialOccupancy` | `0.85` | REF_TODO | ocupación inicial típica de una planta de medicina |
| `medicinaSarm.services.admissionsPerDay` | `3.2` | REF_TODO |  |
| `medicinaSarm.services.los` | `{ medianDays: 6, sigma: 0.7 }` | REF_TODO |  |
| `medicinaSarm.services.baselineMortality` | `0.04` | REF_TODO |  |
| `medicinaSarm.services.severityWeights` | `[0.5, 0.35, 0.15]` | REF_TODO |  |
| `medicinaSarm.services.deviceProb.cvc` | `0.12` | REF_TODO |  |
| `medicinaSarm.services.deviceProb.urinary` | `0.3` | REF_TODO |  |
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
| `mrsa.transmission.handsToPatient` | `0.035` | REF_TODO | por contacto con manos contaminadas |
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
| `mrsa.progression.infectionPerDay` | `0.008` | REF_TODO | colonizado → infección clínica |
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
| `mrsa.decolonization.successProb` | `0.6` | REF_TODO | mupirocina nasal y clorhexidina en portadores |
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
| `mrsa.lab.typing.turnaround` | `{ min: 4 * 24, max: 8 * 24 }` | REF_TODO | horas. |

## Medicina–SARM: plantilla y conducta asistencial

Fichero: `src/scenarios/medicina-sarm/staffing.ts`

| Parámetro | Valor | Tipo | Nota |
|---|---|---|---|
| `medicinaStaffing.contactsPerPatientHour.nurse` | `0.9` | REF_TODO |  |
| `medicinaStaffing.contactsPerPatientHour.aux` | `0.5` | REF_TODO |  |
| `medicinaStaffing.contactsPerPatientHour.doctor` | `0.2` | REF_TODO |  |
| `medicinaStaffing.nightHours` | `[0, 6]` | diseño | diseño de juego (franja nocturna) |
| `medicinaStaffing.nightFactor` | `0.5` | REF_TODO |  |
| `medicinaStaffing.doctorRoundHours` | `[9, 13]` | diseño | diseño de juego (pase de visita de mañana) |
| `medicinaStaffing.doctorRoundFactor` | `3` | REF_TODO |  |
| `medicinaStaffing.severityFactor` | `[0.8, 1, 1.3]` | REF_TODO |  |
| `medicinaStaffing.mechanicalVentilationFactor` | `1` | fuente | diseño del escenario (en planta no hay ventilación mecánica) |
| `medicinaStaffing.compliance.before` | `{ nurse: 0.4, aux: 0.35, doctor: 0.3 }` | REF_TODO |  |
| `medicinaStaffing.compliance.after` | `{ nurse: 0.55, aux: 0.5, doctor: 0.45 }` | REF_TODO |  |
| `medicinaStaffing.ppeCompliance` | `0.6` | REF_TODO |  |
| `medicinaStaffing.workloadReference` | `5` | diseño | diseño de juego (pacientes por enfermera sin penalización) |
| `medicinaStaffing.workloadPenalty` | `0.06` | REF_TODO |  |
| `medicinaStaffing.fatiguePenalty` | `0.35` | REF_TODO |  |
| `medicinaStaffing.routineCleaningHour` | `10` | diseño | diseño de juego |
| `medicinaStaffing.terminalCleaningCompliance` | `0.75` | REF_TODO |  |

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
| `medicinaEconomy.costs.cohortPerDay` | `{ euros: 150, hours: 0 }` | diseño |  |
| `medicinaEconomy.costs.reinforcedCleaningPerDay` | `{ euros: 120, hours: 0 }` | diseño |  |
| `medicinaEconomy.costs.terminalCleaning` | `{ euros: 80, hours: 0.5 }` | diseño |  |
| `medicinaMeters.trust` | `{ ...uciMeters.trust, perThousandEuros: 0.25, blockedBedPerDay: 0.12 }` | diseño | diseño de juego |
