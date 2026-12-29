import { CampaignState, EndingDef, StoryChapter } from '../../types/game';
import { COMMON_CHAPTERS } from './commonChapters';
import { BLUE_CHAPTERS, BLUE_ENDINGS } from './blueChapters';
import { RED_CHAPTERS, RED_ENDINGS } from './redChapters';

export const STORY_CHAPTERS: StoryChapter[] = [
  ...COMMON_CHAPTERS,
  ...BLUE_CHAPTERS,
  ...RED_CHAPTERS,
];

export const STORY_CHAPTER_MAP: Record<string, StoryChapter> = Object.fromEntries(
  STORY_CHAPTERS.map((ch) => [ch.id, ch]),
);

export const ALL_ENDINGS: EndingDef[] = [...BLUE_ENDINGS, ...RED_ENDINGS];

export const ENDING_MAP: Record<string, EndingDef> = Object.fromEntries(
  ALL_ENDINGS.map((e) => [e.id, e]),
);

export function resolveEndingForCampaign(
  campaign: CampaignState,
  route: 'blue' | 'red',
): EndingDef {
  if (route === 'blue') {
    if (campaign.storyFlags['yanqing_counterplan']) {
      return ENDING_MAP['ending_blue_true'];
    }
    return ENDING_MAP['ending_blue_tragic'];
  }
  if (campaign.storyFlags['final_red_emperor']) {
    return ENDING_MAP['ending_red_emperor'];
  }
  if (campaign.storyFlags['final_red_reform']) {
    return ENDING_MAP['ending_red_reform'];
  }
  if (campaign.storyFlags['red_iron_dominion'] && !campaign.storyFlags['red_benevolent_march']) {
    return ENDING_MAP['ending_red_emperor'];
  }
  if (campaign.storyFlags['red_benevolent_march'] && !campaign.storyFlags['red_iron_dominion']) {
    return ENDING_MAP['ending_red_reform'];
  }
  return campaign.alignment <= 32
    ? ENDING_MAP['ending_red_emperor']
    : ENDING_MAP['ending_red_reform'];
}

export function getHeroRosterUpToChapter(chapterId: string): string[] {
  const ordered = ['songjiang', 'huarong', 'yanshun'];
  const addUnique = (ids?: string[]) => {
    if (!ids) return;
    for (const id of ids) {
      if (!ordered.includes(id)) ordered.push(id);
    }
  };
  for (const ch of COMMON_CHAPTERS) {
    if (ch.id === chapterId) return ordered;
    addUnique(ch.unlockHeroes);
  }
  if (BLUE_CHAPTERS.some((c) => c.id === chapterId)) {
    for (const ch of BLUE_CHAPTERS) {
      if (ch.id === chapterId) return ordered;
      addUnique(ch.unlockHeroes);
    }
  }
  if (RED_CHAPTERS.some((c) => c.id === chapterId)) {
    for (const ch of RED_CHAPTERS) {
      if (ch.id === chapterId) return ordered;
      addUnique(ch.unlockHeroes);
    }
  }
  return ordered;
}
