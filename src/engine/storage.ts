import { CampaignState, OwnedEquipment, RosterHero } from '../types/game';
import { HERO_MAP } from '../data/heroes';
import { EQUIPMENT_MAP } from '../data/items';

const SAVE_KEY = 'shuihu_songjiang_zhuan_save_v1';
export const SAVE_VERSION = 3;

/**
 * Before version 3, chapters 1-5 had three scenes each and were told in full before the battle.
 * Index = scenes finished then, value = where to resume now (always before the battle if it was still to come).
 */
const SCENES_BEFORE_V3: Record<string, number[]> = {
  ch_1_qingfeng: [0, 0, 1, 2],
  ch_2_jiangzhou: [0, 0, 1, 2],
  ch_3_zhujiazhuang: [0, 0, 1, 2],
  ch_4_gaotang: [0, 2, 3, 5],
  ch_5_zengtoushi: [0, 2, 4, 6],
};

export function saveCampaign(state: CampaignState): boolean {
  try {
    const payload: CampaignState = {
      ...state,
      timestamp: Date.now(),
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    // Ignore quota / privacy mode errors
    return false;
  }
}

export function loadCampaign(): CampaignState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CampaignState>;
    if (!parsed || typeof parsed.stageIndex !== 'number' || !Number.isFinite(parsed.stageIndex) || !Array.isArray(parsed.roster)) {
      return null;
    }

    const equipmentBag: OwnedEquipment[] = Array.isArray(parsed.equipmentBag)
      ? parsed.equipmentBag.filter(
          (e): e is OwnedEquipment =>
            Boolean(e && typeof e.uid === 'string' && typeof e.templateId === 'string' && EQUIPMENT_MAP[e.templateId]),
        ).map((e) => ({
          uid: e.uid,
          templateId: e.templateId,
          level: Number.isFinite(e.level) ? Math.max(1, Math.min(3, Math.floor(e.level))) : 1,
          exp: Number.isFinite(e.exp) ? Math.max(0, Math.floor(e.exp)) : 0,
        }))
      : [];
    const bagUids = new Set(equipmentBag.map((e) => e.uid));

    const roster: RosterHero[] = parsed.roster
      .filter((r): r is RosterHero => Boolean(r && typeof r.heroId === 'string' && HERO_MAP[r.heroId]))
      .map((r) => ({
        heroId: r.heroId,
        level: Number.isFinite(r.level) ? Math.max(1, Math.min(30, Math.floor(r.level))) : HERO_MAP[r.heroId].initialLevel,
        exp: Number.isFinite(r.exp) ? Math.max(0, Math.floor(r.exp)) : 0,
        weaponUid: r.weaponUid && bagUids.has(r.weaponUid) ? r.weaponUid : null,
        armorUid: r.armorUid && bagUids.has(r.armorUid) ? r.armorUid : null,
        accessoryUid: r.accessoryUid && bagUids.has(r.accessoryUid) ? r.accessoryUid : null,
      }));
    if (roster.length === 0) return null;

    let maxEqNum = 0;
    for (const eq of equipmentBag) {
      const m = /^eq_(\d+)$/.exec(eq.uid);
      if (m) maxEqNum = Math.max(maxEqNum, Number(m[1]));
    }

    const sceneProgress: Record<string, number> = {};
    if (parsed.sceneProgress && typeof parsed.sceneProgress === 'object') {
      for (const [k, v] of Object.entries(parsed.sceneProgress)) {
        if (typeof v === 'number' && Number.isFinite(v) && v >= 0) {
          const old = (parsed.version ?? 0) < 3 ? SCENES_BEFORE_V3[k] : undefined;
          sceneProgress[k] = old ? (old[Math.floor(v)] ?? old[3]) : Math.floor(v);
        }
      }
    }

    const consumables: Record<string, number> = {};
    if (parsed.consumables && typeof parsed.consumables === 'object') {
      for (const [k, v] of Object.entries(parsed.consumables)) {
        if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
          consumables[k] = Math.floor(v);
        }
      }
    }

    const route = parsed.route === 'blue' || parsed.route === 'red' || parsed.route === 'common' ? parsed.route : 'common';
    const legacyChapterIds = ['ch_1_qingfeng', 'ch_2_jiangzhou', 'ch_3_zhujiazhuang'];
    return {
      version: SAVE_VERSION,
      stageIndex: Math.max(0, Math.floor(parsed.stageIndex)),
      currentChapterId:
        typeof parsed.currentChapterId === 'string'
          ? parsed.currentChapterId
          : (legacyChapterIds[parsed.stageIndex] ?? 'ch_0_prologue'),
      route,
      storyFlags: parsed.storyFlags && typeof parsed.storyFlags === 'object' ? { ...parsed.storyFlags } : {},
      completedChapters: Array.isArray(parsed.completedChapters) ? parsed.completedChapters.filter((s): s is string => typeof s === 'string') : [],
      sceneProgress,
      alignment: typeof parsed.alignment === 'number' && Number.isFinite(parsed.alignment)
        ? Math.max(0, Math.min(100, Math.round(parsed.alignment)))
        : 50,
      gold: typeof parsed.gold === 'number' && Number.isFinite(parsed.gold)
        ? Math.max(0, Math.floor(parsed.gold))
        : 450,
      roster,
      equipmentBag,
      consumables,
      completedStages: Array.isArray(parsed.completedStages) ? parsed.completedStages.filter((s): s is string => typeof s === 'string') : [],
      nextUid: Math.max(
        typeof parsed.nextUid === 'number' && Number.isFinite(parsed.nextUid) ? Math.floor(parsed.nextUid) : 100,
        maxEqNum + 1,
      ),
      timestamp: typeof parsed.timestamp === 'number' && Number.isFinite(parsed.timestamp) ? parsed.timestamp : Date.now(),
    };
  } catch {
    return null;
  }
}

export function hasSavedCampaign(): boolean {
  return loadCampaign() !== null;
}

export function clearSavedCampaign(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // Ignore
  }
}
