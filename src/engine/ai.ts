import { BattleUnit, StrategySkill, TerrainType, WeatherType } from '../types/game';
import { UNIT_CLASSES } from '../data/classes';
import { STRATEGY_MAP } from '../data/skills';
import { TERRAIN_DATA } from './terrain';
import {
  calculateAttackForecast,
  calculateStrategyForecast,
  computeUnitStats,
  hasStatus,
} from './combat';
import { spares } from './hostages';
import {
  computeReachableTiles,
  getAttackableTiles,
  getStrategyRangeTiles,
  GridPoint,
  isHostile,
  manhattan,
  reconstructPath,
} from './pathfinding';

export interface AIDecision {
  moveTo: GridPoint;
  action:
    | { type: 'wait' }
    | { type: 'attack'; targetUid: string }
    | { type: 'strategy'; skillId: string; targetX: number; targetY: number };
}

export function decideUnitAI(
  unit: BattleUnit,
  units: BattleUnit[],
  grid: TerrainType[][],
  weather: WeatherType,
): AIDecision {
  if (hasStatus(unit, 'confused')) {
    return { moveTo: { x: unit.x, y: unit.y }, action: { type: 'wait' } };
  }

  const height = grid.length;
  const width = grid[0].length;
  const cls = UNIT_CLASSES[unit.classId];
  const stats = computeUnitStats(unit, grid[unit.y][unit.x]);
  const reachable = computeReachableTiles(unit, stats.move, grid, units);

  const candidates: GridPoint[] = [];
  if (unit.aiMode === 'guard') {
    candidates.push({ x: unit.x, y: unit.y });
  } else {
    for (const k of reachable.keys()) {
      const [sx, sy] = k.split(',').map(Number);
      candidates.push({ x: sx, y: sy });
    }
  }

  const enemies = units.filter((u) => u.alive && !u.disguised && !spares(unit, u) && isHostile(unit.faction, u.faction));
  const allies = units.filter((u) => u.alive && !isHostile(unit.faction, u.faction));
  if (enemies.length === 0) {
    return { moveTo: { x: unit.x, y: unit.y }, action: { type: 'wait' } };
  }

  const enemyByCell = new Map<number, BattleUnit>();
  for (const e of enemies) enemyByCell.set(e.y * width + e.x, e);
  const allyByCell = new Map<number, BattleUnit>();
  for (const a of allies) allyByCell.set(a.y * width + a.x, a);

  // Under orders to be somewhere: go round whoever is in the way if possible, else up to them
  if (unit.goal && manhattan(unit, unit.goal) > (unit.isBoss || unit.fleeing ? 0 : 2)) {
    const goalKey = `${unit.goal.x},${unit.goal.y}`;
    const around = computeReachableTiles(unit, 98, grid, enemies); // comrades can be ridden past
    const routes = around.has(goalKey) ? around : computeReachableTiles(unit, 98, grid, []);
    const route = routes.has(goalKey) ? reconstructPath(routes, unit.goal.x, unit.goal.y) : [];
    const moveTo = route.reverse().find((p) => reachable.has(`${p.x},${p.y}`)) ?? { x: unit.x, y: unit.y };
    const ghost = { ...unit, ...moveTo };
    const damage = (e: BattleUnit) => calculateAttackForecast(ghost, e, grid).attackerDamage;
    const [target] = getAttackableTiles(moveTo.x, moveTo.y, cls.attackPattern, width, height)
      .map((t) => enemyByCell.get(t.y * width + t.x))
      .filter((e): e is BattleUnit => Boolean(e))
      .sort((a, b) => damage(b) - damage(a));
    return { moveTo, action: target ? { type: 'attack', targetUid: target.uid } : { type: 'wait' } };
  }

  // Bosses & defensive units stay close unless an enemy is in engagement distance
  const nearestDist = Math.min(...enemies.map((e) => manhattan(unit, e)));
  if (unit.aiMode === 'defensive' && nearestDist > stats.move + 3) {
    return { moveTo: { x: unit.x, y: unit.y }, action: { type: 'wait' } };
  }

  let bestScore = -1e9;
  let bestDecision: AIDecision = { moveTo: { x: unit.x, y: unit.y }, action: { type: 'wait' } };

  const availableSkills: StrategySkill[] = cls.skills
    .map((id) => STRATEGY_MAP[id])
    .filter((s): s is StrategySkill => Boolean(s && unit.level >= s.minLevel && unit.mp >= s.mpCost));

  for (const pos of candidates) {
    const terrain = TERRAIN_DATA[grid[pos.y][pos.x]];
    const terrainScore = terrain.defBonus * 0.35 + terrain.healPercent * 0.6;
    const ghostUnit: BattleUnit = { ...unit, x: pos.x, y: pos.y };

    // 1. Evaluate physical attacks
    const atkTiles = getAttackableTiles(pos.x, pos.y, cls.attackPattern, width, height);
    for (const t of atkTiles) {
      const target = enemyByCell.get(t.y * width + t.x);
      if (!target) continue;
      const fc = calculateAttackForecast(ghostUnit, target, grid);
      const totalDmg = fc.attackerDamage * (fc.attackerDouble ? 1.85 : 1);
      const killBonus = totalDmg >= target.hp ? 90 : 0;
      const essentialBonus = target.isEssential ? 18 : 0;
      const counterPenalty = fc.canCounter && totalDmg < target.hp ? fc.defenderDamage * 0.55 : 0;
      const score = totalDmg * 1.3 + killBonus + essentialBonus - counterPenalty + terrainScore;
      if (score > bestScore) {
        bestScore = score;
        bestDecision = { moveTo: pos, action: { type: 'attack', targetUid: target.uid } };
      }
    }

    // 2. Evaluate strategy skills
    for (const skill of availableSkills) {
      const rangeTiles = getStrategyRangeTiles(
        pos.x,
        pos.y,
        skill.range,
        width,
        height,
        skill.targetFaction === 'ally',
      );
      for (const t of rangeTiles) {
        const cellKey = t.y * width + t.x;
        if (skill.targetFaction === 'ally' && skill.effectType === 'heal') {
          const ally = allyByCell.get(cellKey);
          if (!ally || ally.hp >= ally.maxHp * 0.65) continue;
          const fc = calculateStrategyForecast(ghostUnit, skill, ally, grid, weather);
          if (!fc.terrainAllowed) continue;
          const urgency = (1 - ally.hp / ally.maxHp) * 110;
          const score = urgency + Math.min(fc.value, ally.maxHp - ally.hp) * 0.8 + terrainScore;
          if (score > bestScore) {
            bestScore = score;
            bestDecision = {
              moveTo: pos,
              action: { type: 'strategy', skillId: skill.id, targetX: ally.x, targetY: ally.y },
            };
          }
        } else if (skill.targetFaction === 'enemy') {
          const target = enemyByCell.get(cellKey);
          if (!target) continue;
          const fc = calculateStrategyForecast(ghostUnit, skill, target, grid, weather);
          if (!fc.terrainAllowed) continue;
          let score = terrainScore;
          if (skill.effectType === 'damage') {
            const killBonus = fc.value >= target.hp ? 95 : 0;
            score += fc.value * 1.35 + killBonus + (target.isEssential ? 15 : 0);
          } else if (skill.effectType === 'debuff_confuse' && !hasStatus(target, 'confused')) {
            score += 48 + (target.level * 2);
          } else {
            continue;
          }
          if (score > bestScore) {
            bestScore = score;
            bestDecision = {
              moveTo: pos,
              action: { type: 'strategy', skillId: skill.id, targetX: target.x, targetY: target.y },
            };
          }
        }
      }
    }
  }

  // If no offensive/heal action found, march toward nearest enemy (unless boss/guard)
  if (bestDecision.action.type === 'wait' && unit.aiMode !== 'guard' && unit.aiMode !== 'boss') {
    // Follow the shortest walkable route, so cliffs and walls are walked around rather than walked into
    const routes = computeReachableTiles(unit, 98, grid, []);
    const cost = (e: GridPoint) => routes.get(`${e.x},${e.y}`)?.cost ?? Infinity;
    const goal = enemies.reduce((a, b) => (cost(b) < cost(a) ? b : a));
    const route = cost(goal) < Infinity ? reconstructPath(routes, goal.x, goal.y) : [];
    const bestPos = route.reverse().find((p) => reachable.has(`${p.x},${p.y}`)) ?? { x: unit.x, y: unit.y };
    bestDecision = { moveTo: bestPos, action: { type: 'wait' } };
  }

  return bestDecision;
}
