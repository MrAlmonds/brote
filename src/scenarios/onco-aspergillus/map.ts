import { buildWardMap } from '../shared/ward-map';

// Planta de oncohematología de 16 camas: arriba, seis habitaciones individuales con ambiente protegido
// (presión positiva y filtro HEPA) y el almacén; abajo, dos dobles, dos habitaciones de aislamiento y la
// sala de cuatro camas del hospital de día. El ambiente protegido es para el paciente neutropénico: no
// protege de nada que vaya por contacto.
export const oncoMap = buildWardMap({
  top: ['protected', 'protected', 'protected', 'support'],
  bottom: ['double', 'double', 'singles', 'bay4'],
});
