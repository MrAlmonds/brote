import type { LinesDef } from '../../engine/types';

// Vías periféricas, flebitis, bacteriemia por S. aureus y sus complicaciones (endocarditis, focos a distancia).
//
// La historia natural está calibrada con estudios comprobados en PubMed, casi todos de plantas de medicina y varios
// de hospitales españoles (REFERENCES.md; `npm run calibrate` compara el modelo con cada cifra). Los estudios dan
// proporciones o tasas acumuladas y aquí hacen falta probabilidades diarias: cada valor dice cómo se ha pasado de
// una cosa a la otra. Solo una cosa se exagera a propósito, y con un parámetro propio: `bacteremia.amplification`.
//
// Simplificación del modelo: toda bacteriemia por vía periférica pasa antes por una flebitis, y todas son por
// S. aureus (en la realidad lo son la mitad: 53 % en PMID 17719678 y 51 % en PMID 29928942).

export const medicinaLines: LinesDef = {
  // CALIBRADO: un día cualquiera, el 81,9 % de los ingresados en 47 servicios españoles de medicina interna lleva
  // un catéter y el 95,4 % de los catéteres son periféricos → ≈ 78 % (PMID 25824558).
  pvcAtAdmission: 0.78,
  // CALIBRADO: con la retirada de abajo, mantiene esa prevalencia durante todo el ingreso (PMID 25824558).
  pvcNewPerDay: 0.35,
  // CALIBRADO: deja una permanencia media de unos 4–5 días; en una serie española, 23,3 flebitis por 100 vías y
  // 37,9 por 1.000 días de vía equivalen a unos 6 días (PMID 23084473). El 19 % de las vías ya no hace falta (PMID 25824558).
  pvcRemovalPerDay: 0.07,
  // PMID 34533191: la política comparada es la sustitución sistemática a las 96 h.
  dwellThresholdDays: 4,
  phlebitis: {
    // CALIBRADO: 37,9 flebitis por 1.000 días de vía (IC 95 % 24,5–51,4; PMID 23084473) y 12–31 por cada 100 vías
    // (PMID 23084473, 33016412, 28045921, 31547791).
    perDay: 0.038,
    perExtraDay: 0.1, // REF_TODO: valor orientativo, verificar (más de 4 días de vía aumentan las bacteriemias: PMID 34533191; el efecto por día sobre la flebitis no está claro: PMID 22998716)
    // CALIBRADO: el 36 % de las vías no tiene revisión diaria anotada (PMID 29813140) → la ve cada día el 60–64 %.
    recognizePerDay: 0.6,
    recognizeWithCarePerDay: 0.85, // REF_TODO: valor orientativo, verificar (revisión en cada turno)
    // CALIBRADO: un día cualquiera, entre el 5 % (PMID 25824558) y el 10 % (PMID 29813140) de las vías tiene signos.
    removeSeenPerDay: 0.7,
    // CALIBRADO: con el programa, las bacteriemias por vía periférica bajan un 69 % (de 1,17 a 0,36 por 10.000
    // pacientes-día en 13 años; PMID 29928942).
    removeSeenWithCarePerDay: 0.95,
    // CALIBRADO: el programa no baja las flebitis por día de vía (48,6 frente a 37,9 por 1.000, p > 0,05;
    // PMID 23084473): su efecto viene de llevar la vía menos días. Se deja un 10 % por la fijación y el apósito,
    // que son los dos factores de riesgo principales en PMID 28045921.
    careRiskReduction: 0.1,
    // CALIBRADO: con el programa, las flebitis por cada 100 vías bajan un 48 % (de 23,3 a 12,1; PMID 23084473).
    careRemovalMultiplier: 3,
    // CALIBRADO: con el empeoramiento diario, en torno al 12 % de las flebitis llega a ser grave (3,6 de cada 30,7;
    // PMID 31547791).
    gradeWeights: [0.65, 0.28, 0.07],
    worsenPerDay: 0.15, // REF_TODO: valor orientativo, verificar (las flebitis graves dependen también de cuánto se tarda en retirar la vía)
  },
  bacteremia: {
    // Diseño de juego: sin amplificar, esta planta vería una bacteriemia por catéter cada ocho meses. Se dice en el informe.
    amplification: 10, // diseño de juego
    // PMID 17719678: 0,19 por vía periférica (53 % por S. aureus) y 0,18 por catéter central (33 %) por 1.000 pacientes-día.
    publishedPer1000PatientDays: 0.16,
    // CALIBRADO: sin amplificar, ≈ 0,10 por 1.000 pacientes-día por S. aureus (0,19 por cualquier germen, el 53 % por
    // S. aureus; PMID 17719678) y ≈ 0,1–0,2 por cada 100 vías (PMID 16970212, 29020252). El reparto por grado es un supuesto.
    perDayByGrade: [0.0004, 0.002, 0.005],
    // PMID 15325835 (RR 3,0 en portadores nasales de S. aureus) y 18374690 (OR 4,08 de SARM frente a SASM).
    colonizedFactor: 4,
    // CALIBRADO: 2,7 bacteriemias por 1.000 días de catéter central no tunelizado (PMID 16970212), el 33 % por
    // S. aureus (PMID 17719678) → ≈ 0,9 por 1.000 con los colonizados incluidos.
    cvcPerDay: 0.0007,
    // CALIBRADO: con los colonizados, en torno a un tercio de las bacteriemias sale resistente; en Europa el 16–30 % de los
    // S. aureus en sangre es SARM (PMID 34794536) y en cuatro países, el 20,6 % (PMID 24247070). Esta planta tiene un brote.
    baseResistantShare: 0.08,
    resistantSharePerPressure: 0.003, // diseño de juego (presión antibiótica → resistencia)
    maxResistantShare: 0.5, // diseño de juego
    // PMID 22022233 (9 días de más por episodio de SARM) y 27562950 (11,5–13,3). El paciente tampoco se va hasta
    // completar los 14 días de tratamiento, así que este valor solo cuenta en los cursos cortos.
    extraLos: { medianDays: 9, sigma: 0.4 },
  },
  diagnosis: {
    clinicalCulturePerDay: 0.6, // REF_TODO: valor orientativo, verificar (hemocultivos por fiebre sin que nadie los pida)
    afterPhlebitisFactor: 1.5, // diseño de juego (la flebitis vista pone en alerta)
    afebrileFactor: 0.4, // REF_TODO: valor orientativo, verificar (sin fiebre se sospecha más tarde)
    usualSourceControlPerDay: 0.4, // REF_TODO: valor orientativo, verificar (retirada del catéter en la práctica habitual; mejora con un programa: OR 4,56, PMID 23929889)
    usualEmpiricOnGram: true, // diseño de juego (el equipo médico trata un Gram positivo sin esperar al antibiograma)
    sensitivity: 0.9, // PMID 17881544: el primer hemocultivo detecta en torno al 90 % de los S. aureus
    gramTurnaround: { min: 16, max: 30 }, // PMID 16080079: mediana de 15,5 h de incubación hasta que crece, más traslado y lectura
    antibiogramExtra: { min: 12, max: 30 }, // REF_TODO: valor orientativo, verificar (método convencional; con técnicas rápidas, horas)
    imagingSensitivity: {
      tte: 0.6, // PMID 28483353: 61 % (IC 95 % 45–75 %) frente al transesofágico
      tee: 0.92, // PMID 1856406 (94 %) y 2768712 (90 %)
      imaging: 0.9, // PMID 20660384: PET/TC, 100 % en 115 pacientes; se baja porque no siempre es esta prueba
    },
    imagingTurnaround: {
      tte: { min: 4, max: 24 }, // REF_TODO: valor orientativo, verificar
      tee: { min: 12, max: 48 }, // REF_TODO: valor orientativo, verificar
      imaging: { min: 24, max: 72 }, // REF_TODO: valor orientativo, verificar
    },
  },
  course: {
    // CALIBRADO: el 63 % de las bacteriemias dura 1–2 días, el 28 % 3–6 y el 9 % 7 o más (PMID 30949675) → 1 − (1 − p)² = 0,63.
    clearPerDay: 0.39,
    focusPresentFactor: 0.4, // REF_TODO: valor orientativo, verificar (las que duran más tardan 3 días en controlar el foco, y las cortas 1: PMID 30949675)
    // PMID 15714415: no retirar el catéter, RR 2,28 (IC 95 % 1,22–4,27) de complicación.
    focusPresentComplicationFactor: 2.3,
    // CALIBRADO: tratar un sensible con vancomicina y no con betalactámico multiplica el riesgo de muerte por 1/0,65 = 1,54
    // (HR 0,65; PMID 25900170). Con los riesgos diarios de abajo eso pide una eficacia relativa de ≈ 0,75.
    glycopeptideOnSusceptible: 0.75,
    // CALIBRADO: con betalactámico e inhibidor en vez de cloxacilina o cefazolina, OR de muerte de 1,98 a 2,68
    // (PMID 21073629) → el riesgo diario se multiplica por ≈ 2 con una eficacia relativa de 0,5.
    broadOnSusceptible: 0.5,
    // CALIBRADO: endocarditis en el 7 % de las bacteriemias nosocomiales (PMID 25810284), entre el 8 % y el 13 % de todas
    // (PMID 24247070, 26916042, 25810284). Cada día de síntomas cuenta: OR 1,14 (PMID 15714415).
    toEndocarditisPerDay: { untreated: 0.02, treated: 0.006 },
    // CALIBRADO: con la endocarditis, el 13 % de las bacteriemias por catéter tiene complicaciones a distancia (PMID 15714415).
    toMetastaticPerDay: { untreated: 0.02, treated: 0.008 },
    // CALIBRADO: mortalidad por cualquier causa a los 30 días del 18,1 % (IC 95 % 16,3–20,0; PMID 35339678), del 13 % en las de
    // vía periférica (PMID 29928942) y del 22 % en las bacteriemias nosocomiales en España (PMID 33961992). Retrasar el
    // tratamiento más de 45 h, OR 3,8 (PMID 12766837).
    deathPerDay: { untreated: 0.04, treated: 0.013 },
    // CALIBRADO: con endocarditis muere el 26 % en 6 meses, y sin ella el 15 % (PMID 21685200) → ≈ 0,7–0,8 % al día durante 6 semanas.
    complicatedDeathPerDay: { untreated: 0.04, treated: 0.008 },
    // PMID 30866024: al menos 14 días sin complicaciones y de 4 a 6 semanas con ellas; con menos de 14 días recae el
    // 7,9 %, y con 14 o más, ninguna (PMID 23254436).
    courseDays: { uncomplicated: 14, complicated: 42 },
    empiricMaxDays: 3, // diseño de juego
    // CALIBRADO: en los mayores, la fiebre falta o es leve en el 20–30 % de las infecciones (PMID 10913413).
    feverProb: 0.75,
  },
  pressure: {
    perTherapyDay: { glycopeptide: 1, broad: 2 }, // diseño de juego
    decayPerDay: 0.05, // diseño de juego
  },
  costs: {
    removeLine: { euros: 5, hours: 0.25 }, // diseño de juego
    lineCarePerWeek: { euros: 150, hours: 2 }, // diseño de juego
    bloodCultures: { euros: 40, hours: 0.25 }, // diseño de juego
    startTherapy: { euros: 20, hours: 0.25 }, // diseño de juego
    imaging: {
      tte: { euros: 200, hours: 0.5 }, // diseño de juego
      tee: { euros: 450, hours: 1 }, // diseño de juego
      imaging: { euros: 800, hours: 1 }, // diseño de juego
    },
  },
};
