import { BattleUnit, StageConfig } from '../types/game';
import { GridPoint, manhattan } from './pathfinding';

export const HOSTAGE = 'enemy_baiguan';
/** What gets through to a captor with a hostage to hide behind, and what each hostage not brought to safety takes off a blow at the boss. */
const BEHIND_HOSTAGE = 0.5;
const PER_HOSTAGE = 0.1;

export const isHostage = (u: BattleUnit) => u.alive && u.heroId === HOSTAGE;

/** The enemy leaves these alone, except whoever was sent to where they stand. */
export const spares = (unit: BattleUnit, target: BattleUnit) =>
  Boolean(unit.faction === 'enemy' && target.spared && !(unit.goal && manhattan(unit.goal, target) <= 2));

export const hostageBeside = (units: BattleUnit[], at: GridPoint) => units.find((u) => isHostage(u) && manhattan(u, at) === 1);

/** A hostage who dies was not brought to safety, so the boss keeps his cover. */
export function applyHostages(stage: StageConfig, units: BattleUnit[], rescued: number): void {
  if (!stage.hostages) return;
  const total = units.filter((u) => u.heroId === HOSTAGE).length;
  for (const u of units) {
    if (u.isBoss) u.ward = 1 - PER_HOSTAGE * (total - rescued);
    else if (u.heroId === stage.hostages.captor) u.ward = hostageBeside(units, u) ? BEHIND_HOSTAGE : 1;
  }
}
