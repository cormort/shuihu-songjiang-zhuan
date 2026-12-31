import { BattleUnit, StageConfig, TerrainType, WeatherType } from '../types/game';
import { GridPoint } from '../engine/pathfinding';

export interface FloatingText {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  bornAt: number;
  duration: number;
  scale?: number;
  offsetY?: number;
}

export interface VisualEffect {
  id: number;
  kind:
    | 'slash'
    | 'crit_slash'
    | 'thrust'
    | 'hit_spark'
    | 'arrow'
    | 'muzzle'
    | 'shell'
    | 'fireboat'
    | 'fire'
    | 'water'
    | 'thunder'
    | 'wind'
    | 'earth'
    | 'heal'
    | 'buff'
    | 'debuff';
  fromX: number;
  fromY: number;
  toX: number;
  toY: number;
  bornAt: number;
  duration: number;
}

export interface MovingSpriteAnim {
  unitUid: string;
  path: GridPoint[];
  startedAt: number;
  msPerTile: number;
  resolve: () => void;
}

export interface BattleRenderState {
  grid: TerrainType[][];
  units: BattleUnit[];
  weather: WeatherType;
  paintedMap?: boolean;
  scenery?: StageConfig['scenery'];
  selectedUnitUid: string | null;
  hoverTile: GridPoint | null;
  moveTiles: Set<string>;
  attackTiles: Set<string>;
  strategyTiles: Set<string>;
  aoePreviewTiles: Set<string>;
  previewPath: GridPoint[];
  escapeTile?: GridPoint;
  /** Where a player unit can set off a one-time event. */
  actionTiles?: GridPoint[];
  /** Hidden scenery now on view: pits found or fallen into, gangplanks let down. */
  shownProps?: Set<string>;
  /** Tiles about to be shelled or on a boss flee route. */
  dangerTiles?: Set<string>;
  /** Treasure chests placed on the map and whether each has been opened. */
  chests?: Array<{ id: string; x: number; y: number; opened: boolean }>;
}
