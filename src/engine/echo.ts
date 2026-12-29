import { CampaignState, StoryLine } from '../types/game';

type Flags = CampaignState['storyFlags'];

/** The entry for an earlier choice the player made, if any of them applies. */
export function echoOf<T>(flags: Flags, by: Record<string, T> | undefined): T | undefined {
  const flag = by && Object.keys(by).find((f) => flags[f]);
  return flag ? by[flag] : undefined;
}

/** Lines as they are spoken after those choices; a line left without text is not spoken at all. */
export function linesFor(flags: Flags, lines: StoryLine[]): StoryLine[] {
  return lines.map((l) => ({ ...l, text: echoOf(flags, l.byFlag) ?? l.text })).filter((l) => l.text);
}
