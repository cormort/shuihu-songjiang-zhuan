import { BattleUnit, TerrainType } from '../types/game';
import { GridPoint, manhattan } from './pathfinding';

const COVER: TerrainType[] = ['wall', 'village', 'forest', 'mountain', 'castle', 'barrier'];
const RANGE = 11;

/** Whether something between the bowman and this tile, or on it, stops his arrow. He shoots over whatever is next to him. */
export function inCover(from: GridPoint, to: GridPoint, grid: TerrainType[][]): boolean {
  const steps = Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y));
  for (let i = 2; i <= steps; i++) {
    const x = Math.round(from.x + ((to.x - from.x) * i) / steps);
    const y = Math.round(from.y + ((to.y - from.y) * i) / steps);
    if (COVER.includes(grid[y][x])) return true;
  }
  return false;
}

/** The hero he aims at this turn: the nearest one standing in the open. */
export function pickMark(bowman: BattleUnit, units: BattleUnit[], grid: TerrainType[][]): BattleUnit | undefined {
  return units
    .filter((u) => u.alive && u.faction === 'player' && manhattan(bowman, u) <= RANGE && !inCover(bowman, u, grid))
    .sort((a, b) => manhattan(bowman, a) - manhattan(bowman, b))[0];
}
