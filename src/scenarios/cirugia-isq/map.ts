import { buildWardMap } from '../shared/ward-map';

// Planta de cirugía de 26 camas: 12 en habitaciones dobles arriba; abajo dos salas de 4 camas, 2 dobles y
// 2 habitaciones individuales de aislamiento y los 2 quirófanos.
export const cirugiaMap = buildWardMap({
  top: ['double', 'double', 'double', 'double', 'double', 'double', 'support'],
  bottom: ['bay4', 'bay4', 'double', 'double', 'singles', 'or', 'or'],
});
