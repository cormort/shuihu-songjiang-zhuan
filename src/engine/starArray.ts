import { BattleUnit, StageConfig } from '../types/game';

/** The Liao formation: a sun eye and a moon eye rule in turn, three turns each, and both shield the commander. */
export function starArrayState(stage: StageConfig, units: BattleUnit[], turn: number) {
  if (!stage.starArray) return null;
  const holds = (uid: string) => units.some((u) => u.uid === uid && u.alive);
  const sun = holds(stage.starArray.sun.uid);
  const moon = holds(stage.starArray.moon.uid);
  const sunRules = Math.floor((turn - 1) / 3) % 2 === 0;
  return {
    sun,
    moon,
    sunRules,
    turnsLeft: 3 - ((turn - 1) % 3),
    /** Share of any damage that still reaches the commander. */
    ward: [1, 0.65, 0.3][Number(sun) + Number(moon)],
  };
}

/** Brings blessings and shield in line with the eyes still standing. Safe to call at any moment. */
export function applyStarArray(stage: StageConfig, units: BattleUnit[], turn: number) {
  const array = starArrayState(stage, units, turn);
  if (!array) return;
  const blessing = array.sunRules ? (array.sun ? 'atkUp' : null) : array.moon ? 'defUp' : null;
  for (const u of units) {
    if (u.faction !== 'enemy') continue;
    u.statuses = u.statuses.filter((s) => s.type !== 'atkUp' && s.type !== 'defUp');
    if (blessing) u.statuses.push({ type: blessing, turns: 2 }); // outlives the enemy's own turn start
    if (u.isBoss) u.ward = array.ward;
  }
}
