import { CampaignState } from '../types/game';

const SAVE_KEY = 'shuihu_songjiang_zhuan_save_v1';

export function saveCampaign(state: CampaignState): void {
  try {
    const payload: CampaignState = {
      ...state,
      timestamp: Date.now(),
    };
    localStorage.setItem(SAVE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore quota / privacy mode errors
  }
}

export function loadCampaign(): CampaignState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CampaignState>;
    if (!parsed || typeof parsed.stageIndex !== 'number' || !Array.isArray(parsed.roster)) {
      return null;
    }
    const legacyChapterIds = ['ch_1_qingfeng', 'ch_2_jiangzhou', 'ch_3_zhujiazhuang'];
    return {
      version: 2,
      stageIndex: parsed.stageIndex,
      currentChapterId:
        parsed.currentChapterId ?? legacyChapterIds[parsed.stageIndex] ?? 'ch_0_prologue',
      route: parsed.route ?? 'common',
      storyFlags: parsed.storyFlags ?? {},
      completedChapters: parsed.completedChapters ?? [],
      sceneProgress: parsed.sceneProgress ?? {},
      alignment: parsed.alignment ?? 50,
      gold: parsed.gold ?? 450,
      roster: parsed.roster,
      equipmentBag: parsed.equipmentBag ?? [],
      consumables: parsed.consumables ?? {},
      completedStages: parsed.completedStages ?? [],
      nextUid: parsed.nextUid ?? 100,
      timestamp: parsed.timestamp ?? Date.now(),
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
