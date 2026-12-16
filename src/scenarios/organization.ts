import type { LabOpsDef, NotificationDef } from '../engine/types';

// Organización del hospital, común a todas las plantas: cómo trabaja el laboratorio y la notificación
// obligatoria de brotes. Son parámetros de diseño de juego salvo donde se indica.

export const labOps: LabOpsDef = {
  // REF_TODO: valor orientativo, verificar (cupo de frotis de cribado por cultivo que el laboratorio
  // siembra al día para una planta; con un cribado puntual de una planta grande, el resto espera)
  cultureCapacityPerDay: 10,
  // REF_TODO: valor orientativo, verificar (muchos laboratorios no leen los cultivos de vigilancia en fin
  // de semana; los clínicos urgentes, sí)
  weekendCultureReading: true,
  mondayReleaseHour: 14, // diseño de juego
};

export const notification: NotificationDef = {
  // REF_TODO: valor orientativo, verificar (la normativa de vigilancia exige comunicar los brotes de forma
  // urgente; falta confirmar la norma aplicable y el plazo exacto)
  deadlineHours: 48,
  overdue: { trust: 8, reputation: 6 }, // diseño de juego
  onTime: { trust: 2 }, // diseño de juego
};
