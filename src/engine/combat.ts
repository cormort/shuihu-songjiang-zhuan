import {
  AttackForecast,
  BattleUnit,
  ComputedStats,
  EquipmentSpecial,
  OwnedEquipment,
  StrategyForecast,
  StrategySkill,
  TerrainType,
  WeatherType,
} from '../types/game';
import { UNIT_CLASSES } from '../data/classes';
import { EQUIPMENT_MAP } from '../data/items';
import { TERRAIN_DATA } from './terrain';
import { isInAttackPattern } from './pathfinding';

export function getEquipmentBonus(eq: OwnedEquipment | null) {
  if (!eq) return { atk: 0, def: 0, spirit: 0, hp: 0, mp: 0, special: 'none' as EquipmentSpecial };
  const tpl = EQUIPMENT_MAP[eq.templateId];
  if (!tpl) return { atk: 0, def: 0, spirit: 0, hp: 0, mp: 0, special: 'none' as EquipmentSpecial };
  const lvOffset = Math.max(0, eq.level - 1);
  return {
    atk: tpl.baseAtk + tpl.atkPerLv * lvOffset,
    def: tpl.baseDef + tpl.defPerLv * lvOffset,
    spirit: tpl.baseSpirit + tpl.spiritPerLv * lvOffset,
    hp: tpl.baseHp,
    mp: tpl.baseMp,
    special: tpl.special,
  };
}

export function unitHasSpecial(unit: BattleUnit, special: EquipmentSpecial): boolean {
  return (
    getEquipmentBonus(unit.weapon).special === special ||
    getEquipmentBonus(unit.armor).special === special ||
    getEquipmentBonus(unit.accessory).special === special
  );
}

export function hasStatus(unit: BattleUnit, type: BattleUnit['statuses'][number]['type']): boolean {
  return unit.statuses.some((s) => s.type === type && s.turns > 0);
}

export function computeUnitMaxHpMp(
  baseHp: number,
  baseMp: number,
  classId: BattleUnit['classId'],
  level: number,
  weapon: OwnedEquipment | null,
  armor: OwnedEquipment | null,
  accessory: OwnedEquipment | null,
): { maxHp: number; maxMp: number } {
  const cls = UNIT_CLASSES[classId];
  const lv = Math.max(1, level) - 1;
  const eqHp = getEquipmentBonus(weapon).hp + getEquipmentBonus(armor).hp + getEquipmentBonus(accessory).hp;
  const eqMp = getEquipmentBonus(weapon).mp + getEquipmentBonus(armor).mp + getEquipmentBonus(accessory).mp;
  return {
    maxHp: Math.round(baseHp + cls.hpGrowth * lv + eqHp),
    maxMp: Math.round(baseMp + cls.mpGrowth * lv + eqMp),
  };
}

export function computeUnitStats(
  unit: BattleUnit,
  terrainType: TerrainType = 'plain',
): ComputedStats {
  const cls = UNIT_CLASSES[unit.classId];
  const lv = Math.max(1, unit.level) - 1;
  const w = getEquipmentBonus(unit.weapon);
  const a = getEquipmentBonus(unit.armor);
  const acc = getEquipmentBonus(unit.accessory);

  const terrain = TERRAIN_DATA[terrainType];
  const terrainAdapt = terrain.adapt[unit.classId] ?? 100;
  const adaptMult = terrainAdapt / 100;

  let atk = Math.round((unit.baseStats.force * 0.65 + cls.atkGrowth * lv + 16 + w.atk + a.atk + acc.atk) * adaptMult);
  let def = Math.round((unit.baseStats.command * 0.55 + cls.defGrowth * lv + 12 + w.def + a.def + acc.def) * adaptMult);
  let spirit = Math.round((unit.baseStats.intellect * 0.72 + cls.spiritGrowth * lv + 14 + w.spirit + a.spirit + acc.spirit) * adaptMult);
  let agi = Math.round(unit.baseStats.agility * 0.65 + cls.agiGrowth * lv + 10);
  let luck = Math.round(unit.baseStats.luck * 0.65 + cls.luckGrowth * lv + 10);

  // Status modifiers (Cao Cao Zhuan classic +/-20%)
  if (hasStatus(unit, 'atkUp')) atk = Math.round(atk * 1.22);
  if (hasStatus(unit, 'defUp')) def = Math.round(def * 1.25);
  if (hasStatus(unit, 'defDown')) def = Math.round(def * 0.78);

  // Terrain defense bonus
  const terrainDefBonus = terrain.defBonus;
  def = Math.round(def * (1 + terrainDefBonus / 100));

  let move = cls.move;
  if (unitHasSpecial(unit, 'move_plus_1')) move += 1;
  if (hasStatus(unit, 'moveUp')) move += 2;

  return { atk, def, spirit, agi, luck, move, terrainAdapt, terrainDefBonus };
}

