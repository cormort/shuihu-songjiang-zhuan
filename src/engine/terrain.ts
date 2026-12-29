import { TerrainType, UnitClassId } from '../types/game';

export interface TerrainInfo {
  type: TerrainType;
  name: string;
  defBonus: number; // percentage added to defense, e.g. 20 = +20%
  healPercent: number; // HP restored at start of faction turn
  passable: boolean;
  fireAllowed: boolean;
  waterAllowed: boolean;
  earthAllowed: boolean;
  moveCost: Record<UnitClassId, number>;
  adapt: Record<UnitClassId, number>; // 80..120 (%)
}

const DEFAULT_MOVE = (plain: number, cav: number, foot: number): Record<UnitClassId, number> => ({
  leader: foot,
  hero: foot,
  lancer: foot,
  cavalry: cav,
  archer: foot,
  strategist: plain,
  taoist: plain,
  soldier: foot,
  officer: foot,
});

const UNIFORM_ADAPT = (val: number, overrides: Partial<Record<UnitClassId, number>> = {}): Record<UnitClassId, number> => ({
  leader: val,
  hero: val,
  lancer: val,
  cavalry: val,
  archer: val,
  strategist: val,
  taoist: val,
  soldier: val,
  officer: val,
  ...overrides,
});

export const TERRAIN_DATA: Record<TerrainType, TerrainInfo> = {
  plain: {
    type: 'plain',
    name: '平地',
    defBonus: 0,
    healPercent: 0,
    passable: true,
    fireAllowed: true,
    waterAllowed: false,
    earthAllowed: true,
    moveCost: DEFAULT_MOVE(1, 1, 1),
    adapt: UNIFORM_ADAPT(100, { cavalry: 110 }),
  },
  road: {
    type: 'road',
    name: '官道',
    defBonus: 0,
    healPercent: 0,
    passable: true,
    fireAllowed: true,
    waterAllowed: false,
    earthAllowed: true,
    moveCost: DEFAULT_MOVE(1, 1, 1),
    adapt: UNIFORM_ADAPT(105, { cavalry: 115 }),
  },
  plaza: {
    type: 'plaza',
    name: '青石場',
    defBonus: 5,
    healPercent: 0,
    passable: true,
    fireAllowed: true,
    waterAllowed: false,
    earthAllowed: true,
    moveCost: DEFAULT_MOVE(1, 1, 1),
    adapt: UNIFORM_ADAPT(100, { hero: 105, leader: 105 }),
  },
  forest: {
    type: 'forest',
    name: '樹林',
    defBonus: 20,
    healPercent: 0,
    passable: true,
    fireAllowed: true,
    waterAllowed: false,
    earthAllowed: true,
    moveCost: {
      leader: 2,
      hero: 1,
      lancer: 2,
      cavalry: 3,
      archer: 1,
      strategist: 2,
      taoist: 2,
      soldier: 2,
      officer: 2,
    },
    adapt: UNIFORM_ADAPT(100, { archer: 115, hero: 115, cavalry: 85 }),
  },
  mountain: {
    type: 'mountain',
    name: '山地',
    defBonus: 30,
    healPercent: 0,
    passable: true,
    fireAllowed: true,
    waterAllowed: false,
    earthAllowed: true,
    moveCost: {
      leader: 3,
      hero: 2,
      lancer: 3,
      cavalry: 99,
      archer: 2,
      strategist: 3,
      taoist: 2,
      soldier: 3,
      officer: 3,
    },
    adapt: UNIFORM_ADAPT(90, { hero: 110, archer: 110, taoist: 110, cavalry: 75 }),
  },
  water: {
    type: 'water',
    name: '水域',
    defBonus: 40, // swimmers duck under; nobody else can stand here
    healPercent: 0,
    passable: false,
    fireAllowed: false,
    waterAllowed: true,
    earthAllowed: false,
    moveCost: DEFAULT_MOVE(99, 99, 99),
    adapt: UNIFORM_ADAPT(80),
  },
  bridge: {
    type: 'bridge',
    name: '木橋',
    defBonus: 0,
    healPercent: 0,
    passable: true,
    fireAllowed: true,
    waterAllowed: true,
    earthAllowed: false,
    moveCost: DEFAULT_MOVE(1, 1, 1),
    adapt: UNIFORM_ADAPT(100, { lancer: 105 }),
  },
  deck: {
    type: 'deck',
    name: '船板',
    defBonus: 0,
    healPercent: 0,
    passable: true,
    fireAllowed: true,
    waterAllowed: true,
    earthAllowed: false,
    moveCost: DEFAULT_MOVE(1, 2, 1),
    adapt: UNIFORM_ADAPT(100, { hero: 105, cavalry: 80 }),
  },
  ice: {
    type: 'ice',
    name: '冰面',
    defBonus: 0,
    healPercent: 0,
    passable: true,
    fireAllowed: false,
    waterAllowed: true,
    earthAllowed: false,
    moveCost: DEFAULT_MOVE(1, 3, 1),
    adapt: UNIFORM_ADAPT(100, { cavalry: 85 }),
  },
  mist: {
    type: 'mist',
    name: '黑霧',
    defBonus: 0,
    healPercent: 0,
    passable: true,
    fireAllowed: true,
    waterAllowed: false,
    earthAllowed: false,
    moveCost: DEFAULT_MOVE(1, 1, 1),
    adapt: UNIFORM_ADAPT(100),
  },
  mud: {
    type: 'mud',
    name: '泥沼',
    defBonus: 0,
    healPercent: 0,
    passable: true,
    fireAllowed: false,
    waterAllowed: true,
    earthAllowed: false,
    moveCost: DEFAULT_MOVE(2, 3, 2),
    adapt: UNIFORM_ADAPT(90, { cavalry: 75 }),
  },
  cliff: {
    type: 'cliff',
    name: '洞壁',
    defBonus: 0,
    healPercent: 0,
    passable: false,
    fireAllowed: false,
    waterAllowed: false,
    earthAllowed: false,
    moveCost: DEFAULT_MOVE(99, 99, 99),
    adapt: UNIFORM_ADAPT(100),
  },
  village: {
    type: 'village',
    name: '村莊',
    defBonus: 15,
    healPercent: 18,
    passable: true,
    fireAllowed: true,
    waterAllowed: false,
    earthAllowed: false,
    moveCost: DEFAULT_MOVE(1, 2, 1),
    adapt: UNIFORM_ADAPT(105, { leader: 110 }),
  },
  fort: {
    type: 'fort',
    name: '營寨',
    defBonus: 25,
    healPercent: 20,
    passable: true,
    fireAllowed: true,
    waterAllowed: false,
    earthAllowed: false,
    moveCost: DEFAULT_MOVE(1, 2, 1),
    adapt: UNIFORM_ADAPT(110, { lancer: 115, archer: 110 }),
  },
  castle: {
    type: 'castle',
    name: '城樓',
    defBonus: 35,
    healPercent: 25,
    passable: true,
    fireAllowed: true,
    waterAllowed: false,
    earthAllowed: false,
    moveCost: DEFAULT_MOVE(1, 2, 1),
    adapt: UNIFORM_ADAPT(115, { leader: 120, officer: 115 }),
  },
  wall: {
    type: 'wall',
    name: '城牆',
    defBonus: 50,
    healPercent: 0,
    passable: false,
    fireAllowed: false,
    waterAllowed: false,
    earthAllowed: false,
    moveCost: DEFAULT_MOVE(99, 99, 99),
    adapt: UNIFORM_ADAPT(80),
  },
  barrier: {
    type: 'barrier',
    name: '障礙',
    defBonus: 0,
    healPercent: 0,
    passable: false,
    fireAllowed: false,
    waterAllowed: false,
    earthAllowed: false,
    moveCost: DEFAULT_MOVE(99, 99, 99),
    adapt: UNIFORM_ADAPT(80),
  },
};

export function charToTerrain(ch: string): TerrainType {
  switch (ch) {
    case 'f':
      return 'forest';
    case 'm':
      return 'mountain';
    case '~':
      return 'water';
    case '=':
      return 'bridge';
    case 'r':
      return 'road';
    case 'v':
      return 'village';
    case 'c':
      return 'fort';
    case 'C':
      return 'castle';
    case '#':
      return 'wall';
    case 'p':
      return 'plaza';
    case 'x':
      return 'barrier';
    case 'd':
      return 'deck';
    case 'i':
      return 'ice';
    case 'h':
      return 'mist';
    case 'K':
      return 'cliff';
    default:
      return 'plain';
  }
}

export function parseMapGrid(rows: string[]): TerrainType[][] {
  return rows.map((row) => [...row].map(charToTerrain));
}

export const WEATHER_NAMES: Record<string, string> = {
  clear: '晴朗',
  cloudy: '陰天',
  rain: '豪雨',
  wind: '大風',
  snow: '風雪',
};
