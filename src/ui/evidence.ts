// Estudios que sostienen (o ponen en duda) cada medida del informe final. Puro (sin DOM): se testea en Node.
//
// Cada cita se comprobó en PubMed: el PMID existe y las cifras del texto (`ui.debrief.study.<id>`) salen del resumen
// publicado. Están también los ensayos que no encontraron efecto. La lista completa, en REFERENCES.md.

import type { PathogenId, ScenarioDef } from '../engine/types';
import { CARD_IDS, type CardId } from './debriefData';

/** Qué dice el estudio de la medida: a favor, con matices o sin efecto demostrado. */
export type Verdict = 'supports' | 'mixed' | 'noEffect';

export interface Study {
  /** Cita corta, igual en todos los idiomas. */
  cite: string;
  pmid: string;
  /** Hay revistas sin DOI en PubMed (MMWR): entonces se enlaza a PubMed. */
  doi?: string;
  verdict: Verdict;
}

export const STUDIES = {
  // La puerta y el equipo compartido
  muller2015: {
    cite: 'Muller et al. Acad Emerg Med 2015',
    pmid: '26356832',
    doi: '10.1111/acem.12754',
    verdict: 'supports',
  },
  wang2018: {
    cite: 'Wang et al. J Emerg Med 2018',
    pmid: '29573904',
    doi: '10.1016/j.jemermed.2018.02.009',
    verdict: 'supports',
  },
  kim2012: {
    cite: 'Kim et al. Ann Lab Med 2012',
    pmid: '22563556',
    doi: '10.3343/alm.2012.32.3.206',
    verdict: 'supports',
  },
  cadnum2022: {
    cite: 'Cadnum et al. Infect Control Hosp Epidemiol 2022',
    pmid: '34294185',
    doi: '10.1017/ice.2021.309',
    verdict: 'supports',
  },
  bello2005: {
    cite: 'Bello et al. West Afr J Med 2005',
    pmid: '16092321',
    doi: '10.4314/wajm.v24i2.28190',
    verdict: 'mixed',
  },
  // Aire y agua del edificio
  vonberg2006: {
    cite: 'Vonberg y Gastmeier. J Hosp Infect 2006',
    pmid: '16713019',
    doi: '10.1016/j.jhin.2006.02.014',
    verdict: 'supports',
  },
  eckmanns2006: {
    cite: 'Eckmanns et al. J Infect Dis 2006',
    pmid: '16619189',
    doi: '10.1086/503435',
    verdict: 'noEffect',
  },
  stout2007: {
    cite: 'Stout et al. Infect Control Hosp Epidemiol 2007',
    pmid: '17564984',
    doi: '10.1086/518754',
    verdict: 'supports',
  },
  borella2000: {
    cite: 'Borella et al. Ann Ig 2000',
    pmid: '11140095',
    verdict: 'mixed',
  },
  // Esterilización y trazabilidad
  zaman2021: {
    cite: 'Zaman et al. Cureus 2021',
    pmid: '34926019',
    doi: '10.7759/cureus.19428',
    verdict: 'supports',
  },
  dancer2012: {
    cite: 'Dancer et al. J Hosp Infect 2012',
    pmid: '22704634',
    doi: '10.1016/j.jhin.2012.04.023',
    verdict: 'supports',
  },
  rutala2023: {
    cite: 'Rutala y Weber. Am J Infect Control 2023',
    pmid: '37890956',
    doi: '10.1016/j.ajic.2023.01.019',
    verdict: 'noEffect',
  },
  // Higiene de manos
  pittet2000: {
    cite: 'Pittet et al. Lancet 2000',
    pmid: '11073019',
    doi: '10.1016/s0140-6736(00)02814-2',
    verdict: 'supports',
  },
  grayson2018: {
    cite: 'Grayson et al. Lancet Infect Dis 2018',
    pmid: '30274723',
    doi: '10.1016/S1473-3099(18)30491-2',
    verdict: 'supports',
  },
  oughton2009: {
    cite: 'Oughton et al. Infect Control Hosp Epidemiol 2009',
    pmid: '19715426',
    doi: '10.1086/605322',
    verdict: 'supports',
  },
  // Auditoría
  ivers2026: {
    cite: 'Ivers et al. Cochrane 2026',
    pmid: '42325158',
    doi: '10.1002/14651858.CD000259.pub5',
    verdict: 'supports',
  },
  fuller2012: {
    cite: 'Fuller et al. PLoS One 2012',
    pmid: '23110040',
    doi: '10.1371/journal.pone.0041617',
    verdict: 'supports',
  },
  srigley2014: {
    cite: 'Srigley et al. BMJ Qual Saf 2014',
    pmid: '25002555',
    doi: '10.1136/bmjqs-2014-003080',
    verdict: 'mixed',
  },
  // Precauciones de contacto y aislamiento
  ohara2021: {
    cite: "O'Hara et al. J Hosp Infect 2021",
    pmid: '33358930',
    doi: '10.1016/j.jhin.2020.12.012',
    verdict: 'supports',
  },
  stiefel2011: {
    cite: 'Stiefel et al. Infect Control Hosp Epidemiol 2011',
    pmid: '21460476',
    doi: '10.1086/657944',
    verdict: 'supports',
  },
  harris2013: {
    cite: 'Harris et al. JAMA 2013',
    pmid: '24097234',
    doi: '10.1001/jama.2013.277815',
    verdict: 'noEffect',
  },
  tomczyk2019: {
    cite: 'Tomczyk et al. Clin Infect Dis 2019',
    pmid: '30475989',
    doi: '10.1093/cid/ciy752',
    verdict: 'mixed',
  },
  schwaber2011: {
    cite: 'Schwaber et al. Clin Infect Dis 2011',
    pmid: '21317398',
    doi: '10.1093/cid/cir025',
    verdict: 'supports',
  },
  cepeda2005: {
    cite: 'Cepeda et al. Lancet 2005',
    pmid: '15664224',
    doi: '10.1016/S0140-6736(05)17783-6',
    verdict: 'noEffect',
  },
  abad2010: {
    cite: 'Abad et al. J Hosp Infect 2010',
    pmid: '20619929',
    doi: '10.1016/j.jhin.2010.04.027',
    verdict: 'mixed',
  },
  // Cribado
  hayden2015: {
    cite: 'Hayden et al. Clin Infect Dis 2015',
    pmid: '25537877',
    doi: '10.1093/cid/ciu1173',
    verdict: 'supports',
  },
  robicsek2008: {
    cite: 'Robicsek et al. Ann Intern Med 2008',
    pmid: '18347349',
    doi: '10.7326/0003-4819-148-6-200803180-00003',
    verdict: 'supports',
  },
  harbarth2008: {
    cite: 'Harbarth et al. JAMA 2008',
    pmid: '18334690',
    doi: '10.1001/jama.299.10.1149',
    verdict: 'noEffect',
  },
  longtin2016: {
    cite: 'Longtin et al. JAMA Intern Med 2016',
    pmid: '27111806',
    doi: '10.1001/jamainternmed.2016.0177',
    verdict: 'supports',
  },
  woelber2016: {
    cite: 'Woelber et al. Surg Infect 2016',
    pmid: '27463235',
    verdict: 'supports',
  },
  // Entorno
  mitchell2015: {
    cite: 'Mitchell et al. J Hosp Infect 2015',
    pmid: '26365827',
    doi: '10.1016/j.jhin.2015.08.005',
    verdict: 'supports',
  },
  mitchell2019: {
    cite: 'Mitchell et al. Lancet Infect Dis 2019',
    pmid: '30858014',
    verdict: 'mixed',
  },
  anderson2017: {
    cite: 'Anderson et al. Lancet 2017',
    pmid: '28104287',
    doi: '10.1016/S0140-6736(16)31588-4',
    verdict: 'mixed',
  },
  mathers2018: {
    cite: 'Mathers et al. Clin Infect Dis 2018',
    pmid: '29409044',
    doi: '10.1093/cid/ciy052',
    verdict: 'supports',
  },
  // Antibióticos
  baur2017: {
    cite: 'Baur et al. Lancet Infect Dis 2017',
    pmid: '28629876',
    doi: '10.1016/S1473-3099(17)30325-0',
    verdict: 'supports',
  },
  feazel2014: {
    cite: 'Feazel et al. J Antimicrob Chemother 2014',
    pmid: '24633207',
    doi: '10.1093/jac/dku046',
    verdict: 'supports',
  },
  // Paquetes de medidas
  pronovost2006: {
    cite: 'Pronovost et al. N Engl J Med 2006',
    pmid: '17192537',
    doi: '10.1056/NEJMoa061115',
    verdict: 'supports',
  },
  schweizer2015: {
    cite: 'Schweizer et al. JAMA 2015',
    pmid: '26034956',
    doi: '10.1001/jama.2015.5387',
    verdict: 'supports',
  },
  // Vías venosas y bacteriemia
  mermel2017: {
    cite: 'Mermel. Clin Infect Dis 2017',
    pmid: '29020252',
    doi: '10.1093/cid/cix562',
    verdict: 'mixed',
  },
  mestre2013: {
    cite: 'Mestre et al. Am J Infect Control 2013',
    pmid: '23084473',
    doi: '10.1016/j.ajic.2012.07.014',
    verdict: 'supports',
  },
  saliba2018: {
    cite: 'Saliba et al. J Hosp Infect 2018',
    pmid: '29928942',
    doi: '10.1016/j.jhin.2018.06.010',
    verdict: 'supports',
  },
  rickard2012: {
    cite: 'Rickard et al. Lancet 2012',
    pmid: '22998716',
    doi: '10.1016/S0140-6736(12)61082-4',
    verdict: 'noEffect',
  },
  lopezCortes2013: {
    cite: 'López-Cortés et al. Clin Infect Dis 2013',
    pmid: '23929889',
    doi: '10.1093/cid/cit499',
    verdict: 'supports',
  },
  fowler2005: {
    cite: 'Fowler et al. Clin Infect Dis 2005',
    pmid: '15714415',
    doi: '10.1086/427806',
    verdict: 'supports',
  },
  mcdanel2015: {
    cite: 'McDanel et al. Clin Infect Dis 2015',
    pmid: '25900170',
    doi: '10.1093/cid/civ308',
    verdict: 'supports',
  },
  tong2025: {
    cite: 'Tong et al. JAMA 2025',
    pmid: '40193249',
    doi: '10.1001/jama.2025.4288',
    verdict: 'supports',
  },
  // Ingresos, investigación, descolonización y comunicación
  hansen2007: {
    cite: 'Hansen et al. J Hosp Infect 2007',
    pmid: '17350731',
    doi: '10.1016/j.jhin.2006.12.018',
    verdict: 'mixed',
  },
  otter2017: {
    cite: 'Otter et al. Clin Microbiol Infect 2017',
    pmid: '27746394',
    doi: '10.1016/j.cmi.2016.10.005',
    verdict: 'mixed',
  },
  snitkin2012: {
    cite: 'Snitkin et al. Sci Transl Med 2012',
    pmid: '22914622',
    doi: '10.1126/scitranslmed.3004129',
    verdict: 'supports',
  },
  price2014: {
    cite: 'Price et al. Clin Infect Dis 2014',
    pmid: '24336829',
    doi: '10.1093/cid/cit807',
    verdict: 'mixed',
  },
  eyre2013: {
    cite: 'Eyre et al. N Engl J Med 2013',
    pmid: '24066741',
    doi: '10.1056/NEJMoa1216064',
    verdict: 'mixed',
  },
  huang2013: {
    cite: 'Huang et al. N Engl J Med 2013',
    pmid: '23718152',
    doi: '10.1056/NEJMoa1207290',
    verdict: 'supports',
  },
  huang2019: {
    cite: 'Huang et al. Lancet 2019',
    pmid: '30850112',
    doi: '10.1016/S0140-6736(18)32593-5',
    verdict: 'noEffect',
  },
  tacconelli2019: {
    cite: 'Tacconelli et al. Clin Microbiol Infect 2019',
    pmid: '30708122',
    doi: '10.1016/j.cmi.2019.01.005',
    verdict: 'noEffect',
  },
  bode2010: {
    cite: 'Bode et al. N Engl J Med 2010',
    pmid: '20054045',
    doi: '10.1056/NEJMoa0808939',
    verdict: 'supports',
  },
  tang2020: {
    cite: 'Tang et al. Ann Clin Microbiol Antimicrob 2020',
    pmid: '32731866',
    doi: '10.1186/s12941-020-00376-w',
    verdict: 'supports',
  },
  slayton2015: {
    cite: 'Slayton et al. MMWR 2015',
    pmid: '26247436',
    verdict: 'supports',
  },
} as const satisfies Record<string, Study>;
export type StudyId = keyof typeof STUDIES;