/** Class triangle / counter advantages inspired by Cao Cao Zhuan */
function getClassMatchupMultiplier(attackerClass: BattleUnit['classId'], defenderClass: BattleUnit['classId']): number {
  if (attackerClass === 'lancer' && defenderClass === 'cavalry') return 1.25;
  if (attackerClass === 'cavalry' && (defenderClass === 'archer' || defenderClass === 'strategist' || defenderClass === 'taoist')) return 1.2;
  if (attackerClass === 'archer' && (defenderClass === 'strategist' || defenderClass === 'taoist')) return 1.15;
  if (attackerClass === 'hero' && defenderClass === 'soldier') return 1.15;
  return 1.0;
}

export function calculatePhysicalDamage(
  attacker: BattleUnit,
  defender: BattleUnit,
  atkTerrain: TerrainType,
  defTerrain: TerrainType,
): { damage: number; hit: number; crit: number; doubleAttack: boolean } {
  const aStats = computeUnitStats(attacker, atkTerrain);
  const dStats = computeUnitStats(defender, defTerrain);

  const effectiveDef = unitHasSpecial(attacker, 'pierce_def') ? Math.round(dStats.def * 0.75) : dStats.def;
  const baseDiff = Math.max(8, aStats.atk - effectiveDef * 0.55);
  const levelDiff = Math.max(-6, Math.min(8, (attacker.level - defender.level) * 1.5));
  const matchup = getClassMatchupMultiplier(attacker.classId, defender.classId);

  const damage = Math.max(6, Math.round((baseDiff + levelDiff) * matchup * (defender.ward ?? 1) * (attacker.might ?? 1)));

  // Only the enemy knows the way through the sorcerer's mist
  const blinded = atkTerrain === 'mist' && attacker.faction !== 'enemy' ? 30 : 0;
  const hit = Math.max(60, Math.min(100, Math.round(88 + (aStats.agi - dStats.agi) * 0.6))) - blinded;
  let crit = Math.max(4, Math.min(55, Math.round(8 + (aStats.luck - dStats.luck) * 0.45)));
  if (unitHasSpecial(attacker, 'crit_boost')) crit = Math.min(65, crit + 16);

  const doubleAttack =
    unitHasSpecial(attacker, 'double_strike') || aStats.agi - dStats.agi >= 18;

  return { damage, hit, crit, doubleAttack };
}

export function calculateAttackForecast(
  attacker: BattleUnit,
  defender: BattleUnit,
  grid: TerrainType[][],
): AttackForecast {
  const atkTerrain = grid[attacker.y][attacker.x];
  const defTerrain = grid[defender.y][defender.x];
  const fwd = calculatePhysicalDamage(attacker, defender, atkTerrain, defTerrain);

  const defClass = UNIT_CLASSES[defender.classId];
  const inCounterRange = isInAttackPattern(defender.x, defender.y, attacker.x, attacker.y, defClass.attackPattern);
  const canCounter = inCounterRange && !hasStatus(defender, 'confused') && !attacker.disguised;

  let defenderDamage = 0;
  let defenderHit = 0;
  let defenderCrit = 0;

  if (canCounter) {
    const rev = calculatePhysicalDamage(defender, attacker, defTerrain, atkTerrain);
    const counterScale = unitHasSpecial(defender, 'counter_boost') ? 1.0 : 0.82;
    defenderDamage = Math.max(4, Math.round(rev.damage * counterScale));
    defenderHit = rev.hit;
    defenderCrit = rev.crit;
  }

  return {
    // Out of nowhere; only the leader is never quite off his guard
    attackerDamage: attacker.disguised && !defender.isBoss ? fwd.damage * 2 : fwd.damage,
    attackerHit: attacker.disguised ? 100 : fwd.hit,
    attackerCrit: fwd.crit,
    attackerDouble: fwd.doubleAttack,
    canCounter,
    defenderDamage,
    defenderHit,
    defenderCrit,
  };
}

