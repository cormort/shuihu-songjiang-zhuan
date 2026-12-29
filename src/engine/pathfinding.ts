import { AttackPattern, BattleUnit, StrategySkill, TerrainType } from '../types/game';
import { TERRAIN_DATA } from './terrain';

export interface GridPoint {
  x: number;
  y: number;
}

export function manhattan(a: GridPoint, b: GridPoint): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

export function isHostile(a: BattleUnit['faction'], b: BattleUnit['faction']): boolean {
  if (a === 'enemy') return b !== 'enemy';
  return b === 'enemy';
}

/** Whether one is in the other's way; a man in disguise or left alone is not. */
const blocks = (a: BattleUnit, b: BattleUnit) => isHostile(a.faction, b.faction) && !a.disguised && !b.disguised && !a.spared && !b.spared;

export function getUnitAt(units: BattleUnit[], x: number, y: number): BattleUnit | undefined {
  return units.find((u) => u.alive && u.x === x && u.y === y);
}

export interface ReachableNode {
  cost: number;
  parent: GridPoint | null;
}

/**
 * Keeps the unpruned Dijkstra parent map (including pass-through ally tiles) for each
 * returned reachable-tile map so `reconstructPath()` never truncates paths that cross allies.
 */
const FULL_PATH_NODES = new WeakMap<Map<string, ReachableNode>, Map<string, ReachableNode>>();

const DIRS: readonly { dx: number; dy: number }[] = [
  { dx: 0, dy: -1 },
  { dx: 0, dy: 1 },
  { dx: -1, dy: 0 },
  { dx: 1, dy: 0 },
];

/**
 * Computes all reachable tiles for a unit using Dijkstra with classic SRPG ZOC:
 * - Can pass through allies, cannot stop on occupied tiles.
 * - Cannot pass through enemies.
 * - Entering a tile adjacent to an enemy consumes remaining movement (ZOC) unless starting adjacent.
 */
export function computeReachableTiles(
  unit: BattleUnit,
  moveRange: number,
  grid: TerrainType[][],
  units: BattleUnit[],
): Map<string, ReachableNode> {
  const height = grid.length;
  const width = grid[0].length;
  const total = width * height;
  const startIdx = unit.y * width + unit.x;

  // Spatial lookup table for O(1) occupancy and ZOC checks
  const unitGrid = new Array<BattleUnit | undefined>(total);
  for (let i = 0; i < units.length; i++) {
    const u = units[i];
    if (u.alive && u.x >= 0 && u.y >= 0 && u.x < width && u.y < height) {
      unitGrid[u.y * width + u.x] = u;
    }
  }

  const bestCost = new Float64Array(total);
  bestCost.fill(Infinity);
  const parentIdx = new Int32Array(total);
  parentIdx.fill(-1);

  bestCost[startIdx] = 0;

  // Tiles in the order first reached. The AI takes the first of equally good tiles, so this order
  // is part of the game's balance: near tiles must come before far ones.
  const found: number[] = [startIdx];
  // One first-in-first-out queue per cost (all step costs are whole numbers)
  const queues: number[][] = [[startIdx]];

  const hasAdjacentEnemy = (x: number, y: number): boolean => {
    for (let i = 0; i < 4; i++) {
      const nx = x + DIRS[i].dx;
      const ny = y + DIRS[i].dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      const occupant = unitGrid[ny * width + nx];
      if (occupant && blocks(unit, occupant)) return true;
    }
    return false;
  };

  for (let curCost = 0; curCost < queues.length; curCost++) for (const curIdx of queues[curCost] ?? []) {
    if (curCost > bestCost[curIdx]) continue;

    const cx = curIdx % width;
    const cy = (curIdx - cx) / width;

    // ZOC check: if we moved onto a tile adjacent to an enemy, stop expanding from it
    if (curIdx !== startIdx && hasAdjacentEnemy(cx, cy)) {
      continue;
    }

    for (let i = 0; i < 4; i++) {
      const nx = cx + DIRS[i].dx;
      const ny = cy + DIRS[i].dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;

      const terrain = TERRAIN_DATA[grid[ny][nx]];
      const swims = unit.afloat && terrain.type === 'water';
      if (!terrain.passable && !swims) continue;

      const nIdx = ny * width + nx;
      const occupant = unitGrid[nIdx];
      if (occupant && blocks(unit, occupant)) continue;

      const stepCost = swims ? (unit.isBoss ? 2 : 1) : (terrain.moveCost[unit.classId] ?? 1); // a rowing boat is slower than a swimmer
      if (stepCost >= 99) continue;

      const newCost = curCost + stepCost;
      if (newCost > moveRange) continue;

      if (newCost < bestCost[nIdx]) {
        if (bestCost[nIdx] === Infinity) found.push(nIdx);
        bestCost[nIdx] = newCost;
        parentIdx[nIdx] = curIdx;
        (queues[newCost] ??= []).push(nIdx);
      }
    }
  }

  const allNodes = new Map<string, ReachableNode>();
  const stoppable = new Map<string, ReachableNode>();

  for (const idx of found) {
    const cost = bestCost[idx];
    const x = idx % width;
    const y = (idx - x) / width;
    const pIdx = parentIdx[idx];
    const parent: GridPoint | null =
      pIdx >= 0 ? { x: pIdx % width, y: Math.floor(pIdx / width) } : null;
    const k = `${x},${y}`;
    const node: ReachableNode = { cost, parent };
    allNodes.set(k, node);

    const occupant = unitGrid[idx];
    if (!occupant || occupant.uid === unit.uid) {
      stoppable.set(k, node);
    }
  }

  FULL_PATH_NODES.set(stoppable, allNodes);
  return stoppable;
}

