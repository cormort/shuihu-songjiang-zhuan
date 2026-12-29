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
): Map<string, { cost: number; parent: GridPoint | null }> {
  const height = grid.length;
  const width = grid[0].length;
  const key = (x: number, y: number) => `${x},${y}`;

  const best = new Map<string, { cost: number; parent: GridPoint | null }>();
  best.set(key(unit.x, unit.y), { cost: 0, parent: null });

  const queue: Array<{ x: number; y: number; cost: number }> = [{ x: unit.x, y: unit.y, cost: 0 }];
  const dirs = [
    { dx: 0, dy: -1 },
    { dx: 0, dy: 1 },
    { dx: -1, dy: 0 },
    { dx: 1, dy: 0 },
  ];

  const hasAdjacentEnemy = (x: number, y: number): boolean => {
    for (const d of dirs) {
      const occupant = getUnitAt(units, x + d.dx, y + d.dy);
      if (occupant && blocks(unit, occupant)) return true;
    }
    return false;
  };

  while (queue.length > 0) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift()!;
    const curKey = key(cur.x, cur.y);
    const curBest = best.get(curKey);
    if (!curBest || cur.cost > curBest.cost) continue;

    // ZOC check: if we moved onto a tile adjacent to an enemy, stop expanding from it
    if ((cur.x !== unit.x || cur.y !== unit.y) && hasAdjacentEnemy(cur.x, cur.y)) {
      continue;
    }

    for (const d of dirs) {
      const nx = cur.x + d.dx;
      const ny = cur.y + d.dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;

      const terrain = TERRAIN_DATA[grid[ny][nx]];
      const swims = unit.afloat && terrain.type === 'water';
      if (!terrain.passable && !swims) continue;

      const occupant = getUnitAt(units, nx, ny);
      if (occupant && blocks(unit, occupant)) continue;

      const stepCost = swims ? (unit.isBoss ? 2 : 1) : (terrain.moveCost[unit.classId] ?? 1); // a rowing boat is slower than a swimmer
      if (stepCost >= 99) continue;

      const newCost = cur.cost + stepCost;
      if (newCost > moveRange) continue;

      const nKey = key(nx, ny);
      const prev = best.get(nKey);
      if (!prev || newCost < prev.cost) {
        best.set(nKey, { cost: newCost, parent: { x: cur.x, y: cur.y } });
        queue.push({ x: nx, y: ny, cost: newCost });
      }
    }
  }

  // Remove tiles occupied by friendly units (except self) so unit cannot end turn on top of ally
  for (const u of units) {
    if (u.alive && u.uid !== unit.uid) {
      best.delete(key(u.x, u.y));
    }
  }

  return best;
}

export function reconstructPath(
  reachable: Map<string, { cost: number; parent: GridPoint | null }>,
  targetX: number,
  targetY: number,
): GridPoint[] {
  const path: GridPoint[] = [];
  let cur: GridPoint | null = { x: targetX, y: targetY };
  while (cur) {
    path.push(cur);
    const entry = reachable.get(`${cur.x},${cur.y}`);
    cur = entry ? entry.parent : null;
  }
  path.reverse();
  return path;
}

export function getAttackOffsets(pattern: AttackPattern): GridPoint[] {
  switch (pattern) {
    case 'cross':
      return [
        { x: 0, y: -1 },
        { x: 0, y: 1 },
        { x: -1, y: 0 },
        { x: 1, y: 0 },
      ];
    case 'eight':
      return [
        { x: 0, y: -1 },
        { x: 0, y: 1 },
        { x: -1, y: 0 },
        { x: 1, y: 0 },
        { x: -1, y: -1 },
        { x: 1, y: -1 },
        { x: -1, y: 1 },
        { x: 1, y: 1 },
      ];
    case 'long_spear':
      return [
        { x: 0, y: -1 },
        { x: 0, y: 1 },
        { x: -1, y: 0 },
        { x: 1, y: 0 },
        { x: 0, y: -2 },
        { x: 0, y: 2 },
        { x: -2, y: 0 },
        { x: 2, y: 0 },
      ];
    case 'archer': {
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
    }
  }
}

export function getAttackableTiles(
  originX: number,
  originY: number,
  pattern: AttackPattern,
  width: number,
  height: number,
): GridPoint[] {
  return getAttackOffsets(pattern)
    .map((o) => ({ x: originX + o.x, y: originY + o.y }))
    .filter((p) => p.x >= 0 && p.y >= 0 && p.x < width && p.y < height);
}

export function isInAttackPattern(
  attackerX: number,
  attackerY: number,
  targetX: number,
  targetY: number,
  pattern: AttackPattern,
): boolean {
  const dx = targetX - attackerX;
  const dy = targetY - attackerY;
  return getAttackOffsets(pattern).some((o) => o.x === dx && o.y === dy);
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