interface Cited {
  study: StudyId;
  /** Microorganismos de la misión en los que viene a cuento; sin lista, en todos. */
  only?: readonly PathogenId[];
}

const EVIDENCE: Record<CardId, readonly Cited[]> = {
  frontdoor: [
    { study: 'muller2015' },
    { study: 'wang2018' },
    { study: 'kim2012' },
    { study: 'cadnum2022' },
    { study: 'bello2005' },
  ],
  building: [
    { study: 'vonberg2006' },
    { study: 'eckmanns2006' },
    { study: 'stout2007' },
    { study: 'borella2000' },
  ],
  sterilization: [{ study: 'zaman2021' }, { study: 'dancer2012' }, { study: 'rutala2023' }],
  handHygiene: [
    { study: 'oughton2009', only: ['cdiff'] },
    { study: 'pittet2000' },
    { study: 'grayson2018', only: ['mrsa', 'staph'] },
  ],
  audit: [{ study: 'ivers2026' }, { study: 'fuller2012' }, { study: 'srigley2014' }],
  contactPrecautions: [
    { study: 'ohara2021', only: ['kpc'] },
    { study: 'tomczyk2019', only: ['kpc'] },
    { study: 'longtin2016', only: ['cdiff'] },
    { study: 'stiefel2011', only: ['mrsa', 'staph'] },
    { study: 'harris2013', only: ['kpc', 'mrsa', 'staph'] },
  ],
  isolation: [
    { study: 'schwaber2011', only: ['kpc'] },
    { study: 'cepeda2005', only: ['mrsa', 'staph'] },
    { study: 'abad2010' },
  ],
  screening: [
    { study: 'hayden2015', only: ['kpc'] },
    { study: 'robicsek2008', only: ['mrsa'] },
    { study: 'harbarth2008', only: ['mrsa', 'staph'] },
    { study: 'longtin2016', only: ['cdiff'] },
    { study: 'woelber2016', only: ['staph'] },
  ],
  environment: [
    { study: 'mitchell2015' },
    { study: 'mathers2018', only: ['kpc'] },
    { study: 'anderson2017', only: ['mrsa', 'cdiff'] },
    { study: 'mitchell2019', only: ['mrsa', 'cdiff', 'staph'] },
  ],
  stewardship: [{ study: 'feazel2014', only: ['cdiff'] }, { study: 'baur2017' }],
  bundles: [{ study: 'pronovost2006' }, { study: 'schweizer2015', only: ['staph'] }],
  lines: [
    { study: 'mermel2017' },
    { study: 'saliba2018' },
    { study: 'mestre2013' },
    { study: 'rickard2012' },
  ],
  bacteremia: [
    { study: 'lopezCortes2013' },
    { study: 'fowler2005' },
    { study: 'mcdanel2015' },
    { study: 'tong2025' },
  ],
  admissions: [{ study: 'hansen2007' }, { study: 'otter2017', only: ['kpc'] }],
  investigation: [
    { study: 'snitkin2012', only: ['kpc'] },
    { study: 'price2014', only: ['mrsa', 'staph'] },
    { study: 'eyre2013', only: ['cdiff'] },
  ],
  decolonization: [
    { study: 'tacconelli2019', only: ['kpc'] },
    { study: 'huang2013', only: ['mrsa'] },
    { study: 'huang2019', only: ['mrsa'] },
    { study: 'bode2010', only: ['staph'] },
    { study: 'tang2020', only: ['staph'] },
  ],
  communication: [{ study: 'slayton2015' }],
};

/** Medidas que existen en el escenario: ni vías donde no hay vías, ni descolonización donde no hace nada. */
export function cardsFor(scenario: ScenarioDef): CardId[] {
  return CARD_IDS.filter((id) => {
    if (id === 'lines' || id === 'bacteremia') return scenario.lines !== undefined;
    if (id === 'decolonization') return scenario.pathogens[0]!.decolonization.successProb > 0;
    if (id === 'sterilization') return scenario.sterilization !== undefined;
    if (id === 'building') return scenario.air !== undefined;
    if (id === 'frontdoor') return scenario.emergency !== undefined;
    return true;
  });
}

/** Estudios de una medida que vienen a cuento con el microorganismo de la misión. */
export function studiesFor(card: CardId, pathogen: PathogenId): StudyId[] {
  return EVIDENCE[card].filter((c) => !c.only || c.only.includes(pathogen)).map((c) => c.study);
}

export function studyUrl(id: StudyId): string {
  const s: Study = STUDIES[id];
  return s.doi ? `https://doi.org/${s.doi}` : `https://pubmed.ncbi.nlm.nih.gov/${s.pmid}/`;
}
