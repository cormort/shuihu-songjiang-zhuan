export type TerrainType =
  | 'plain'
  | 'forest'
  | 'mountain'
  | 'water'
  | 'bridge'
  | 'road'
  | 'village'
  | 'fort'
  | 'castle'
  | 'wall'
  | 'plaza'
  | 'barrier'
  | 'deck'
  | 'ice'
  | 'mist'
  | 'mud'
  | 'cliff';

/** Painted objects a stage can place on chosen tiles, instead of the terrain's usual picture. */
export type SceneryArt =
  | 'stockade' | 'palisade' | 'watchtower' | 'cart' | 'banners' | 'campfire' | 'logs'
  | 'platform' | 'stall' | 'tavern' | 'boat' | 'lantern'
  | 'manorgate' | 'spikes' | 'poplar' | 'granary'
  | 'marsh' | 'watergate' | 'cannon'
  /** Pits stay hidden, and hurt the first hero to step in, until scouted. */
  | 'temple' | 'belltower' | 'pit'
  /** A warship lies flat around its middle tile; a gangplank stays hidden until its tile is opened. */
  | 'warship' | 'shipcastle' | 'fireboat' | 'gangplank'
  /** The hole in the ice stays hidden until its tile is opened. */
  | 'yurt' | 'starbanner' | 'altar' | 'icecracks' | 'icehole'
  /** Logs across the road, there once the tile has become a barrier. */
  | 'roadblock'
  | 'willow'
  | 'whitehouse'
  | 'bellnet'
  | 'memorial'
  | 'sluice'
  | 'haystack'
  | 'commandflag'
  /** Flooded ground and burning ground, there while the tile is shown. */
  | 'mudflat'
  | 'stonegate'
  | 'throne'
  | 'palacegate'
  | 'palacehall'
  | 'bolttower'
  | 'blaze';

export type WeatherType = 'clear' | 'cloudy' | 'rain' | 'wind' | 'snow';

export type Faction = 'player' | 'enemy' | 'ally';

export type Direction = 'down' | 'up' | 'left' | 'right';

export type UnitClassId =
  | 'leader'
  | 'hero'
  | 'lancer'
  | 'cavalry'
  | 'archer'
  | 'strategist'
  | 'taoist'
  | 'soldier'
  | 'officer';

export type AttackPattern = 'cross' | 'eight' | 'archer' | 'long_spear';

export type EquipmentSlot = 'weapon' | 'armor' | 'accessory';

export type EquipmentSpecial =
  | 'none'
  | 'move_plus_1'
  | 'crit_boost'
  | 'double_strike'
  | 'mp_regen'
  | 'hp_regen'
  | 'fire_boost'
  | 'counter_boost'
  | 'pierce_def'
  | 'exp_boost';

export interface EquipmentTemplate {
  id: string;
  name: string;
  slot: EquipmentSlot;
  rarity: 'common' | 'rare' | 'treasure';
  price: number;
  baseAtk: number;
  baseDef: number;
  baseSpirit: number;
  baseHp: number;
  baseMp: number;
  atkPerLv: number;
  defPerLv: number;
  spiritPerLv: number;
  special: EquipmentSpecial;
  allowedClasses?: UnitClassId[];
  description: string;
}

export interface OwnedEquipment {
  uid: string;
  templateId: string;
  level: number; // 1..3
  exp: number; // 0..100 per level
}

export interface ConsumableTemplate {
  id: string;
  name: string;
  price: number;
  hpHeal?: number;
  mpHeal?: number;
  cureStatus?: boolean;
  buff?: 'atkUp' | 'defUp';
  description: string;
}

export type StrategyEffectType =
  | 'damage'
  | 'heal'
  | 'buff_atk'
  | 'buff_def'
  | 'buff_move'
  | 'debuff_confuse'
  | 'debuff_def';

export type StrategyElement = 'fire' | 'water' | 'earth' | 'wind' | 'thunder' | 'support';

export interface StrategySkill {
  id: string;
  name: string;
  mpCost: number;
  range: number;
  aoe: 'single' | 'cross' | 'square';
  power: number;
  element: StrategyElement;
  effectType: StrategyEffectType;
  targetFaction: 'enemy' | 'ally';
  minLevel: number;
  description: string;
}

