import { buildWardMap } from '../shared/ward-map';

// Planta de medicina de 30 camas: 6 habitaciones dobles arriba, y abajo 2 salas de 4 camas, 4 habitaciones
// dobles y 2 habitaciones individuales de aislamiento.
export const medicinaMap = buildWardMap({
  top: ['double', 'double', 'double', 'double', 'double', 'double', 'support'],
  bottom: ['bay4', 'bay4', 'double', 'double', 'double', 'double', 'singles'],
});
