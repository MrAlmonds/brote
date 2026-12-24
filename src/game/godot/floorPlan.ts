// Lo que Godot necesita para montar una planta antes de que haya partida: el plano, sin pacientes ni personal.

import { createGame, scenarios } from '../../scenarios';
import { levelOf } from '../logic/floors';
import { buildLayout } from '../logic/layout';
import { isLite } from './common';

export function floorPlan(scenarioId: string): object {
  const sim = createGame(scenarios[scenarioId]!, 1);
  const { map } = sim;
  return {
    type: 'prepare',
    unit: sim.focus,
    level: levelOf(sim.hospitalView(), sim.focus),
    lite: isLite(),
    tiles: map.tiles,
    rooms: map.rooms,
    layout: buildLayout(map).beds,
    beds: sim.getView().beds.map(({ id, air }) => ({ id, air })),
  };
}