export interface UnitClassDef {
  id: UnitClassId;
  name: string;
  move: number;
  attackPattern: AttackPattern;
  hpGrowth: number;
  mpGrowth: number;
  atkGrowth: number;
  defGrowth: number;
  spiritGrowth: number;
  agiGrowth: number;
  luckGrowth: number;
  skills: string[];
  description: string;
}

export interface BaseStats {
  force: number; // 武力
  command: number; // 統帥
  intellect: number; // 智力
  agility: number; // 敏捷
  luck: number; // 運氣
}

export type HeroFactionGroup = 'liangshan' | 'ally' | 'local' | 'imperial' | 'liao' | 'fangla';

export type SceneBg =
  | 'court'
  | 'mountain'
  | 'camp'
  | 'execution'
  | 'manor'
  | 'night_road'
  | 'banquet'
  | 'snow'
  | 'lake'
  | 'fire'
  | 'palace'
  | 'jiangnan';

export interface HeroTemplate {
  id: string;
  name: string;
  nickname: string; // 綽號 e.g. 及時雨
  starTitle: string; // 星宿 e.g. 天魁星
  classId: UnitClassId;
  factionGroup?: HeroFactionGroup;
  rank?: number; // 梁山百單八將座次
  origin?: string; // 出身／原職
  quote?: string; // 代表名言
  joinChapter?: string; // 登場或入夥回數
  routeAffinity?: 'common' | 'blue' | 'red';
  portraitPalette: {
    skin: string;
    hair: string;
    primary: string;
    secondary: string;
    accent: string;
    headgear:
      | 'official'
      | 'bandana'
      | 'helmet'
      | 'feather'
      | 'monk'
      | 'taoist'
      | 'woman'
      | 'emperor'
      | 'liao_helm'
      | 'none';
    beard: 'none' | 'short' | 'full' | 'mustache';
    weaponIcon:
      | 'sword'
      | 'spear'
      | 'bow'
      | 'axes'
      | 'fan'
      | 'staff'
      | 'sabers'
      | 'halberd'
      | 'mace'
      | 'whip'
      | 'stones'
      | 'needle';
  };
  baseStats: BaseStats;
  baseHp: number;
  baseMp: number;
  initialLevel: number;
  defaultWeaponId?: string;
  defaultArmorId?: string;
  defaultAccessoryId?: string;
  bio: string;
}

export interface RosterHero {
  heroId: string;
  level: number;
  exp: number;
  weaponUid: string | null;
  armorUid: string | null;
  accessoryUid: string | null;
}

export type StatusEffect = 'atkUp' | 'defUp' | 'defDown' | 'confused' | 'moveUp';

export interface ActiveStatus {
  type: StatusEffect;
  turns: number;
}

export type AIMode = 'aggressive' | 'defensive' | 'guard' | 'boss' | 'support';

export interface BattleUnit {
  uid: string;
  heroId: string;
  name: string;
  nickname: string;
  classId: UnitClassId;
  faction: Faction;
  level: number;
  exp: number;
  x: number;
  y: number;
  facing: Direction;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  baseStats: BaseStats;
  weapon: OwnedEquipment | null;
  armor: OwnedEquipment | null;
  accessory: OwnedEquipment | null;
  acted: boolean;
  moved: boolean;
  alive: boolean;
  isEssential?: boolean; // If defeated -> game over (e.g. Song Jiang)
  isBoss?: boolean;
  aiMode: AIMode;
  /** Share of damage that gets through a protective formation. */
  ward?: number;
  /** Multiplies the damage this unit strikes with. */
  might?: number;
  /** Passes for one of the enemy: neither attacked nor in their way, until he strikes. That first blow never misses. */
  disguised?: boolean;
  /** Left alone by every enemy but those sent for him. */
  spared?: boolean;
  /** Can cross open water: a swimmer, or a boss who has taken to a boat. */
  afloat?: boolean;
  /** Heads here before anything else, striking only what is in reach on the way. */
  goal?: { x: number; y: number };
  /** Leaves the field for good on reaching the goal. */
  fleeing?: boolean;
  statuses: ActiveStatus[];
  customSpritePalette?: HeroTemplate['portraitPalette'];
}

