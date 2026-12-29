import { ArmyMood, BattleUnit, StageConfig } from '../types/game';

/** What the fall of one soldier, or his changing sides, costs the enemy's morale. */
export const MORALE_PER_LOSS = 4;
export const MORALE_PER_DEFECTOR = 2;
/** What the commander wins back every third turn while his banner flies. */
export const MORALE_RALLY = 12;
/** Below the first the enemy strikes weaker; below the second his wounded change sides. */
export const MORALE_SHAKEN = 60;
export const MORALE_BREAKING = 30;
/** Here the commander gives the battle up and runs. */
export const MORALE_ROUT = 25;

/** Share of a blow that reaches the commander: his bodyguard stands by him for as long as the army does. */
const bodyguard = (morale: number) => (morale >= MORALE_SHAKEN ? 0.15 : morale >= MORALE_BREAKING ? 0.35 : 1);

/** How many other heroes of the list stand right around this one, corners included. */
export function comradesBeside(unit: BattleUnit, units: BattleUnit[], heroIds: string[]): number {
  return units.filter(
    (u) => u.alive && u !== unit && u.faction === unit.faction && heroIds.includes(u.heroId) && Math.max(Math.abs(u.x - unit.x), Math.abs(u.y - unit.y)) === 1,
  ).length;
}

/** Brings everybody's striking power in line with the enemy's morale and where the sworn comrades stand. */
export function applyMorale(stage: StageConfig, units: BattleUnit[], morale: number, mood?: ArmyMood) {
  if (!stage.morale) return;
  const { comrades } = stage.morale;
  for (const u of units) {
    if (u.isBoss) u.ward = bodyguard(morale);
    if (u.faction === 'enemy') u.might = (morale < MORALE_SHAKEN ? 0.8 : 1) * (mood?.might ?? 1);
    else u.might = comrades.includes(u.heroId) ? 1 + 0.08 * comradesBeside(u, units, comrades) : 1;
  }
}

/** Enemies ready to change sides: the worst wounded first, never the commander. */
export function waverers(units: BattleUnit[], max: number, ratio = 0.5): BattleUnit[] {
  return units
    .filter((u) => u.alive && u.faction === 'enemy' && !u.isBoss && u.hp <= u.maxHp * ratio)
    .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)
    .slice(0, max);
}

export function defect(unit: BattleUnit) {
  unit.faction = 'ally';
  unit.aiMode = 'aggressive';
  unit.statuses = [];
  unit.hp = Math.min(unit.maxHp, unit.hp + Math.round(unit.maxHp * 0.25));
}
