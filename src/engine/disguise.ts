import { BattleUnit } from '../types/game';

/** At this much suspicion the enemy sees through every disguise. */
export const SUSPICION_LIMIT = 100;
/** It grows by this each turn anybody is still under cover, and by this for each watchman right beside one of them. */
const PER_TURN = 10;
const PER_WATCHMAN = 25;
/** One hero showing his hand casts doubt on the other. */
export const SUSPICION_ON_REVEAL = 30;

export const undercover = (units: BattleUnit[]) => units.filter((u) => u.alive && u.disguised);

/** How much the enemy's suspicion would grow if the turn ended with everybody where they stand. */
export function suspicionGrowth(units: BattleUnit[], watchmanId: string): number {
  const spies = undercover(units);
  if (spies.length === 0) return 0;
  const watched = spies.flatMap((s) =>
    units.filter((u) => u.alive && u.heroId === watchmanId && u.faction === 'enemy' && Math.max(Math.abs(u.x - s.x), Math.abs(u.y - s.y)) === 1),
  );
  return PER_TURN + PER_WATCHMAN * watched.length;
}