export interface ComputedStats {
  atk: number;
  def: number;
  spirit: number;
  agi: number;
  luck: number;
  move: number;
  terrainAdapt: number;
  terrainDefBonus: number;
}

export interface AttackForecast {
  attackerDamage: number;
  attackerHit: number;
  attackerCrit: number;
  attackerDouble: boolean;
  canCounter: boolean;
  defenderDamage: number;
  defenderHit: number;
  defenderCrit: number;
}

export interface StrategyForecast {
  value: number; // damage or heal
  hit: number;
  weatherBonus: number;
  terrainAllowed: boolean;
  reason?: string;
}

/** How an army takes the field after an earlier choice of the player's. */
export interface ArmyMood {
  /** Morale it starts with and can be rallied back to. */
  start: number;
  /** Multiplies every blow it strikes. */
  might: number;
  /** Nobody changes sides, whatever happens. */
  unyielding?: boolean;
  /** Replaces the limits of the speech that wins soldiers over. */
  sway?: { below: number; max: number };
}

export interface StoryLine {
  speakerId?: string; // heroId or 'narrator'
  speakerName: string;
  title?: string;
  text: string;
  /** Said instead of `text` after the choice that set this story flag. */
  byFlag?: Record<string, string>;
  sceneBg?: SceneBg;
}

export interface StoryChoice {
  label: string;
  sublabel: string;
  alignmentDelta: number; // positive = 藍線(忠義招安), negative = 紅線(聚義造反)
  goldDelta?: number;
  rewardEquipmentId?: string;
  setFlag?: string;
  clearFlags?: string[];
  forceRoute?: 'blue' | 'red';
  followUp: StoryLine[];
}

export interface StoryScene {
  id: string;
  title: string;
  subtitle: string;
  sceneBg: SceneBg;
  lines: StoryLine[];
  choice?: {
    prompt: string;
    options: [StoryChoice, StoryChoice];
  };
}

export type StoryRoute = 'prologue' | 'common' | 'blue' | 'red';

export interface StoryChapter {
  id: string;
  chapterNumber: number;
  act: StoryRoute;
  title: string;
  subtitle: string;
  summary: string;
  /** Optional playable SRPG stage ID (Chapters 1-3 currently implemented). */
  linkedStageId?: string;
  /** Heroes joining Liangshan during/after this chapter. */
  unlockHeroes?: string[];
  /** Equipment treasures awarded in this chapter's story. */
  rewardEquipmentIds?: string[];
  /** Gold awarded when completing this chapter in story mode. */
  goldReward?: number;
  /** Multi-act scenes making up this chapter (pre-battle, battle chronicle, post-battle). */
  scenes: StoryScene[];
  /** Next chapter or route split or ending. */
  next:
    | { type: 'chapter'; chapterId: string }
    | { type: 'route_split'; blueChapterId: string; redChapterId: string }
    | { type: 'ending'; route: 'blue' | 'red' };
}

export interface EndingDef {
  id: string;
  route: 'blue' | 'red';
  isTrueEnding?: boolean;
  seal: string;
  title: string;
  subtitle: string;
  conditionText: string;
  scenes: StoryScene[];
  epiloguePoem: string;
  heroFates: Array<{ heroId: string; fate: string }>;
}

export interface DuelScript {
  id: string;
  heroAId: string;
  heroBId: string;
  title: string;
  lines: Array<{
    speakerId: string;
    speakerName: string;
    text: string;
    clash?: boolean;
  }>;
  outcome: 'b_retreat' | 'b_weakened' | 'a_buff_b_debuff' | 'draw';
  rewardEquipmentId?: string;
  rewardGold?: number;
}

