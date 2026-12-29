import { BattleUnit, CampaignState, OwnedEquipment, RosterHero } from '../types/game';
import { HERO_MAP } from '../data/heroes';
import { EQUIPMENT_MAP } from '../data/items';
import { SAVE_VERSION } from './storage';

export function createInitialCampaign(): CampaignState {
  let nextUid = 1;
  const equipmentBag: OwnedEquipment[] = [];
  const makeEq = (templateId?: string): string | null => {
    if (!templateId || !EQUIPMENT_MAP[templateId]) return null;
    const uid = `eq_${nextUid++}`;
    equipmentBag.push({ uid, templateId, level: 1, exp: 0 });
    return uid;
  };

  const starterHeroIds = ['songjiang', 'huarong', 'yanshun'];
  const roster: RosterHero[] = starterHeroIds.map((heroId) => {
    const tpl = HERO_MAP[heroId];
    return {
      heroId,
      level: tpl.initialLevel,
      exp: 0,
      weaponUid: makeEq(tpl.defaultWeaponId),
      armorUid: makeEq(tpl.defaultArmorId),
      accessoryUid: makeEq(tpl.defaultAccessoryId),
    };
  });

  return {
    version: SAVE_VERSION,
    stageIndex: 0,
    currentChapterId: 'ch_0_prologue',
    route: 'common',
    storyFlags: {},
    completedChapters: [],
    sceneProgress: {},
    alignment: 50,
    gold: 450,
    roster,
    equipmentBag,
    consumables: {
      c_herb: 4,
      c_incense: 2,
      c_pill: 1,
      c_wine: 1,
    },
    completedStages: [],
    nextUid,
    timestamp: Date.now(),
  };
}

export function addEquipmentToBag(state: CampaignState, templateId: string): OwnedEquipment | null {
  if (!EQUIPMENT_MAP[templateId]) return null;
  const eq: OwnedEquipment = {
    uid: `eq_${state.nextUid++}`,
    templateId,
    level: 1,
    exp: 0,
  };
  state.equipmentBag.push(eq);
  return eq;
}

export function unlockHeroes(state: CampaignState, heroIds: string[]): string[] {
  const newlyJoined: string[] = [];
  for (const id of heroIds) {
    if (state.roster.some((r) => r.heroId === id)) continue;
    const tpl = HERO_MAP[id];
    if (!tpl) continue;
    const w = tpl.defaultWeaponId ? addEquipmentToBag(state, tpl.defaultWeaponId) : null;
    const a = tpl.defaultArmorId ? addEquipmentToBag(state, tpl.defaultArmorId) : null;
    const acc = tpl.defaultAccessoryId ? addEquipmentToBag(state, tpl.defaultAccessoryId) : null;
    state.roster.push({
      heroId: id,
      level: tpl.initialLevel,
      exp: 0,
      weaponUid: w?.uid ?? null,
      armorUid: a?.uid ?? null,
      accessoryUid: acc?.uid ?? null,
    });
    newlyJoined.push(tpl.name);
  }
  return newlyJoined;
}

export function findEquipmentOwner(state: CampaignState, eqUid: string): RosterHero | undefined {
  return state.roster.find(
    (r) => r.weaponUid === eqUid || r.armorUid === eqUid || r.accessoryUid === eqUid,
  );
}

export function getEquipmentByUid(state: CampaignState, eqUid: string | null): OwnedEquipment | null {
  if (!eqUid) return null;
  return state.equipmentBag.find((e) => e.uid === eqUid) ?? null;
}

export function syncBattleResultsToCampaign(state: CampaignState, battleUnits: BattleUnit[]) {
  for (const bu of battleUnits) {
    if (bu.faction !== 'player') continue;
    const rh = state.roster.find((r) => r.heroId === bu.heroId);
    if (!rh) continue;
    rh.level = bu.level;
    rh.exp = bu.exp;
    if (bu.weapon) {
      const bagEq = getEquipmentByUid(state, bu.weapon.uid);
      if (bagEq) {
        bagEq.level = bu.weapon.level;
        bagEq.exp = bu.weapon.exp;
      }
    }
    if (bu.armor) {
      const bagEq = getEquipmentByUid(state, bu.armor.uid);
      if (bagEq) {
        bagEq.level = bu.armor.level;
        bagEq.exp = bu.armor.exp;
      }
    }
  }
}

export function getAlignmentLabel(alignment: number): {
  title: string;
  route: 'blue' | 'neutral' | 'red';
  desc: string;
} {
  if (alignment >= 60) {
    return {
      title: '藍線・忠義招安',
      route: 'blue',
      desc: '替天行道，盼報效朝廷、留芳青史',
    };
  }
  if (alignment <= 40) {
    return {
      title: '紅線・聚義造反',
      route: 'red',
      desc: '大秤分金銀，殺去東京奪鳥位',
    };
  }
  return {
    title: '中立・水泊觀望',
    route: 'neutral',
    desc: '忠義與反心交織，尚未定鼎去向',
  };
}
