import { buildWardMap } from '../shared/ward-map';

// Unidad de geriatría de 24 camas: 6 habitaciones dobles arriba; abajo una sala de 4 camas, 2 habitaciones
// dobles, 4 habitaciones individuales (con aseo propio, clave frente a las esporas) y un almacén.
export const geriatriaMap = buildWardMap({
  top: ['double', 'double', 'double', 'double', 'double', 'double', 'support'],
  bottom: ['bay4', 'double', 'double', 'singles', 'singles', 'support', 'support'],
});