export function calculateStrategyForecast(
  caster: BattleUnit,
  skill: StrategySkill,
  target: BattleUnit,
  grid: TerrainType[][],
  weather: WeatherType,
): StrategyForecast {
  const casterTerrain = grid[caster.y][caster.x];
  const targetTerrain = grid[target.y][target.x];
  const tInfo = TERRAIN_DATA[targetTerrain];

  // Terrain & Weather restrictions (classic Cao Cao Zhuan rules!)
  if (skill.element === 'fire') {
    if (weather === 'rain') {
      return { value: 0, hit: 0, weatherBonus: 0, terrainAllowed: false, reason: '豪雨天無法施放火計' };
    }
    if (!tInfo.fireAllowed) {
      return { value: 0, hit: 0, weatherBonus: 0, terrainAllowed: false, reason: '此地形無法施放火計' };
    }
  }
  if (skill.element === 'water') {
    if (!tInfo.waterAllowed && weather !== 'rain') {
      return { value: 0, hit: 0, weatherBonus: 0, terrainAllowed: false, reason: '需在水域、木橋或雨天施放水計' };
    }
  }
  if (skill.element === 'earth' && !tInfo.earthAllowed) {
    return { value: 0, hit: 0, weatherBonus: 0, terrainAllowed: false, reason: '城寨內無法施放落石' };
  }

  const cStats = computeUnitStats(caster, casterTerrain);
  const dStats = computeUnitStats(target, targetTerrain);

  let weatherBonus = 1.0;
  if (skill.element === 'fire' && weather === 'wind') weatherBonus = 1.25;
  if (skill.element === 'fire' && weather === 'clear') weatherBonus = 1.1;
  if (skill.element === 'water' && weather === 'rain') weatherBonus = 1.25;
  if (skill.element === 'wind' && weather === 'wind') weatherBonus = 1.2;
  if (skill.element === 'thunder' && (weather === 'rain' || weather === 'cloudy')) weatherBonus = 1.25;

  if (skill.element === 'fire' && unitHasSpecial(caster, 'fire_boost')) {
    weatherBonus += 0.2;
  }

  if (skill.effectType === 'heal') {
    const heal = Math.round(skill.power + cStats.spirit * 0.55);
    return { value: heal, hit: 100, weatherBonus: 1, terrainAllowed: true };
  }

  if (skill.effectType === 'buff_atk' || skill.effectType === 'buff_def' || skill.effectType === 'buff_move') {
    return { value: 0, hit: 100, weatherBonus: 1, terrainAllowed: true };
  }

  if (skill.effectType === 'debuff_confuse' || skill.effectType === 'debuff_def') {
    const hit = Math.max(45, Math.min(96, Math.round(76 + (cStats.spirit - dStats.spirit) * 0.6)));
    return { value: 0, hit, weatherBonus: 1, terrainAllowed: true };
  }

  // Offensive strategy damage
  const baseDmg = Math.max(12, skill.power + (cStats.spirit - dStats.spirit * 0.45) * 0.72);
  const damage = Math.max(10, Math.round(baseDmg * weatherBonus * (target.ward ?? 1)));
  const hit = Math.max(68, Math.min(99, Math.round(86 + (cStats.spirit - dStats.spirit) * 0.45)));

  return { value: damage, hit, weatherBonus, terrainAllowed: true };
}

export interface GainExpResult {
  expGained: number;
  leveledUp: boolean;
  newLevel: number;
  weaponLeveledUp: boolean;
  armorLeveledUp: boolean;
}

export function awardBattleExp(
  unit: BattleUnit,
  baseExp: number,
  weaponExpGain = 0,
  armorExpGain = 0,
): GainExpResult {
  const mult = unitHasSpecial(unit, 'exp_boost') ? 1.35 : 1.0;
  const expGained = Math.max(8, Math.round(baseExp * mult));
  unit.exp += expGained;

  let leveledUp = false;
  while (unit.exp >= 100 && unit.level < 30) {
    unit.exp -= 100;
    unit.level += 1;
    leveledUp = true;
    const cls = UNIT_CLASSES[unit.classId];
    unit.maxHp += cls.hpGrowth;
    unit.hp = Math.min(unit.maxHp, unit.hp + cls.hpGrowth + 10);
    unit.maxMp += cls.mpGrowth;
    unit.mp = Math.min(unit.maxMp, unit.mp + cls.mpGrowth + 5);
  }
  if (unit.level >= 30) unit.exp = 0;

  let weaponLeveledUp = false;
  if (unit.weapon && weaponExpGain > 0 && unit.weapon.level < 3) {
    unit.weapon.exp += weaponExpGain;
    while (unit.weapon.exp >= 100 && unit.weapon.level < 3) {
      unit.weapon.exp -= 100;
      unit.weapon.level += 1;
      weaponLeveledUp = true;
    }
    if (unit.weapon.level >= 3) unit.weapon.exp = 0;
  }

  let armorLeveledUp = false;
  if (unit.armor && armorExpGain > 0 && unit.armor.level < 3) {
    unit.armor.exp += armorExpGain;
    while (unit.armor.exp >= 100 && unit.armor.level < 3) {
      unit.armor.exp -= 100;
      unit.armor.level += 1;
      armorLeveledUp = true;
    }
    if (unit.armor.level >= 3) unit.armor.exp = 0;
  }

  return {
    expGained,
    leveledUp,
    newLevel: unit.level,
    weaponLeveledUp,
    armorLeveledUp,
  };
}
