// Personajes del escenario (originales). Los nombres y cargos están en los diccionarios de i18n
// (characters.<id>.name / .role); aquí solo va quién habla en cada evento.

export const CHARACTER_IDS = [
  'director',
  'surgeon',
  'supervisor',
  'journalist',
  'microbiologist',
  'mentor',
  'pharmacist',
  'chief',
] as const;
export type CharacterId = (typeof CHARACTER_IDS)[number];

/** Quién presenta cada evento del escenario. */
export const EVENT_SPEAKERS: Record<string, CharacterId> = {
  kpcTransfer: 'director',
  mrsaTransfer: 'supervisor',
  cdiffTransfer: 'microbiologist',
  abxPressure: 'director',
  externalAudit: 'director',
  prevalenceSurvey: 'microbiologist',
  fluWave: 'director',
  rubStockout: 'supervisor',
  newResident: 'supervisor',
  surgicalPressure: 'surgeon',
  journalist: 'journalist',
  erBedRequest: 'director',
  familyInfo: 'supervisor',
  dischargePressure: 'director',
  staffShortage: 'supervisor',
  proaRound: 'pharmacist',
  microbiologyCall: 'microbiologist',
  labOutage: 'microbiologist',
  infectionCommittee: 'director',
  skepticalChief: 'chief',
  redLine: 'mentor',
  feverCase: 'chief',
  echoRequest: 'microbiologist',
  weeklyMeeting: 'mentor',
  residentChampion: 'supervisor',
  residentCopied: 'supervisor',
  residentHurt: 'mentor',
  residenceCall: 'mentor',
  chiefAlly: 'chief',
  chiefSpreads: 'supervisor',
  buildingWorks: 'director',
  waterSample: 'microbiologist',
  airborneCase: 'chief',
};