export function reconstructPath(
  reachable: Map<string, ReachableNode>,
  targetX: number,
  targetY: number,
): GridPoint[] {
  const nodes = FULL_PATH_NODES.get(reachable) ?? reachable;
  const path: GridPoint[] = [];
  let cur: GridPoint | null = { x: targetX, y: targetY };
  let guard = nodes.size + 2;
  while (cur && guard-- > 0) {
    path.push(cur);
    const entry = nodes.get(`${cur.x},${cur.y}`);
    cur = entry ? entry.parent : null;
  }
  path.reverse();
  return path;
}

const CROSS_OFFSETS: readonly GridPoint[] = [
  { x: 0, y: -1 },
  { x: 0, y: 1 },
  { x: -1, y: 0 },
  { x: 1, y: 0 },
];

const EIGHT_OFFSETS: readonly GridPoint[] = [
  ...CROSS_OFFSETS,
  { x: -1, y: -1 },
  { x: 1, y: -1 },
  { x: -1, y: 1 },
  { x: 1, y: 1 },
];

const LONG_SPEAR_OFFSETS: readonly GridPoint[] = [
  ...CROSS_OFFSETS,
  { x: 0, y: -2 },
  { x: 0, y: 2 },
  { x: -2, y: 0 },
  { x: 2, y: 0 },
];

const ARCHER_OFFSETS: readonly GridPoint[] = (() => {
  // Classic Cao Cao Zhuan bowman diamond (distance 2..3, not adjacent)
  const pts: GridPoint[] = [];
  for (let dy = -3; dy <= 3; dy++) {
    for (let dx = -3; dx <= 3; dx++) {
      const dist = Math.abs(dx) + Math.abs(dy);
      if (dist >= 2 && dist <= 3) {
        pts.push({ x: dx, y: dy });
      }
    }
  }
  return pts;
})();

export function getAttackOffsets(pattern: AttackPattern): readonly GridPoint[] {
  switch (pattern) {
    case 'cross':
      return CROSS_OFFSETS;
    case 'eight':
      return EIGHT_OFFSETS;
    case 'long_spear':
      return LONG_SPEAR_OFFSETS;
    case 'archer':
      return ARCHER_OFFSETS;
  }
}

export function getAttackableTiles(
  originX: number,
  originY: number,
  pattern: AttackPattern,
  width: number,
  height: number,
): GridPoint[] {
  const offsets = getAttackOffsets(pattern);
  const res: GridPoint[] = [];
  for (let i = 0; i < offsets.length; i++) {
    const x = originX + offsets[i].x;
    const y = originY + offsets[i].y;
    if (x >= 0 && y >= 0 && x < width && y < height) {
      res.push({ x, y });
    }
  }
  return res;
}

export function isInAttackPattern(
  attackerX: number,
  attackerY: number,
  targetX: number,
  targetY: number,
  pattern: AttackPattern,
): boolean {
  const dx = Math.abs(targetX - attackerX);
  const dy = Math.abs(targetY - attackerY);
  const dist = dx + dy;
  switch (pattern) {
    case 'cross':
      return dist === 1;
    case 'eight':
      return dist > 0 && dx <= 1 && dy <= 1;
    case 'long_spear':
      return (dx === 0 && (dy === 1 || dy === 2)) || (dy === 0 && (dx === 1 || dx === 2));
    case 'archer':
      return dist >= 2 && dist <= 3;
  }
}

export function getStrategyRangeTiles(
  originX: number,
  originY: number,
  range: number,
  width: number,
  height: number,
  includeSelf = false,
): GridPoint[] {
  const pts: GridPoint[] = [];
  for (let dy = -range; dy <= range; dy++) {
    for (let dx = -range; dx <= range; dx++) {
      const dist = Math.abs(dx) + Math.abs(dy);
      if (dist <= range && (includeSelf || dist > 0)) {
        const x = originX + dx;
        const y = originY + dy;
        if (x >= 0 && y >= 0 && x < width && y < height) {
          pts.push({ x, y });
        }
      }
    }
  }
  return pts;
}

export function getStrategyAoeTiles(
  centerX: number,
  centerY: number,
  aoe: StrategySkill['aoe'],
  width: number,
  height: number,
): GridPoint[] {
  const offsets: GridPoint[] = [{ x: 0, y: 0 }];
  if (aoe === 'cross') {
    offsets.push({ x: 0, y: -1 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 1, y: 0 });
  } else if (aoe === 'square') {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx !== 0 || dy !== 0) offsets.push({ x: dx, y: dy });
      }
    }
  }
  return offsets
    .map((o) => ({ x: centerX + o.x, y: centerY + o.y }))
    .filter((p) => p.x >= 0 && p.y >= 0 && p.x < width && p.y < height);
}