export interface BattleTrigger {
  id: string;
  type: 'turn_start' | 'adjacent_duel' | 'adjacent_talk' | 'unit_defeated' | 'tile_action' | 'hp_below' | 'hero_action';
  turn?: number;
  heroAId?: string;
  heroBId?: string;
  /** adjacent_duel: how far apart the two may stand; next to each other unless given. */
  range?: number;
  targetHeroId?: string;
  /** hp_below: fires at the end of the player's turn once `targetHeroId` is down to this share of health. */
  hpRatio?: number;
  /** tile_action: a player unit standing here gets `label` in its action menu. */
  tile?: { x: number; y: number };
  label?: string;
  once: boolean;
  lines: StoryLine[];
  duel?: DuelScript;
  reinforcements?: StageUnitSpawn[];
  /** Barrier tiles this event opens; any spikes on them disappear. */
  opens?: Array<{ x: number; y: number }>;
  /** What opened tiles turn into; a gateway unless given. */
  opensAs?: TerrainType;
  /** Tiles marked red until the next `against: 'player'` trap goes off. */
  warns?: Array<{ x: number; y: number }>;
  /** Only this hero, or one of these, can carry out the tile action. */
  byHero?: string | string[];
  /** hero_action: offered to these heroes wherever they stand, within `range` of `tile` if one is given. */
  heroes?: string[];
  /** hero_action: all the heroes must be up, and this many of the others right beside the one acting. */
  gathered?: number;
  /** hero_action: only once the enemy's morale has dropped below this. */
  moraleBelow?: number;
  /** Taken off the enemy's morale. */
  morale?: number;
  /** hero_action: only once this foe has fallen. */
  afterFall?: string;
  /** adjacent_duel: only while another of our heroes is fighting the foe hand to hand. */
  flanked?: boolean;
  /** From now on every enemy on the field strikes with this share of his power. */
  enemyMight?: number;
  /** adjacent_duel: the loser strikes with half his power from now on. */
  disarms?: boolean;
  /** Puts out whatever is burning. */
  douses?: boolean;
  /** Only offered once the trigger with this id has fired. */
  needs?: string;
  /** Never fires once the trigger with this id has. */
  cancelledBy?: string;
  effect?:
    /** Hits enemies on the tiles, or the player's side if `against` says so. Hooks also strip heavy armour.
     *  With `from`, a cannon standing there fires a ball at each tile first. */
    | { kind: 'fire_trap'; tiles: Array<{ x: number; y: number }>; damage: number; hooks?: boolean; against?: 'player'; from?: { x: number; y: number };
        fx?: 'water' | 'thunder' | 'earth' | 'arrow';
        /** The ground keeps burning for this many turns, hurting whoever is on it. */
        burns?: number;
        /** Fire boats launched from this tile. Against the wind they drift back onto `backfire` and burn the player's side. */
        boats?: { from: { x: number; y: number }; backfire: Array<{ x: number; y: number }> } }
    | { kind: 'buff_faction'; faction: Faction; status: StatusEffect; turns: number }
    | { kind: 'debuff_faction'; faction: Faction; status: StatusEffect; turns: number }
    | { kind: 'heal_unit'; heroId: string; amount: number }
    | { kind: 'reveal_pits' }
    /** Wounded enemies this close to the hero who speaks change sides. */
    | { kind: 'sway'; heroId: string; reach: number; max: number }
    /** Cripples a hero for the rest of the battle without felling him, which rouses a comrade. */
    | { kind: 'maim'; heroId: string; rouses: string }
    /** Enemies at or below this share of health lay down their arms, except the boss. */
    | { kind: 'surrender'; ratio: number; gold: number; near?: { heroId: string; reach: number } }
    /** Sends these units to a tile; a boss who reaches it has escaped and the battle is lost. */
    | { kind: 'send'; uids: string[]; goal: { x: number; y: number } }
    | { kind: 'reward_gold'; amount: number };
}

export interface StageUnitSpawn {
  uid: string;
  heroId: string;
  faction: Faction;
  x: number;
  y: number;
  level: number;
  aiMode: AIMode;
  facing?: Direction;
  isEssential?: boolean;
  isBoss?: boolean;
  initialHpRatio?: number;
  /** Fights the whole battle with raised defence until hooks bring the horse down. */
  heavyArmor?: boolean;
  /** Shown instead of the template's name. */
  name?: string;
  weaponId?: string;
  armorId?: string;
  accessoryId?: string;
}

export interface StageChest {
  id: string;
  x: number;
  y: number;
  gold?: number;
  equipmentId?: string;
  consumableId?: string;
  consumableCount?: number;
}

export interface StageConfig {
  id: string;
  chapterNumber: number;
  name: string;
  subtitle: string;
  turnLimit: number;
  weather: WeatherType;
  /** Uses the ink-and-watercolour map art instead of the pixel-block look. */
  paintedMap?: boolean;
  width: number;
  height: number;
  /** Compact ASCII map rows:
   * . plain, f forest, m mountain, ~ water, = bridge, r road,
   * v village, c fort, C castle, # wall, p plaza, x barrier (palisade), d deck, i ice, h black mist
   */
  mapRows: string[];
  scenery?: Array<{ x: number; y: number; art: SceneryArt }>;
  chests?: StageChest[];
  victoryCondition: 'defeat_boss' | 'rout_all' | 'boss_or_escape';
  bossHeroId?: string;
  escapeTile?: { x: number; y: number };
  victoryText: string;
  defeatText: string;
  maxDeploy: number;
  requiredHeroes: string[];
  deploySlots: Array<{ x: number; y: number }>;
  enemySpawns: StageUnitSpawn[];
  allySpawns?: StageUnitSpawn[];
  triggers: BattleTrigger[];
  /** Never shown: the chapter's own scenes lead into the battle. */
  preStory?: StoryScene;
  /** The battle told as a story, for players who skip it. */
  battleTale?: StoryScene;
  postStory: StoryScene;
  goldReward: number;
  rewardEquipmentId?: string;
  unlockHeroesAfter?: string[];
  /** Join as soon as the camp opens, though not required. */
  earlyHeroes?: string[];
  /** These heroes swim, and the boss flees by boat. */
  swimmers?: string[];
  /** Units sent to a tile leave the map there; more than this many and the battle is lost. */
  escapeLimit?: number;
  /** This enemy names a hero every turn and shoots at the end of it, unless the hero has found cover. */
  sniper?: { uid: string; damage: number };
  /** The enemy army loses heart as it is beaten: it strikes weaker, then its wounded change sides, and near nothing its
   *  commander makes for `flee`. He rallies it every third turn until the event `banner` has brought his standard down.
   *  `comrades` strike harder side by side. */
  morale?: { banner: string; flee: { x: number; y: number }; comrades: string[]; moods?: Record<string, ArmyMood> };
  /** These heroes start among the enemy in disguise; `watchman` is the enemy who may see through them. */
  disguise?: { heroes: string[]; watchman: string };
  /** The fleeing boss is cut off, and the battle won, if his way leads him next to this hero. */
  capture?: { heroId: string; gold: number };
  /** Court officials held on the square. A `captor` beside one hides behind him, and all of them shield the boss, until our
   *  heroes lead them to safety, for `gold` each. */
  hostages?: { captor: string; gold: number };
  /** Fights with one arm since an earlier chapter. */
  maimed?: string;
  /** Picked first when the camp fills the free places. */
  deployFirst?: string[];
  /** Dead by this point of the story, so they stay out of the camp's list. */
  fallen?: string[];
  /** The wind turns every three turns, starting in the enemy's favour. */
  shiftingWind?: boolean;
  /** Two commanders whose posts bless the enemy in turn and shield the boss; each banner falls with its commander. */
  starArray?: Record<'sun' | 'moon', { uid: string; banner: { x: number; y: number } }>;
  /** The battle is fought just before this scene of its chapter, and the story resumes there. */
  resumeScene: number;
}

export interface CampaignState {
  version: number;
  stageIndex: number; // 0..2 (legacy playable SRPG stage index)
  currentChapterId: string;
  route: 'common' | 'blue' | 'red';
  storyFlags: Record<string, boolean>;
  completedChapters: string[];
  /** Next scene index to play per chapter, so continuing never replays a choice. */
  sceneProgress: Record<string, number>;
  alignment: number; // 0..100, 50=neutral, >50 忠義藍線, <50 聚義紅線
  gold: number;
  roster: RosterHero[];
  equipmentBag: OwnedEquipment[];
  consumables: Record<string, number>;
  completedStages: string[];
  nextUid: number;
  timestamp: number;
}
