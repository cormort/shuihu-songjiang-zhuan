import { applyMorale, comradesBeside, defect, MORALE_BREAKING, MORALE_PER_DEFECTOR, MORALE_PER_LOSS, MORALE_RALLY, MORALE_ROUT, MORALE_SHAKEN, waverers } from '../engine/morale';
import { SUSPICION_LIMIT, SUSPICION_ON_REVEAL, suspicionGrowth, undercover } from '../engine/disguise';
import { applyHostages, hostageBeside, isHostage, spares } from '../engine/hostages';
import { inCover, pickMark } from '../engine/sniper';
import { applyStarArray, starArrayState } from '../engine/starArray';
import {
  AttackForecast,
  BattleTrigger,
  BattleUnit,
  CampaignState,
  DuelScript,
  OwnedEquipment,
  StageConfig,
  StageUnitSpawn,
  StoryLine,
  StrategyForecast,
  StrategySkill,
  TerrainType,
} from '../types/game';
import { HERO_MAP } from '../data/heroes';
import { UNIT_CLASSES } from '../data/classes';
import { CONSUMABLE_LIST, CONSUMABLE_MAP, EQUIPMENT_MAP } from '../data/items';
import { STRATEGY_MAP } from '../data/skills';
import { parseMapGrid, TERRAIN_DATA, WEATHER_NAMES } from '../engine/terrain';
import {
  awardBattleExp,
  calculateAttackForecast,
  calculateStrategyForecast,
  computeUnitMaxHpMp,
  computeUnitStats,
  hasStatus,
  unitHasSpecial,
} from '../engine/combat';
import {
  computeReachableTiles,
  getAttackableTiles,
  getStrategyAoeTiles,
  getStrategyRangeTiles,
  getUnitAt,
  GridPoint,
  isHostile,
  manhattan,
  reconstructPath,
} from '../engine/pathfinding';
import { decideUnitAI } from '../engine/ai';
import { echoOf, linesFor } from '../engine/echo';
import { addEquipmentToBag, getEquipmentByUid, syncBattleResultsToCampaign } from '../engine/campaign';
import { saveCampaign } from '../engine/storage';
import { HD2DBattleRenderer } from '../graphics/hd2dRenderer';
import { getHeroPortraitDataUrl } from '../graphics/pixelArt';
import { soundEngine } from '../audio/soundEngine';

type UIMode =
  | 'idle'
  | 'unit_selected'
  | 'action_menu'
  | 'target_attack'
  | 'choose_strategy'
  | 'target_strategy'
  | 'choose_item'
  | 'busy'
  | 'ended';

const PIT_DAMAGE = 40;

const AUTO_NEXT_KEY = 'shuihu_auto_next';
const loadAutoNext = () => {
  try {
    return localStorage.getItem(AUTO_NEXT_KEY) !== '0';
  } catch {
    return true; // privacy mode
  }
};
const saveAutoNext = (on: boolean) => {
  try {
    localStorage.setItem(AUTO_NEXT_KEY, on ? '1' : '0');
  } catch {
    // privacy mode: it lasts for this battle only
  }
};

export function mountBattleScene(
  container: HTMLElement,
  campaign: CampaignState,
  stage: StageConfig,
  deployedHeroIds: string[],
  callbacks: {
    onVictory: () => void;
    onDefeat: () => void;
    onRetreatToCamp: () => void;
  },
): () => void {
  soundEngine.startBgm(stage.chapterNumber === 9 ? 'final' : 'battle');

  // Once the player leaves, sleeps never resolve and pending timers are cleared, stopping any turn in progress.
  let left = false;
  const pendingTimers = new Set<number>();
  const scheduleTimer = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      pendingTimers.delete(id);
      if (!left) fn();
    }, ms);
    pendingTimers.add(id);
    return id;
  };
  const sleep = (ms: number) =>
    new Promise<void>((resolve) => {
      scheduleTimer(resolve, ms);
    });
  // Spoils and consumable usage are buffered in battle and committed to campaign on victory.
  let spoilsGold = 0;
  const spoilsEquipmentIds: string[] = [];
  const battleConsumables: Record<string, number> = { ...campaign.consumables };

  const grid: TerrainType[][] = parseMapGrid(stage.mapRows);
  const height = grid.length;
  const width = grid[0].length;
  const weather = stage.weather;

  const cloneEq = (eq: OwnedEquipment | null): OwnedEquipment | null => (eq ? { ...eq } : null);

  const spawnUnitFromTemplate = (spawn: StageUnitSpawn): BattleUnit => {
    const tpl = HERO_MAP[spawn.heroId];
    const w: OwnedEquipment | null = spawn.weaponId
      ? { uid: `npc_w_${spawn.uid}`, templateId: spawn.weaponId, level: 1, exp: 0 }
      : tpl.defaultWeaponId
        ? { uid: `npc_w_${spawn.uid}`, templateId: tpl.defaultWeaponId, level: 1, exp: 0 }
        : null;
    const a: OwnedEquipment | null = spawn.armorId
      ? { uid: `npc_a_${spawn.uid}`, templateId: spawn.armorId, level: 1, exp: 0 }
      : tpl.defaultArmorId
        ? { uid: `npc_a_${spawn.uid}`, templateId: tpl.defaultArmorId, level: 1, exp: 0 }
        : null;
    const acc: OwnedEquipment | null = spawn.accessoryId
      ? { uid: `npc_acc_${spawn.uid}`, templateId: spawn.accessoryId, level: 1, exp: 0 }
      : null;

    const { maxHp, maxMp } = computeUnitMaxHpMp(tpl.baseHp, tpl.baseMp, tpl.classId, spawn.level, w, a, acc);
    const hp = spawn.initialHpRatio ? Math.max(15, Math.round(maxHp * spawn.initialHpRatio)) : maxHp;
    return {
      uid: spawn.uid,
      heroId: spawn.heroId,
      name: spawn.name ?? tpl.name,
      nickname: tpl.nickname,
      classId: tpl.classId,
      faction: spawn.faction,
      level: spawn.level,
      exp: 0,
      x: spawn.x,
      y: spawn.y,
      facing: spawn.facing ?? (spawn.faction === 'enemy' ? 'left' : 'right'),
      hp,
      maxHp,
      mp: maxMp,
      maxMp,
      baseStats: tpl.baseStats,
      weapon: w,
      armor: a,
      accessory: acc,
      acted: false,
      moved: false,
      alive: true,
      isEssential: spawn.isEssential,
      isBoss: spawn.isBoss,
      aiMode: spawn.aiMode,
      spared: Boolean(stage.hostages && spawn.faction === 'ally'),
      afloat: stage.swimmers?.includes(spawn.heroId),
      statuses: spawn.heavyArmor ? [{ type: 'defUp', turns: 99 }] : [],
    };
  };

  /** Full-map BFS finding the nearest passable unoccupied tile (safe even when exiting broken ice or crowded spawns). */
  const findNearestFreeTile = (unit: BattleUnit): GridPoint | null => {
    const visited = new Uint8Array(width * height);
    const queue: GridPoint[] = [];
    const startX = Math.max(0, Math.min(width - 1, unit.x));
    const startY = Math.max(0, Math.min(height - 1, unit.y));
    visited[startY * width + startX] = 1;
    queue.push({ x: startX, y: startY });
    let head = 0;
    const dirs = [
      [0, -1],
      [0, 1],
      [-1, 0],
      [1, 0],
    ];
    while (head < queue.length) {
      const cur = queue[head++];
      const t = TERRAIN_DATA[grid[cur.y][cur.x]];
      const canStand = t.passable || Boolean(unit.afloat && t.type === 'water');
      if (canStand) {
        const occ = getUnitAt(units, cur.x, cur.y);
        if (!occ || occ.uid === unit.uid) {
          return cur;
        }
      }
      for (const [dx, dy] of dirs) {
        const nx = cur.x + dx;
        const ny = cur.y + dy;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        const idx = ny * width + nx;
        if (visited[idx]) continue;
        visited[idx] = 1;
        queue.push({ x: nx, y: ny });
      }
    }
    return null;
  };

  /** Moves a unit to the nearest passable tile nobody stands on. */
  const toFreeTile = (unit: BattleUnit) => {
    const free = findNearestFreeTile(unit);
    if (free) {
      unit.x = free.x;
      unit.y = free.y;
    }
  };

  // Build initial BattleUnits
  const units: BattleUnit[] = [];

  deployedHeroIds.forEach((heroId, idx) => {
    const slot = stage.deploySlots[idx] ?? stage.deploySlots[0];
    const rh = campaign.roster.find((r) => r.heroId === heroId);
    const tpl = HERO_MAP[heroId];
    if (!rh || !tpl || !slot) return;
    const weapon = cloneEq(getEquipmentByUid(campaign, rh.weaponUid));
    const armor = cloneEq(getEquipmentByUid(campaign, rh.armorUid));
    const accessory = cloneEq(getEquipmentByUid(campaign, rh.accessoryUid));
    const { maxHp, maxMp } = computeUnitMaxHpMp(
      tpl.baseHp,
      tpl.baseMp,
      tpl.classId,
      rh.level,
      weapon,
      armor,
      accessory,
    );
    // In Stage 2 (江州劫法場), Song Jiang starts wounded on the execution plaza!
    const startHp =
      stage.id === 'stage_2_jiangzhou' && heroId === 'songjiang'
        ? Math.round(maxHp * 0.65)
        : maxHp;

    const unit: BattleUnit = {
      uid: `p_${heroId}`,
      heroId,
      name: tpl.name,
      nickname: tpl.nickname,
      classId: tpl.classId,
      faction: 'player',
      level: rh.level,
      exp: rh.exp,
      x: slot.x,
      y: slot.y,
      facing: 'right',
      hp: startHp,
      maxHp,
      mp: maxMp,
      maxMp,
      baseStats: stage.maimed === heroId ? { ...tpl.baseStats, force: Math.round(tpl.baseStats.force * 0.75) } : tpl.baseStats,
      disguised: stage.disguise?.heroes.includes(heroId),
      weapon,
      armor,
      accessory,
      acted: false,
      moved: false,
      alive: true,
      isEssential: heroId === 'songjiang',
      afloat: stage.swimmers?.includes(heroId),
      aiMode: 'aggressive',
      statuses: [],
    };
    if (getUnitAt(units, unit.x, unit.y)) {
      const free = findNearestFreeTile(unit);
      if (free) [unit.x, unit.y] = [free.x, free.y];
    }
    units.push(unit);
  });

  for (const ally of stage.allySpawns ?? []) {
    units.push(spawnUnitFromTemplate(ally));
  }
  for (const enemy of stage.enemySpawns) {
    units.push(spawnUnitFromTemplate(enemy));
  }

  let turn = 1;
  let phase: 'player' | 'ally' | 'enemy' = 'player';
  let uiMode: UIMode = 'idle';
  let selectedUnit: BattleUnit | null = null;
  let originPosBeforeMove: GridPoint | null = null;
  let hoverTile: GridPoint | null = null;
  let lastSelected: BattleUnit | null = null;
  let autoNext = loadAutoNext();
  const autoNextLabel = () => `自動換人：${autoNext ? '開' : '關'}`;
  let reachableMap = new Map<string, { cost: number; parent: GridPoint | null }>();
  let attackTiles = new Set<string>();
  let strategyTiles = new Set<string>();
  let activeSkill: StrategySkill | null = null;
  const firedTriggers = new Set<string>();
  const battleLogs: string[] = [`【${stage.name}】開戰！目標：${stage.victoryText}`];
  let logListEl: HTMLElement | null = null;

  const renderLogList = () => {
    if (!logListEl) return;
    logListEl.innerHTML = battleLogs.map((l) => `<div class="battle-log-entry">${l}</div>`).join('');
  };

  const addLog = (msg: string) => {
    battleLogs.unshift(msg);
    if (battleLogs.length > 40) battleLogs.pop();
    renderLogList();
  };

  const mechanicTips = {
    escape: `敵軍會逃離戰場，逃走超過 ${stage.escapeLimit} 人即告戰敗`,
    mark: '敵方神射手每回合點名一人，回合結束時放箭；讓他躲到樹林、山地或城牆等掩蔽後即可避開',
    morale: `擊破敵兵可打擊軍心：低於 ${MORALE_SHAKEN} 敵軍攻擊下降，低於 ${MORALE_BREAKING} 傷兵可能倒戈，降到 ${MORALE_ROUT} 主將敗走`,
    disguise: `疑心每回合上升，靠近${HERO_MAP[stage.disguise?.watchman ?? '']?.name ?? '敵將'}時升得更快，滿 ${SUSPICION_LIMIT} 臥底便會敗露；臥底出手也會亮明身分`,
    hostages: '走到被押文官身旁即可護送離場；每救出一人，敵軍主將受到的傷害就提高',
    array: '太陽、太陰兩處陣眼每 3 回合輪流強化敵軍；先擊敗守陣眼的敵將，主將的護體才會減弱',
    wind: '風向每 3 回合轉變一次；順風時才適合放火船，逆風會燒到自己',
  };

  // Mount static battle layout shell
  container.innerHTML = `
    <div class="battle-screen">
      <div class="koei-panel battle-topbar">
        <div class="battle-topbar-left">
          <strong style="font-size:16px;color:#f5d888">${stage.name}</strong>
          <span id="hud-turn" class="turn-pill">第 1 / ${stage.turnLimit} 回合・我軍階段</span>
          <span class="weather-pill">天候：${WEATHER_NAMES[weather]}</span>
          ${stage.escapeLimit !== undefined ? '<span id="hud-escape" class="weather-pill" data-tip="${mechanicTips.escape}"></span>' : ''}
          ${stage.sniper ? '<span id="hud-mark" class="weather-pill" data-tip="${mechanicTips.mark}"></span>' : ''}
          ${stage.morale ? '<span id="hud-morale" class="weather-pill" data-tip="${mechanicTips.morale}"></span>' : ''}
          ${stage.disguise ? '<span id="hud-disguise" class="weather-pill" data-tip="${mechanicTips.disguise}"></span>' : ''}
          ${stage.hostages ? '<span id="hud-hostages" class="weather-pill" data-tip="${mechanicTips.hostages}"></span>' : ''}
          ${stage.starArray ? '<span id="hud-array" class="weather-pill" data-tip="${mechanicTips.array}"></span>' : ''}
          ${stage.shiftingWind ? '<span id="hud-wind" class="weather-pill" data-tip="${mechanicTips.wind}"></span>' : ''}
          <span style="font-size:12.5px;color:#c7b89c">勝利：${stage.victoryText}</span>
        </div>
        <div style="display:flex;gap:8px;align-items:center">
          <button id="btn-battle-hint" class="btn btn-gold btn-small" data-tip="查看現在該做什麼、勝敗條件與本戰機關">提示</button>
          <button id="btn-end-turn" data-tip="結束我軍回合，輪到友軍與敵軍；還沒行動的好漢本回合不再行動" class="btn btn-primary btn-small">結束回合</button>
          <button id="btn-battle-bgm" data-tip="開啟或關閉背景音樂" class="btn btn-small">${soundEngine.isBgmEnabled() ? '音樂：開' : '音樂：關'}</button>
          <button id="btn-retreat-camp" data-tip="放棄這一戰回到營帳，戰場上的進度不保留" class="btn btn-small">返回營帳</button>
        </div>
      </div>

      <div class="battle-main">
        <div class="koei-panel battle-canvas-stage">
          <div id="battle-canvas-wrap" class="battle-canvas-wrap">
            <div id="hd2d-host" class="hd2d-host"></div>
            <div id="action-menu-host"></div>
            <div class="koei-panel camera-controls-bar">
              <button id="btn-cancel" data-tip="取消目前操作，退回上一步" class="btn btn-small">取消</button>
              <button id="btn-cam-reset" data-tip="把鏡頭的位置與縮放恢復原狀" class="btn btn-small">重置縮放</button>
              <button id="btn-auto-next" class="btn btn-small" data-tip="開啟時，一名好漢行動完畢會自動選取下一名">${autoNextLabel()}</button>
              <span style="font-size:11.5px;color:#cbb896;padding:0 4px">拖曳移動・<span class="mouse-hint">滾輪縮放・右鍵取消</span><span class="touch-hint">雙指縮放</span></span>
            </div>
          </div>
        </div>
        <div class="battle-side">
          <div class="koei-panel minimap-card"><canvas id="minimap" class="minimap" aria-label="小地圖，點按可移動視野"></canvas></div>
          <div id="battle-sidebar" class="battle-sidebar"></div>
        </div>
      </div>
    </div>
    <div id="battle-overlay-host"></div>
  `;

  const canvasWrap = container.querySelector('#battle-canvas-wrap') as HTMLElement;
  const hd2dHost = container.querySelector('#hd2d-host') as HTMLElement;
  const actionMenuHost = container.querySelector('#action-menu-host') as HTMLElement;
  actionMenuHost.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    handleCancel();
  });
  const cameraBarEl = container.querySelector('.camera-controls-bar') as HTMLElement | null;
  const sidebarHost = container.querySelector('#battle-sidebar') as HTMLElement;
  const overlayHost = container.querySelector('#battle-overlay-host') as HTMLElement;
  const turnHudEl = container.querySelector('#hud-turn') as HTMLElement;
  const btnEndTurn = container.querySelector('#btn-end-turn') as HTMLButtonElement;

  let actionMenuEl: HTMLElement | null = null;
  let lastMenuX = Number.NaN;
  let lastMenuY = Number.NaN;
  let positionActionMenu: (force?: boolean) => void = () => {};

  // Mount stable sidebar slots once so hovering tiles never destroys `.battle-log` scroll position
  sidebarHost.innerHTML = `
    <div id="sb-forecast"></div>
    <div id="sb-unit"></div>
    <div id="sb-terrain"></div>
    <div class="koei-panel side-card" style="flex:1;display:flex;flex-direction:column;min-height:110px">
      <div class="side-card-title"><span>戰況軍報</span><span class="mouse-hint" style="font-size:11px;color:#b8a68a">右鍵取消操作</span></div>
      <div id="sb-log-list" class="battle-log"></div>
    </div>
  `;
  const sbForecastEl = sidebarHost.querySelector('#sb-forecast') as HTMLElement;
  const sbUnitEl = sidebarHost.querySelector('#sb-unit') as HTMLElement;
  const sbTerrainEl = sidebarHost.querySelector('#sb-terrain') as HTMLElement;
  logListEl = sidebarHost.querySelector('#sb-log-list') as HTMLElement;
  renderLogList();

  const renderer = new HD2DBattleRenderer(hd2dHost, {
    onTileClick: (pt, touch) => void handleTileClick(pt, touch),
    onTileHover: (pt) => handleTileHover(pt),
    onRightClick: () => handleCancel(),
    onAfterRender: () => positionActionMenu(),
  });
  // The browser checks drive the shipped build through this, so it is not limited to development
  (window as unknown as { __hd2dRenderer?: HD2DBattleRenderer }).__hd2dRenderer = renderer;

  renderer.attachMinimap(container.querySelector('#minimap') as HTMLCanvasElement);

  const onBattleKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && !overlayHost.querySelector('dialog')) handleCancel();
  };
  window.addEventListener('keydown', onBattleKeyDown);

  const cleanupBattle = () => {
    if (left) return;
    left = true;
    uiMode = 'ended';
    for (const id of pendingTimers) window.clearTimeout(id);
    pendingTimers.clear();
    window.removeEventListener('keydown', onBattleKeyDown);
    overlayHost.innerHTML = '';
    const win = window as unknown as { __hd2dRenderer?: HD2DBattleRenderer };
    if (win.__hd2dRenderer === renderer) delete win.__hd2dRenderer;
    renderer.stop();
  };

  let warnTiles = new Set<string>();
  let fleeRouteTiles = new Set<string>();
  const hiddenPits = new Set((stage.scenery ?? []).filter((s) => s.art === 'pit').map((s) => `${s.x},${s.y}`));
  const shownProps = new Set<string>();
  const stageChests = stage.chests ?? [];
  const openedChests = new Set<string>(
    stageChests.filter((c) => Boolean(campaign.storyFlags[`chest_${c.id}`])).map((c) => c.id),
  );
  const sessionOpenedChests: string[] = [];
  const getUnopenedChestAt = (x: number, y: number) =>
    stageChests.find((c) => c.x === x && c.y === y && !openedChests.has(c.id));
  let fleeTile: GridPoint | undefined;
  let fledCount = 0;
  const mood = echoOf(campaign.storyFlags, stage.morale?.moods);
  const fullMorale = mood?.start ?? 100;
  let morale = fullMorale;
  const mourned = new Set<string>();
  const loseMorale = (amount: number) => {
    morale = Math.max(0, Math.min(fullMorale, morale - amount));
  };
  const syncMorale = () => {
    if (!stage.morale) return;
    for (const u of units) {
      if (u.alive || u.faction !== 'enemy' || mourned.has(u.uid)) continue;
      mourned.add(u.uid);
      loseMorale(MORALE_PER_LOSS);
    }
    applyMorale(stage, units, morale, mood);
    const el = container.querySelector('#hud-morale');
    if (el) el.textContent = `⚑ 禁軍軍心 ${morale}（${morale <= MORALE_ROUT ? '崩潰' : morale < MORALE_BREAKING ? (mood?.unyielding ? '死戰不降' : '傷兵倒戈') : morale < MORALE_SHAKEN ? '動搖，攻擊↓' : '穩固'}）`;
  };
  const changeSides = (u: BattleUnit) => {
    defect(u);
    loseMorale(MORALE_PER_DEFECTOR);
    renderer.spawnFloatingText(u.x, u.y, '倒戈！', '#78e08f', 1.3);
    addLog(`🏳 ${u.name}倒戈，加入我軍！`);
  };
  let rescued = 0;
  const syncHostages = () => {
    applyHostages(stage, units, rescued);
    const el = container.querySelector('#hud-hostages');
    if (el) el.textContent = `👥 百官 被押 ${units.filter(isHostage).length}・獲救 ${rescued}｜${HERO_MAP[stage.bossHeroId!].name}只受 ${Math.round((units.find((u) => u.isBoss)?.ward ?? 1) * 100)}% 傷害`;
  };
  let suspicion = 0;
  const syncDisguise = () => {
    const el = container.querySelector('#hud-disguise');
    if (!el || !stage.disguise) return;
    const spies = undercover(units);
    el.textContent = spies.length === 0
      ? '🎭 臥底已亮明身分'
      : `🎭 疑心 ${suspicion} / ${SUSPICION_LIMIT}（回合結束 +${suspicionGrowth(units, stage.disguise.watchman)}）`;
  };
  /** The hero drops his disguise, which casts doubt on whoever is still under cover. */
  const unmask = (u: BattleUnit) => {
    if (!u.disguised) return;
    u.disguised = false;
    renderer.spawnFloatingText(u.x, u.y, '亮明身分！', '#d0a6ff', 1.25);
    addLog(`🎭 ${u.name}亮明身分！`);
    if (undercover(units).length > 0) suspicion = Math.min(SUSPICION_LIMIT, suspicion + SUSPICION_ON_REVEAL);
  };
  let burning = { tiles: [] as GridPoint[], turns: 0 };
  let marked: BattleUnit | undefined;
  const bowman = () => units.find((u) => u.alive && u.uid === stage.sniper?.uid);
  /** The marked hero, as long as the bowman can still see him. */
  const exposedMark = () => {
    const from = bowman();
    return from && marked?.alive && !inCover(from, marked, grid) ? marked : undefined;
  };
  const markFleeRoute = (u: BattleUnit, goal: GridPoint) => {
    const routes = computeReachableTiles(u, 98, grid, []);
    fleeRouteTiles = new Set(reconstructPath(routes, goal.x, goal.y).map((t) => `${t.x},${t.y}`));
  };
  const yielding = ({ ratio, near }: { ratio: number; near?: { heroId: string; reach: number } }) => {
    const speaker = near && units.find((u) => u.alive && u.heroId === near.heroId);
    return units.filter((u) => u.alive && u.faction === 'enemy' && !u.isBoss && u.hp <= u.maxHp * ratio && (!near || (speaker && manhattan(u, speaker) <= near.reach)));
  };
  let warnedBy: BattleTrigger | undefined;
  const fairWind = () => Math.floor((turn - 1) / 3) % 2 === 1;
  const syncStarArray = () => {
    applyStarArray(stage, units, turn);
    const array = starArrayState(stage, units, turn);
    if (!array || !stage.starArray) return;
    for (const eye of ['sun', 'moon'] as const) {
      const { x, y } = stage.starArray[eye].banner;
      if (array[eye]) shownProps.add(`${x},${y}`);
      else shownProps.delete(`${x},${y}`);
    }
    const el = container.querySelector('#hud-array');
    if (!el) return;
    const [eye, blessing] = array.sunRules ? ['☀ 太陽', '攻↑'] : ['☾ 太陰', '防↑'];
    const ruling = array.sunRules ? array.sun : array.moon;
    const shield = array.ward < 1 ? `主將護體：只受 ${array.ward * 100}% 傷害` : '護體已破！';
    el.textContent = `${eye}當值 ${ruling ? `遼軍${blessing}` : '（陣眼已破）'}・${array.turnsLeft} 回合後換陣｜${shield}`;
  };
  /** Where a watchman would take a closer look at a man in disguise. */
  const watchedTiles = () =>
    units
      .filter((u) => u.alive && u.faction === 'enemy' && u.heroId === stage.disguise?.watchman)
      .flatMap((u) => [-1, 0, 1].flatMap((dx) => [-1, 0, 1].map((dy) => ({ x: u.x + dx, y: u.y + dy }))))
      .filter((t) => TERRAIN_DATA[grid[t.y]?.[t.x]]?.passable)
      .map((t) => `${t.x},${t.y}`);
  const syncStageMechanics = () => {
    syncStarArray();
    syncMorale();
    syncDisguise();
    syncHostages();
    const from = bowman();
    const target = exposedMark();
    const markEl = container.querySelector('#hud-mark');
    if (markEl) {
      markEl.textContent = !from ? '🎯 龐萬春已除' : !marked?.alive ? '🎯 無人暴露' : `🎯 點名：${marked.name}（${target ? '暴露，快找掩蔽' : '已掩蔽'}）`;
    }
  };

  const syncCanvasState = (withMechanics = true) => {
    if (left) return;
    if (withMechanics) syncStageMechanics();
    const from = bowman();
    const target = exposedMark();
    const moveTiles = new Set<string>();
    if (uiMode === 'unit_selected') {
      for (const k of reachableMap.keys()) moveTiles.add(k);
    }

    let previewPath: GridPoint[] = [];
    if (uiMode === 'unit_selected' && hoverTile && moveTiles.has(`${hoverTile.x},${hoverTile.y}`)) {
      previewPath = reconstructPath(reachableMap, hoverTile.x, hoverTile.y);
    }

    const aoePreviewTiles = new Set<string>();
    if (
      uiMode === 'target_strategy' &&
      activeSkill &&
      hoverTile &&
      strategyTiles.has(`${hoverTile.x},${hoverTile.y}`)
    ) {
      for (const pt of getStrategyAoeTiles(hoverTile.x, hoverTile.y, activeSkill.aoe, width, height)) {
        aoePreviewTiles.add(`${pt.x},${pt.y}`);
      }
    }

    const combinedDanger = new Set<string>([...warnTiles, ...fleeRouteTiles]);
    if (target) {
      combinedDanger.add(`${target.x},${target.y}`);
    }
    if (burning.turns > 0) {
      for (const t of burning.tiles) combinedDanger.add(`${t.x},${t.y}`);
    }
    if (selectedUnit?.disguised) {
      for (const k of watchedTiles()) combinedDanger.add(k);
    }

    renderer.setState({
      grid,
      units,
      weather,
      paintedMap: stage.paintedMap,
      selectedUnitUid: selectedUnit?.uid ?? null,
      hoverTile,
      moveTiles,
      attackTiles: uiMode === 'target_attack' ? attackTiles : new Set(),
      // For the marked hero, the tiles in reach that the arrow cannot
      strategyTiles:
        uiMode === 'target_strategy'
          ? strategyTiles
          : new Set(from && marked && selectedUnit === marked ? [...moveTiles].filter((k) => { const [x, y] = k.split(',').map(Number); return inCover(from, { x, y }, grid); }) : []),
      aoePreviewTiles,
      previewPath,
      escapeTile: stage.escapeTile ?? fleeTile,
      shownProps,
      dangerTiles: combinedDanger,
      actionTiles: stage.triggers.flatMap((t) => ((t.type === 'tile_action' || t.type === 'hero_action') && t.tile && !firedTriggers.has(t.id) && !firedTriggers.has(t.cancelledBy ?? '') && (!t.needs || firedTriggers.has(t.needs)) ? [t.tile] : [])),
      scenery: stage.scenery,
      chests: stageChests.map((c) => ({ id: c.id, x: c.x, y: c.y, opened: openedChests.has(c.id) })),
    });
  };

  const setUiMode = (nextMode: UIMode) => {
    uiMode = nextMode;
    updateTopBar();
  };

  const updateTopBar = () => {
    const phaseLabel =
      phase === 'player' ? '我軍階段' : phase === 'ally' ? '友軍階段' : '敵軍階段';
    turnHudEl.textContent = `第 ${turn} / ${stage.turnLimit} 回合・${phaseLabel}`;
    btnEndTurn.disabled = phase !== 'player' || uiMode === 'busy' || uiMode === 'ended';
    const escapeEl = container.querySelector('#hud-escape');
    if (escapeEl) escapeEl.textContent = `已逃脫 ${fledCount} 人（最多 ${stage.escapeLimit} 人）`;
    const windEl = container.querySelector('#hud-wind');
    if (windEl) windEl.textContent = `${fairWind() ? '西風 ▶ 順風' : '◀ 東風 逆風'}（${3 - ((turn - 1) % 3)} 回合後轉向）`;
  };

  const showPhaseBanner = async (text: string, duration = 900) => {
    const el = document.createElement('div');
    el.className = 'phase-banner';
    el.textContent = text;
    overlayHost.appendChild(el);
    await sleep(duration);
    el.remove();
  };

  const showInBattleDialog = (script: StoryLine[]): Promise<void> => {
    const lines = linesFor(campaign.storyFlags, script);
    if (left) return new Promise(() => {}); // like sleep(): whatever was in progress stops here
    if (lines.length === 0) return Promise.resolve();
    const restoreView = renderer.holdView();
    return new Promise((resolve) => {
      let idx = 0;
      const backdrop = document.createElement('div');
      backdrop.className = 'battle-dialog-backdrop';
      const box = document.createElement('div');
      box.className = 'koei-panel battle-dialog-modal';
      const draw = () => {
        const line = lines[idx];
        const speaker = units.find((u) => u.alive && u.heroId === line.speakerId);
        if (speaker) renderer.revealTile(speaker);
        box.innerHTML = `
          <img class="pixel-img" src="${getHeroPortraitDataUrl(line.speakerId ?? 'narrator')}" style="width:86px;height:86px;border:2px solid #c9a354;flex-shrink:0" />
          <div style="flex:1">
            <div style="font-size:17px;font-weight:900;color:#f5d888">${line.speakerName} ${line.title ? `<span style="font-size:12px;color:#b8a68a">【${line.title}】</span>` : ''}</div>
            <div style="font-size:15.5px;line-height:1.65;margin-top:5px">${line.text}</div>
            <div style="font-size:11.5px;color:#e6c46e;text-align:right;margin-top:4px">點擊繼續（${idx + 1}/${lines.length}）▶</div>
          </div>
        `;
      };
      const advanceDialog = () => {
        if (left) return;
        soundEngine.play('cursor');
        idx += 1;
        if (idx >= lines.length) {
          backdrop.remove();
          restoreView();
          resolve();
        } else {
          draw();
        }
      };
      backdrop.addEventListener('click', advanceDialog);
      draw();
      backdrop.appendChild(box);
      overlayHost.appendChild(backdrop);
    });
  };

  const showDuelModal = (duel: DuelScript): Promise<void> => {
    soundEngine.play('duel_gong');
    return new Promise((resolve) => {
      let idx = 0;
      const backdrop = document.createElement('div');
      backdrop.className = 'modal-backdrop';
      const heroA = HERO_MAP[duel.heroAId];
      const heroB = HERO_MAP[duel.heroBId];

      const draw = () => {
        const line = duel.lines[idx];
        if (line.clash) {
          soundEngine.play('crit');
          renderer.triggerShake(7, 260);
        }
        backdrop.innerHTML = `
          <div class="koei-panel duel-modal">
            <div style="text-align:center;font-size:22px;font-weight:900;color:#ffd466;letter-spacing:0.15em">
              ⚔ 武將單挑・${duel.title} ⚔
            </div>
            <div class="duel-stage">
              <div class="duel-fighter">
                <img class="pixel-img" src="${getHeroPortraitDataUrl(duel.heroAId)}" />
                <strong style="color:#78b4ff">${heroA.name}</strong>
                <span style="font-size:12px;color:#b8a68a">${heroA.nickname}</span>
              </div>
              <div class="duel-vs">VS</div>
              <div class="duel-fighter">
                <img class="pixel-img" src="${getHeroPortraitDataUrl(duel.heroBId)}" />
                <strong style="color:#ff8a80">${heroB.name}</strong>
                <span style="font-size:12px;color:#b8a68a">${heroB.nickname}</span>
              </div>
            </div>
            <div style="background:rgba(0,0,0,0.45);border:1px solid #8a6b36;padding:14px 16px;min-height:92px">
              <div style="font-size:15px;font-weight:700;color:#f5d888;margin-bottom:5px">${line.speakerName}</div>
              <div style="font-size:16px;line-height:1.65">${line.text}</div>
            </div>
            <div style="display:flex;justify-content:flex-end">
              <button id="btn-duel-next" data-tip="繼續單挑" class="btn btn-primary">${idx + 1 < duel.lines.length ? '交鋒下一招 ▶' : '單挑分勝負！'}</button>
            </div>
          </div>
        `;
        backdrop.querySelector('#btn-duel-next')?.addEventListener('click', () => {
          idx += 1;
          if (idx >= duel.lines.length) {
            backdrop.remove();
            resolve();
          } else {
            draw();
          }
        });
      };

      draw();
      overlayHost.appendChild(backdrop);
    });
  };

  const applyStatus = (target: BattleUnit, type: BattleUnit['statuses'][number]['type'], turns: number) => {
    const existing = target.statuses.find((s) => s.type === type);
    if (existing) existing.turns = Math.max(existing.turns, turns);
    else target.statuses.push({ type, turns });
  };

  const canAct = (trig: BattleTrigger, unit: BattleUnit): boolean => {
    const { heroes = [], gathered, moraleBelow, tile, range = 0, effect } = trig;
    if (!heroes.includes(unit.heroId)) return false;
    if (moraleBelow !== undefined && morale >= ((effect?.kind === 'sway' && mood?.sway?.below) || moraleBelow)) return false;
    if (tile && manhattan(unit, tile) > range) return false;
    if (effect?.kind === 'sway' && listeners(unit, effect).length === 0) return false;
    if (effect?.kind === 'surrender' && yielding(effect).length === 0) return false;
    if (trig.afterFall && units.some((u) => u.alive && u.heroId === trig.afterFall)) return false;
    return gathered === undefined || (heroes.every((h) => units.some((u) => u.alive && u.heroId === h)) && comradesBeside(unit, units, heroes) >= gathered);
  };
  /** Who would change sides if this hero spoke up here. */
  const listeners = (speaker: BattleUnit, { reach, max }: { reach: number; max: number }) =>
    mood?.unyielding ? [] : waverers(units.filter((u) => manhattan(u, speaker) <= reach), mood?.sway?.max ?? max, 0.8);

  const findAvailableAdjacentTriggers = (unit: BattleUnit): BattleTrigger[] => {
    const available: BattleTrigger[] = [];
    for (const trig of stage.triggers) {
      if ((trig.once && firedTriggers.has(trig.id)) || firedTriggers.has(trig.cancelledBy ?? '') || (trig.needs && !firedTriggers.has(trig.needs))) continue;
      if (trig.type === 'tile_action' && trig.tile?.x === unit.x && trig.tile.y === unit.y && [trig.byHero ?? unit.heroId].flat().includes(unit.heroId)) {
        available.push(trig);
        continue;
      }
      if (trig.type === 'hero_action' && canAct(trig, unit)) {
        available.push(trig);
        continue;
      }
      if (trig.type !== 'adjacent_duel' && trig.type !== 'adjacent_talk') continue;
      if (trig.heroAId !== unit.heroId && trig.heroBId !== unit.heroId) continue;
      const partnerId = trig.heroAId === unit.heroId ? trig.heroBId : trig.heroAId;
      const partner = units.find((u) => u.alive && u.heroId === partnerId);
      if (partner && trig.flanked && !units.some((u) => u.alive && u !== unit && u.faction === 'player' && !u.disguised && manhattan(u, partner) === 1)) continue;
      if (partner && manhattan(unit, partner) <= (trig.range ?? 1)) {
        available.push(trig);
      }
    }
    return available;
  };

  const executeTrigger = async (trig: BattleTrigger) => {
    if (trig.once) firedTriggers.add(trig.id);
    if (trig.warns) {
      warnTiles = new Set(trig.warns.map((t) => `${t.x},${t.y}`));
      warnedBy = trig;
    }
    // The gun that was aiming has been taken
    if (warnedBy?.cancelledBy === trig.id) warnTiles = new Set();
    for (const t of trig.opens ?? []) {
      grid[t.y][t.x] = trig.opensAs ?? 'castle';
      shownProps.add(`${t.x},${t.y}`);
      renderer.revealTile(t);
    }
    if (trig.opens) syncCanvasState();
    if (trig.reinforcements) {
      for (const spawn of trig.reinforcements) {
        const unit = spawnUnitFromTemplate(spawn);
        toFreeTile(unit); // if someone already stands there
        units.push(unit);
        renderer.revealTile(unit);
      }
      syncCanvasState();
      soundEngine.play('step');
      await sleep(900);
    }
    if (trig.lines.length > 0) {
      await showInBattleDialog(trig.lines);
    }

    if (trig.duel) {
      await showDuelModal(trig.duel);
      const unitA = units.find((u) => u.alive && u.heroId === trig.duel!.heroAId);
      const unitB = units.find((u) => u.alive && u.heroId === trig.duel!.heroBId);

      if (unitA && unitB) {
        if (trig.duel.outcome === 'b_retreat') {
          unitB.hp = 0;
          unitB.alive = false;
          renderer.spawnFloatingText(unitB.x, unitB.y, '單挑敗退！', '#ff6b6b', 1.2);
          addLog(`⚔ 單挑大勝！${unitA.name}擊退${unitB.name}！`);
          awardExpWithLog(unitA, 75, 45, 0);
        } else if (trig.duel.outcome === 'b_weakened') {
          const dmg = Math.round(unitB.maxHp * 0.42 * (unitB.ward ?? 1));
          unitB.hp = Math.max(1, unitB.hp - dmg);
          applyStatus(unitB, 'defDown', 4);
          renderer.spawnFloatingText(unitB.x, unitB.y, `-${dmg} 破防！`, '#ffd466', 1.2);
          addLog(`⚔ 單挑震懾！${unitB.name}重傷 -${dmg} 且防禦大幅下降！`);
          awardExpWithLog(unitA, 55, 35, 0);
          if (trig.disarms) unitB.might = 0.5;
        } else if (trig.duel.outcome === 'a_buff_b_debuff') {
          applyStatus(unitA, 'atkUp', 4);
          applyStatus(unitA, 'defUp', 4);
          applyStatus(unitB, 'defDown', 4);
          const dmg = Math.round(unitB.maxHp * 0.28);
          unitB.hp = Math.max(1, unitB.hp - dmg);
          renderer.spawnFloatingText(unitA.x, unitA.y, '氣勢如虹！', '#78e08f', 1.15);
          renderer.spawnFloatingText(unitB.x, unitB.y, `-${dmg} 破防`, '#ffd466', 1.15);
          addLog(`⚔ 單挑占優！${unitA.name}攻防大增，${unitB.name}防禦動搖！`);
          awardExpWithLog(unitA, 60, 35, 20);
        } else if (trig.duel.outcome === 'draw') {
          for (const u of [unitA, unitB]) {
            const dmg = Math.round(u.maxHp * 0.25);
            u.hp = Math.max(1, u.hp - dmg);
            renderer.spawnFloatingText(u.x, u.y, `-${dmg} 力竭`, '#ffd466', 1.15);
          }
          applyStatus(unitB, 'confused', 3); // the first of these is used up before he would act
          addLog(`⚔ 不分勝負！${unitA.name}與${unitB.name}各自負傷，${unitB.name}兩回合內無力再戰！`);
          awardExpWithLog(unitA, 60, 35, 0);
        }
      }

      if (trig.duel.rewardGold) {
        spoilsGold += trig.duel.rewardGold;
        addLog(`💰 單挑戰利品：軍資 ${trig.duel.rewardGold} 兩（戰勝後入帳）！`);
      }
      if (trig.duel.rewardEquipmentId) {
        spoilsEquipmentIds.push(trig.duel.rewardEquipmentId);
        addLog(`🎁 單挑獲寶：水滸寶物【${EQUIPMENT_MAP[trig.duel.rewardEquipmentId]?.name}】（戰勝後入帳）！`);
      }
    }

    if (trig.effect) {
      if (trig.effect.kind === 'buff_faction') {
        for (const u of units) {
          if (u.alive && u.faction === trig.effect.faction) {
            applyStatus(u, trig.effect.status, trig.effect.turns);
            renderer.spawnFloatingText(u.x, u.y, '士氣高昂！', '#ffe066', 1);
          }
        }
        soundEngine.play('buff');
      } else if (trig.effect.kind === 'debuff_faction') {
        for (const u of units) {
          if (u.alive && u.faction === trig.effect.faction) {
            applyStatus(u, trig.effect.status, trig.effect.turns);
            renderer.spawnEffect('fire', u, u, 500);
            const burn = 18;
            u.hp = Math.max(1, u.hp - burn);
            renderer.spawnFloatingText(u.x, u.y, `-${burn} 防降`, '#ff8a5b', 1);
          }
        }
        soundEngine.play('fire');
        renderer.triggerShake(7, 300);
        addLog('🔥 內應舉火！敵軍全員灼傷且防禦下降！');
      } else if (trig.effect.kind === 'heal_unit') {
        const { heroId, amount } = trig.effect;
        const target = units.find((u) => u.alive && u.heroId === heroId);
        if (target) {
          target.hp = Math.min(target.maxHp, target.hp + amount);
          renderer.spawnEffect('heal', target, target);
          renderer.spawnFloatingText(target.x, target.y, `+${amount}`, '#63e6be', 1.15);
          soundEngine.play('heal');
        }
      } else if (trig.effect.kind === 'fire_trap') {
        const { damage, hooks, from, fx, boats, burns } = trig.effect;
        const adrift = boats && !fairWind();
        const tiles = adrift ? boats.backfire : trig.effect.tiles;
        const against = adrift ? 'player' : trig.effect.against;
        if (boats) {
          for (const y of new Set(tiles.map((t) => t.y))) {
            const row = tiles.filter((t) => t.y === y);
            renderer.spawnEffect('fireboat', boats.from, row[Math.floor(row.length / 2)], 1300);
          }
          soundEngine.play('fire');
          await sleep(1300);
          addLog(adrift ? '🔥 逆風倒捲！火船燒回自家碼頭！' : '🔥 火船順風直撞敵艦！');
        }
        if (from) {
          renderer.spawnEffect('muzzle', from, from, 420);
          soundEngine.play('cannon');
          renderer.triggerShake(6, 260);
          await sleep(320);
          for (const t of tiles) renderer.spawnEffect('shell', from, t, 850);
          await sleep(850);
        }
        if (against) warnTiles = new Set();
        if (fx === 'arrow') {
          soundEngine.play('bow');
          for (const t of tiles) {
            renderer.spawnEffect('arrow', { x: t.x + 3, y: t.y - 2 }, t, 540);
          }
          await sleep(460);
        }
        for (const t of tiles) {
          if (fx !== 'arrow') {
            renderer.spawnEffect(hooks ? 'slash' : (fx ?? 'fire'), t, t, 900);
          }
          const u = getUnitAt(units, t.x, t.y);
          if (!u || (u.faction === 'enemy') === (against === 'player')) continue;
          if (fx === 'arrow') renderer.spawnEffect('hit_spark', { x: t.x + 3, y: t.y - 2 }, t, 320);
          if (hooks) u.statuses = u.statuses.filter((s) => s.type !== 'defUp');
          u.hp = Math.max(1, u.hp - damage);
          applyStatus(u, 'defDown', 2);
          renderer.animateHit(u.uid, from ?? t, Boolean(hooks));
          renderer.spawnFloatingText(u.x, u.y, `-${damage}`, '#ff8a5b', 1.2);
        }
        const trapSfx = hooks
          ? 'crit'
          : fx === 'arrow'
            ? 'hit'
            : fx === 'water' || fx === 'earth' || fx === 'thunder'
              ? fx
              : from
                ? 'cannon'
                : 'fire';
        soundEngine.play(trapSfx);
        renderer.triggerShake(8, 420);
        if (burns) {
          burning = { tiles, turns: burns };
          for (const t of tiles) shownProps.add(`${t.x},${t.y}`);
        }
        await sleep(fx === 'arrow' ? 480 : 900);
      } else if (trig.effect.kind === 'sway') {
        const { effect } = trig;
        const speaker = units.find((u) => u.alive && u.heroId === effect.heroId);
        for (const u of speaker ? listeners(speaker, effect) : []) changeSides(u);
        soundEngine.play('buff');
      } else if (trig.effect.kind === 'surrender') {
        const { gold } = trig.effect;
        const surrendered = yielding(trig.effect);
        for (const u of surrendered) {
          u.alive = false;
          renderer.spawnFloatingText(u.x, u.y, '棄械歸降！', '#ffe066', 1.15);
        }
        spoilsGold += gold * surrendered.length;
        soundEngine.play('buff');
        addLog(`🏳 ${surrendered.length} 名敵兵棄械歸降，繳得軍資 ${gold * surrendered.length} 兩（戰勝後入帳）！`);
      } else if (trig.effect.kind === 'maim') {
        const { heroId, rouses } = trig.effect;
        const hurt = units.find((u) => u.alive && u.heroId === heroId);
        const friend = units.find((u) => u.alive && u.heroId === rouses);
        if (hurt) {
          const dmg = Math.min(hurt.hp - 1, Math.round(hurt.maxHp * 0.35));
          hurt.hp -= dmg;
          hurt.baseStats = { ...hurt.baseStats, force: Math.round(hurt.baseStats.force * 0.75) };
          renderer.spawnEffect('crit_slash', hurt, hurt, 650);
          renderer.animateHit(hurt.uid, hurt, true);
          renderer.spawnFloatingText(hurt.x, hurt.y, `-${dmg} 斷臂！`, '#ff6b6b', 1.35);
          renderer.triggerShake(8, 420);
          soundEngine.play('crit');
          addLog(`🩸 ${hurt.name}左臂被流星錘擊斷，武力大減！`);
          await sleep(900);
        }
        if (friend) {
          applyStatus(friend, 'atkUp', 4);
          applyStatus(friend, 'defUp', 4);
          renderer.spawnFloatingText(friend.x, friend.y, '怒髮衝冠！', '#ffe066', 1.2);
          addLog(`🔥 ${friend.name}目睹兄弟重傷，攻防大增！`);
        }
      } else if (trig.effect.kind === 'reveal_pits') {
        for (const k of hiddenPits) shownProps.add(k);
        hiddenPits.clear();
        addLog('🕳 陷坑盡數標出，可放心通過！');
      } else if (trig.effect.kind === 'send') {
        const { uids, goal } = trig.effect;
        for (const u of units.filter((x) => x.alive && uids.includes(x.uid))) {
          u.goal = goal;
          u.fleeing = u.isBoss || stage.escapeLimit !== undefined;
          if (u.isBoss) {
            u.afloat = Boolean(stage.swimmers && !stage.morale);
            fleeTile = goal;
            markFleeRoute(u, goal);
          } else {
            u.aiMode = 'aggressive';
          }
          renderer.spawnFloatingText(u.x, u.y, '！', '#ffd466', 1.4);
        }
      } else if (trig.effect.kind === 'reward_gold') {
        spoilsGold += trig.effect.amount;
        addLog(`💰 軍資 ${trig.effect.amount} 兩（戰勝後入帳）！`);
      }
    }

    if (trig.douses) {
      for (const t of burning.tiles) shownProps.delete(`${t.x},${t.y}`);
      burning = { tiles: [], turns: 0 };
    }

    if (trig.enemyMight) for (const u of units) if (u.faction === 'enemy') u.might = trig.enemyMight;

    if (trig.morale) {
      loseMorale(trig.morale);
      addLog(`⚑ 禁軍軍心大跌 ${trig.morale}！`);
    }

    // Whoever fell through the ice scrambles to the bank
    for (const t of trig.opens ?? []) {
      const u = getUnitAt(units, t.x, t.y);
      if (u && !u.afloat && !TERRAIN_DATA[grid[t.y][t.x]].passable) toFreeTile(u);
    }
    const runner = trig.opens && units.find((u) => u.alive && u.isBoss && u.fleeing);
    if (runner && fleeTile) markFleeRoute(runner, fleeTile);

    syncCanvasState();
    renderSidebar();
  };

  const awardExpWithLog = (unit: BattleUnit, baseExp: number, wExp: number, aExp: number) => {
    if (unit.faction !== 'player') return;
    const res = awardBattleExp(unit, baseExp, wExp, aExp);
    if (res.leveledUp) {
      soundEngine.play('levelup');
      renderer.spawnFloatingText(unit.x, unit.y, `LV UP! ${res.newLevel}`, '#ffe066', 1.25);
      addLog(`✨ ${unit.name}升級至 Lv.${res.newLevel}！`);
    }
    if (res.weaponLeveledUp && unit.weapon) {
      addLog(`⚔ ${unit.name}的【${EQUIPMENT_MAP[unit.weapon.templateId].name}】熟練升級至 Lv.${unit.weapon.level}！`);
    }
    if (res.armorLeveledUp && unit.armor) {
      addLog(`🛡 ${unit.name}的【${EQUIPMENT_MAP[unit.armor.templateId].name}】熟練升級至 Lv.${unit.armor.level}！`);
    }
  };

  const checkUnitDefeatedTriggers = async (defeated: BattleUnit) => {
    for (const trig of stage.triggers) {
      if (trig.once && firedTriggers.has(trig.id)) continue;
      if (trig.type === 'unit_defeated' && trig.targetHeroId === defeated.heroId) {
        await executeTrigger(trig);
      }
    }
  };

  const checkBattleEnd = (): boolean => {
    const fallenLeader = units.find((u) => u.isEssential && !u.alive);
    const allPlayersDead = units.filter((u) => u.faction === 'player' && u.alive).length === 0;
    if (fallenLeader || allPlayersDead || turn > stage.turnLimit) {
      setUiMode('ended');
      soundEngine.play('defeat');
      showResultModal(false, turn > stage.turnLimit ? '已超過回合上限，戰機盡失！' : fallenLeader?.faction === 'ally' ? `${fallenLeader.name}力戰而倒，殿門失守，官家已被挾持！` : '主帥宋江敗退，梁山義師被迫撤軍！');
      return true;
    }

    if (fleeTile && units.some((u) => u.alive && u.isBoss && u.x === fleeTile!.x && u.y === fleeTile!.y)) {
      setUiMode('ended');
      soundEngine.play('defeat');
      showResultModal(false, '敵軍主將已突圍逃脫，功虧一簣！');
      return true;
    }

    if (stage.escapeLimit !== undefined && fledCount > stage.escapeLimit) {
      setUiMode('ended');
      soundEngine.play('defeat');
      showResultModal(false, `已有 ${fledCount} 名官軍逃回濟州，截擊失敗！`);
      return true;
    }

    const livingEnemies = units.filter((u) => u.faction === 'enemy' && u.alive);
    const bossDead = stage.bossHeroId
      ? !units.some((u) => u.heroId === stage.bossHeroId && u.alive)
      : false;
    const songJiang = units.find((u) => u.heroId === 'songjiang' && u.alive);
    const escaped =
      Boolean(stage.escapeTile && songJiang && songJiang.x === stage.escapeTile.x && songJiang.y === stage.escapeTile.y);

    let won = false;
    let reason = '';
    if (stage.victoryCondition === 'defeat_boss' && (bossDead || livingEnemies.length === 0)) {
      won = true;
      reason = '成功擊潰敵軍主將，大獲全勝！';
    } else if (stage.victoryCondition === 'rout_all' && livingEnemies.length === 0) {
      won = true;
      reason = '全殲敵軍，梁山軍威大振！';
    } else if (stage.victoryCondition === 'boss_or_escape' && (bossDead || escaped || livingEnemies.length === 0)) {
      won = true;
      reason = escaped ? '成功護送宋江突破重圍、抵達白龍廟渡口！' : '斬破敵酋黃文炳，江州法場大獲全勝！';
    }

    if (won) {
      setUiMode('ended');
      soundEngine.play('victory');
      syncBattleResultsToCampaign(campaign, units);
      campaign.consumables = { ...battleConsumables };

      const firstClear = !campaign.completedStages.includes(stage.id);
      const stageGoldEarned = firstClear ? stage.goldReward : Math.round(stage.goldReward * 0.25);
      const totalGoldEarned = stageGoldEarned + spoilsGold;
      campaign.gold += totalGoldEarned;

      const grantedGearNames: string[] = [];
      const grantGearOnceIfTreasure = (eqId: string) => {
        const tpl = EQUIPMENT_MAP[eqId];
        if (!tpl) return;
        if (tpl.rarity === 'treasure' && campaign.equipmentBag.some((e) => e.templateId === eqId)) {
          return;
        }
        if (addEquipmentToBag(campaign, eqId)) {
          grantedGearNames.push(tpl.name);
        }
      };

      for (const id of spoilsEquipmentIds) grantGearOnceIfTreasure(id);
      if (firstClear && stage.rewardEquipmentId) {
        grantGearOnceIfTreasure(stage.rewardEquipmentId);
      }
      if (firstClear) {
        campaign.completedStages.push(stage.id);
      }
      for (const chestId of sessionOpenedChests) {
        campaign.storyFlags[`chest_${chestId}`] = true;
      }
      saveCampaign(campaign);
      showResultModal(true, reason, {
        stageGoldEarned,
        spoilsGold,
        grantedGearNames,
        firstClear,
      });
      return true;
    }
    return false;
  };

  const showResultModal = (
    victory: boolean,
    reason: string,
    summary?: {
      stageGoldEarned: number;
      spoilsGold: number;
      grantedGearNames: string[];
      firstClear: boolean;
    },
  ) => {
    const backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML = `
      <div class="koei-panel" style="width:min(520px,92vw);padding:28px;text-align:center;display:flex;flex-direction:column;gap:14px">
        <div style="font-size:30px;font-weight:900;letter-spacing:0.2em;color:${victory ? '#ffd466' : '#ff6b6b'}">
          ${victory ? '凱 旋 大 捷' : '戰 敗 撤 退'}
        </div>
        <div style="font-size:15px;color:#e6dac4;line-height:1.6">${reason}</div>
        ${
          victory && summary
            ? `<div style="background:rgba(0,0,0,0.35);border:1px solid #7d5f2c;padding:12px;font-size:14px;color:#ffe499">
                <div>${summary.firstClear ? '戰役賞金' : '重戰犒賞'}：+${summary.stageGoldEarned} 兩${summary.spoilsGold > 0 ? `（另得戰利品 +${summary.spoilsGold} 兩）` : ''}</div>
                ${summary.grantedGearNames.length > 0 ? `<div style="margin-top:4px">獲得寶物：${summary.grantedGearNames.map((n) => `【${n}】`).join(' ')}</div>` : ''}
                <div style="margin-top:4px;font-size:12.5px;color:#b8a68a">所有參戰好漢等級、經驗與裝備熟練度已儲存！</div>
              </div>`
            : ''
        }
        <div style="display:flex;justify-content:center;gap:12px;margin-top:6px">
          <button id="btn-result-confirm" data-tip="${victory ? '儲存戰果，繼續看劇情' : '回營帳調整陣容與裝備後再戰'}" class="btn ${victory ? 'btn-primary' : 'btn-gold'}">
            ${victory ? '進入戰後劇情 ▶' : '返回營帳重整旗鼓'}
          </button>
        </div>
      </div>
    `;
    backdrop.querySelector('#btn-result-confirm')?.addEventListener('click', () => {
      cleanupBattle();
      backdrop.remove();
      if (victory) callbacks.onVictory();
      else callbacks.onDefeat();
    });
    overlayHost.appendChild(backdrop);
  };

  // === Combat Execution ===
  const performPhysicalAttack = async (attacker: BattleUnit, defender: BattleUnit) => {
    setUiMode('busy');
    clearActionMenu();
    attacker.facing = defender.x < attacker.x ? 'left' : defender.x > attacker.x ? 'right' : attacker.facing;
    const fc = calculateAttackForecast(attacker, defender, grid);

    const doStrike = async (
      src: BattleUnit,
      dst: BattleUnit,
      dmgBase: number,
      hitPct: number,
      critPct: number,
      labelPrefix = '',
      flipSlash = false,
    ) => {
      const isBow = src.classId === 'archer';
      const isSpear = src.classId === 'lancer';
      const isHit = Math.random() * 100 <= hitPct;
      const isCrit = isHit && Math.random() * 100 < critPct;

      if (isBow) {
        renderer.animateLunge(src.uid, dst, 260, 'bow');
        soundEngine.play('bow');
        renderer.spawnEffect('arrow', src, dst, 340);
        await sleep(300);
      } else {
        renderer.animateLunge(src.uid, dst, 320, isSpear ? 'spear' : 'melee');
        soundEngine.play(isSpear ? 'thrust' : 'slash');
        const meleeFx = isCrit ? 'crit_slash' : isSpear ? 'thrust' : 'slash';
        renderer.spawnEffect(meleeFx, src, dst, isCrit ? 480 : 400, flipSlash);
        await sleep(isHit ? 140 : 125);
      }

      if (!isHit) {
        renderer.animateDodge(dst.uid, src);
        soundEngine.play('dodge');
        renderer.spawnFloatingText(dst.x, dst.y, '閃避！', '#cfd8e3', 1);
        addLog(`${src.name}攻擊${dst.name}，被靈巧閃避！`);
        await sleep(220);
        return;
      }

      const dmg = isCrit ? Math.round(dmgBase * 1.5) : dmgBase;
      dst.hp = Math.max(0, dst.hp - dmg);
      if (isBow) {
        renderer.spawnEffect(isCrit ? 'crit_slash' : 'hit_spark', src, dst, isCrit ? 460 : 300, flipSlash);
      }
      renderer.animateHit(dst.uid, src, isCrit);

      if (isCrit) {
        soundEngine.play('crit');
        renderer.triggerShake(7, 260);
        renderer.spawnFloatingText(dst.x, dst.y, `會心 -${dmg}!`, '#ffd43b', 1.3);
        addLog(`💥 ${src.name}使出會心一擊！對${dst.name}造成 ${dmg} 點重創！`);
      } else {
        soundEngine.play('hit');
        renderer.triggerShake(2.8, 110);
        renderer.spawnFloatingText(dst.x, dst.y, `${labelPrefix}-${dmg}`, '#ff6b6b', 1.05);
        addLog(`${src.name}攻擊${dst.name}，造成 ${dmg} 點傷害。`);
      }

      // A level-up heals, so a unit that was just killed must not gain exp.
      if (dst.hp > 0 && dst.faction === 'player') {
        awardExpWithLog(dst, 6, 0, 22);
      }
      if (dst.hp <= 0) {
        dst.alive = false;
        soundEngine.play('defeat');
        renderer.spawnFloatingText(dst.x, dst.y, '擊破！', '#ff8787', 1.2);
        addLog(`☠ ${dst.name}已被擊敗撤離戰場！`);
      }
      syncCanvasState();
      renderSidebar();
      await sleep(isCrit ? 320 : 260);
    };

    await doStrike(attacker, defender, fc.attackerDamage, fc.attackerHit, fc.attackerCrit);

    if (defender.alive && fc.attackerDouble) {
      await doStrike(attacker, defender, Math.round(fc.attackerDamage * 0.85), fc.attackerHit, fc.attackerCrit, '連擊 ', true);
    }

    if (!defender.alive) {
      awardExpWithLog(attacker, 46 + (defender.isBoss ? 30 : 0), 34, 0);
      await checkUnitDefeatedTriggers(defender);
    } else {
      awardExpWithLog(attacker, 22, 22, 0);
      if (fc.canCounter) {
        defender.facing = attacker.x < defender.x ? 'left' : attacker.x > defender.x ? 'right' : defender.facing;
        await doStrike(defender, attacker, fc.defenderDamage, fc.defenderHit, fc.defenderCrit, '反擊 ');
        if (!attacker.alive) {
          awardExpWithLog(defender, 46 + (attacker.isBoss ? 30 : 0), 34, 0);
          await checkUnitDefeatedTriggers(attacker);
        } else {
          awardExpWithLog(defender, 18, 18, 0);
        }
      }
    }

    unmask(attacker);
    attacker.acted = true;
    attacker.moved = true;
    selectedUnit = null;
    originPosBeforeMove = null;
    if (!checkBattleEnd() && phase === 'player') {
      setUiMode('idle');
      syncCanvasState();
      renderSidebar();
      checkAutoEndPlayerTurn();
    }
  };

  const performStrategy = async (caster: BattleUnit, skill: StrategySkill, centerX: number, centerY: number) => {
    setUiMode('busy');
    clearActionMenu();
    caster.mp = Math.max(0, caster.mp - skill.mpCost);
    const aoeTiles = getStrategyAoeTiles(centerX, centerY, skill.aoe, width, height);

    const targets = aoeTiles
      .map((pt) => getUnitAt(units, pt.x, pt.y))
      .filter((u): u is BattleUnit => {
        if (!u || !u.alive || (u.disguised && caster.faction === 'enemy') || spares(caster, u)) return false;
        if (caster.faction === 'player' && skill.effectType === 'damage' && isHostage(u)) return true; // fire and thunder pick nobody out
        return skill.targetFaction === 'ally'
          ? !isHostile(caster.faction, u.faction)
          : isHostile(caster.faction, u.faction);
      });

    if (skill.targetFaction === 'enemy') unmask(caster);
    const fxKind =
      skill.element === 'fire'
        ? 'fire'
        : skill.element === 'water'
          ? 'water'
          : skill.element === 'thunder'
            ? 'thunder'
            : skill.element === 'wind'
              ? 'wind'
              : skill.element === 'earth'
                ? 'earth'
                : skill.effectType === 'heal'
                  ? 'heal'
                  : skill.effectType.startsWith('debuff')
                    ? 'debuff'
                    : 'buff';
    soundEngine.play(fxKind);

    for (const pt of aoeTiles) {
      renderer.spawnEffect(fxKind, caster, pt, 520);
    }
    if (skill.effectType === 'damage') renderer.triggerShake(5, 220);
    await sleep(420);

    let defeatedCount = 0;
    for (const target of targets) {
      const fc = calculateStrategyForecast(caster, skill, target, grid, weather);
      if (!fc.terrainAllowed) continue;

      if (skill.effectType === 'heal') {
        target.hp = Math.min(target.maxHp, target.hp + fc.value);
        renderer.spawnFloatingText(target.x, target.y, `+${fc.value}`, '#63e6be', 1.15);
        addLog(`💚 ${caster.name}施放【${skill.name}】，${target.name}回復 ${fc.value} HP。`);
      } else if (skill.effectType === 'buff_atk') {
        applyStatus(target, 'atkUp', 3);
        renderer.spawnFloatingText(target.x, target.y, '攻擊上升！', '#ffe066', 1.05);
        addLog(`✨ ${caster.name}施放【${skill.name}】，${target.name}攻擊力提升！`);
      } else if (skill.effectType === 'buff_def') {
        applyStatus(target, 'defUp', 3);
        renderer.spawnFloatingText(target.x, target.y, '防禦上升！', '#74c0fc', 1.05);
        addLog(`🛡 ${caster.name}施放【${skill.name}】，${target.name}防禦力提升！`);
      } else if (skill.effectType === 'buff_move') {
        applyStatus(target, 'moveUp', 3);
        renderer.spawnFloatingText(target.x, target.y, '神行 +2！', '#74c0fc', 1.05);
        addLog(`💨 ${caster.name}施放【${skill.name}】，${target.name}移動力提升！`);
      } else if (skill.effectType === 'debuff_confuse') {
        if (Math.random() * 100 <= fc.hit) {
          applyStatus(target, 'confused', 2);
          renderer.spawnFloatingText(target.x, target.y, '混亂！', '#da77f2', 1.15);
          addLog(`🌀 ${caster.name}施放【${skill.name}】，${target.name}陷入混亂！`);
        } else {
          renderer.spawnFloatingText(target.x, target.y, '計策無效', '#cfd8e3', 0.95);
        }
      } else if (skill.effectType === 'debuff_def') {
        if (Math.random() * 100 <= fc.hit) {
          applyStatus(target, 'defDown', 3);
          renderer.spawnFloatingText(target.x, target.y, '防禦下降！', '#ffa94d', 1.1);
          addLog(`⬇ ${caster.name}施放【${skill.name}】，${target.name}防禦力下降！`);
        } else {
          renderer.spawnFloatingText(target.x, target.y, '計策無效', '#cfd8e3', 0.95);
        }
      } else if (skill.effectType === 'damage') {
        if (Math.random() * 100 <= fc.hit) {
          target.hp = Math.max(0, target.hp - fc.value);
          renderer.animateHit(target.uid, caster, false);
          renderer.spawnFloatingText(target.x, target.y, `-${fc.value}`, '#ff922b', 1.2);
          addLog(`🔥 ${caster.name}施放【${skill.name}】，對${target.name}造成 ${fc.value} 點策略傷害！`);
          if (target.hp <= 0) {
            if (isHostage(target)) addLog('⚠ 誤傷百官！此人已無法救回，也沒有賞金。');
            else defeatedCount += 1;
            target.alive = false;
            soundEngine.play('defeat');
            renderer.spawnFloatingText(target.x, target.y, '擊破！', '#ff8787', 1.2);
            addLog(`☠ ${target.name}敗退！`);
            await checkUnitDefeatedTriggers(target);
          }
        } else {
          renderer.spawnFloatingText(target.x, target.y, '抵抗！', '#cfd8e3', 0.95);
        }
      }
    }

    awardExpWithLog(caster, 24 + defeatedCount * 35, 24, 0);
    caster.acted = true;
    caster.moved = true;
    selectedUnit = null;
    originPosBeforeMove = null;
    activeSkill = null;

    await sleep(320);
    if (!checkBattleEnd() && phase === 'player') {
      setUiMode('idle');
      syncCanvasState();
      renderSidebar();
      checkAutoEndPlayerTurn();
    }
  };

  const performUseConsumable = (unit: BattleUnit, consumableId: string) => {
    const item = CONSUMABLE_MAP[consumableId];
    if (!item || (battleConsumables[consumableId] ?? 0) <= 0) return;
    battleConsumables[consumableId] -= 1;

    soundEngine.play('heal');
    renderer.spawnEffect('heal', unit, unit, 480);
    if (item.hpHeal) {
      unit.hp = Math.min(unit.maxHp, unit.hp + item.hpHeal);
      renderer.spawnFloatingText(unit.x, unit.y, `+${item.hpHeal} HP`, '#63e6be', 1.15);
    }
    if (item.mpHeal) {
      unit.mp = Math.min(unit.maxMp, unit.mp + item.mpHeal);
      renderer.spawnFloatingText(unit.x, unit.y, `+${item.mpHeal} MP`, '#74c0fc', 1.15);
    }
    if (item.cureStatus) {
      unit.statuses = unit.statuses.filter((s) => s.type !== 'confused' && s.type !== 'defDown');
      renderer.spawnFloatingText(unit.x, unit.y, '狀態淨化', '#a9e34b', 1.05);
    }
    if (item.buff) {
      applyStatus(unit, item.buff, 3);
      renderer.spawnFloatingText(unit.x, unit.y, '攻擊上升！', '#ffe066', 1.1);
    }

    addLog(`🍶 ${unit.name}使用了【${item.name}】。`);
    unit.acted = true;
    unit.moved = true;
    selectedUnit = null;
    originPosBeforeMove = null;
    clearActionMenu();
    setUiMode('idle');
    syncCanvasState();
    renderSidebar();
    if (!checkBattleEnd()) {
      checkAutoEndPlayerTurn();
    }
  };

  // === Player Input & Action Menu ===
  positionActionMenu = (force = false) => {
    const el = actionMenuEl;
    const unit = selectedUnit;
    if (!el || !unit) return;
    if (uiMode !== 'action_menu' && uiMode !== 'choose_strategy' && uiMode !== 'choose_item') return;

    const wrapW = canvasWrap.clientWidth;
    const wrapH = canvasWrap.clientHeight;
    if (wrapW <= 0 || wrapH <= 0) return;

    const menuW = el.offsetWidth;
    const menuH = el.offsetHeight;
    if (menuW <= 0 || menuH <= 0) return;

    const bounds = renderer.getUnitScreenBounds(unit.uid);
    let sx: number;
    let sy: number;
    let topY: number;
    let halfW: number;
    if (bounds) {
      ({ sx, sy, topY, halfW } = bounds);
    } else {
      const tilePt = renderer.getTileScreenCoords(unit.x, unit.y);
      if (!tilePt) return;
      const wrapRect = canvasWrap.getBoundingClientRect();
      sx = tilePt.clientX - wrapRect.left;
      sy = tilePt.clientY - wrapRect.top;
      topY = sy - 56;
      halfW = 24;
    }

    const pad = 8;
    const gap = 10;
    const rightX = sx + halfW + gap;
    const leftX = sx - halfW - gap - menuW;
    const rightFits = rightX + menuW <= wrapW - pad;
    const leftFits = leftX >= pad;

    let x: number;
    let y: number;
    let bottomReserve = pad;
    const getBottomReserve = (posX: number) => {
      if (cameraBarEl && cameraBarEl.offsetWidth > 0 && posX < cameraBarEl.offsetLeft + cameraBarEl.offsetWidth + pad) {
        const barReserve = wrapH - cameraBarEl.offsetTop + pad;
        if (wrapH >= menuH + barReserve + pad) {
          return barReserve;
        }
      }
      return pad;
    };

    if (rightFits || leftFits) {
      x = rightFits ? rightX : leftX;
      x = Math.max(pad, Math.min(x, Math.max(pad, wrapW - menuW - pad)));
      bottomReserve = getBottomReserve(x);
      const unitCenterY = (topY + sy) * 0.5;
      y = unitCenterY - menuH * 0.5;
    } else {
      // Neither side fits (narrow/mobile screens): center horizontally and place below HP bar or above head.
      x = Math.max(pad, Math.min(sx - menuW * 0.5, Math.max(pad, wrapW - menuW - pad)));
      bottomReserve = getBottomReserve(x);
      const belowY = sy + 20;
      const aboveY = topY - gap - menuH;
      const belowRoom = wrapH - bottomReserve - belowY;
      const aboveRoom = topY - gap - pad;
      if (belowY + menuH <= wrapH - bottomReserve) {
        y = belowY;
      } else if (aboveY >= pad) {
        y = aboveY;
      } else {
        y = belowRoom >= aboveRoom ? belowY : aboveY;
      }
    }
    y = Math.max(pad, Math.min(y, Math.max(pad, wrapH - menuH - bottomReserve)));

    const rx = Math.round(x);
    const ry = Math.round(y);
    if (!force && rx === lastMenuX && ry === lastMenuY) return;
    lastMenuX = rx;
    lastMenuY = ry;
    el.style.transform = `translate3d(${rx}px, ${ry}px, 0)`;
  };

  const clearActionMenu = () => {
    actionMenuEl = null;
    lastMenuX = Number.NaN;
    lastMenuY = Number.NaN;
    actionMenuHost.innerHTML = '';
  };

  const openActionMenu = (unit: BattleUnit) => {
    setUiMode('action_menu');
    const cls = UNIT_CLASSES[unit.classId];
    const atkGridPts = getAttackableTiles(unit.x, unit.y, cls.attackPattern, width, height);
    const hasEnemyInRange = atkGridPts.some((pt) => {
      const target = getUnitAt(units, pt.x, pt.y);
      return Boolean(target && isHostile(unit.faction, target.faction));
    });
    const learnedSkills = cls.skills
      .map((id) => STRATEGY_MAP[id])
      .filter((sk): sk is StrategySkill => Boolean(sk && unit.level >= sk.minLevel));
    const hasConsumables = CONSUMABLE_LIST.some((c) => (battleConsumables[c.id] ?? 0) > 0);
    const adjTriggers = findAvailableAdjacentTriggers(unit);
    const hostage = hostageBeside(units, unit);
    const chest = getUnopenedChestAt(unit.x, unit.y);
    const chestBadge = chest
      ? chest.equipmentId
        ? EQUIPMENT_MAP[chest.equipmentId]?.name ?? '裝備'
        : chest.consumableId
          ? `${CONSUMABLE_MAP[chest.consumableId]?.name ?? '道具'}×${chest.consumableCount ?? 1}`
          : `${chest.gold ?? 0} 兩`
      : '';
    const chestFullText = chest
      ? [
          chest.equipmentId ? EQUIPMENT_MAP[chest.equipmentId]?.name : '',
          chest.consumableId
            ? `${CONSUMABLE_MAP[chest.consumableId]?.name ?? ''}×${chest.consumableCount ?? 1}`
            : '',
          chest.gold ? `${chest.gold} 兩` : '',
        ]
          .filter(Boolean)
          .join('、')
      : '';

    const triggerButtonsHtml = adjTriggers
      .map((trig, idx) => {
        const trap = trig.effect?.kind === 'fire_trap' ? trig.effect.tiles : null;
        const backlash = trig.effect?.kind === 'fire_trap' && trig.effect.against === 'player';
        const falling = trig.effect?.kind === 'fire_trap' && trig.effect.fx === 'earth';
        const caught = trap?.filter((t) => {
          const u = getUnitAt(units, t.x, t.y);
          return u && (u.faction === 'enemy') !== backlash;
        }).length;
        const offer = trig.effect?.kind === 'surrender' ? trig.effect : null;
        const intoWind = trig.effect?.kind === 'fire_trap' && trig.effect.boats && !fairWind();
        const badge = intoWind
          ? '逆風！燒自己'
          : trap
            ? `${backlash ? (falling ? '我軍遭落石' : '我軍中箭') : '敵'} ${caught}`
            : offer
              ? `可降 ${yielding(offer).length}`
              : '★';
        return `<button class="btn action-btn duel-btn" data-trigger-idx="${idx}" data-tip="${trig.type === 'adjacent_duel' ? '與眼前的對手單挑' : trig.type === 'adjacent_talk' ? '與對方交談，可能改變戰局' : '執行此處的特殊行動'}；會用掉本回合行動">
            <span>${trig.label ?? (trig.type === 'adjacent_duel' ? '⚔ 發動單挑！' : '💬 戰場對話')}</span>
            <span>${badge}</span>
          </button>`;
      })
      .join('');

    actionMenuHost.innerHTML = `
      <div class="koei-panel action-menu-box">
        <div class="action-menu-title">${unit.name}・行動指令</div>
        ${chest ? `<button id="act-chest" class="btn action-btn duel-btn" data-tip="取得${chestFullText}，戰勝後入帳；會用掉本回合行動"><span>📦 開啟寶箱</span><span style="font-size:11px">${chestBadge}</span></button>` : ''}
        ${triggerButtonsHtml}
        ${hostage ? `<button id="act-escort" data-tip="把身旁的文官送離戰場，戰勝後加賞；會用掉本回合行動" class="btn action-btn duel-btn"><span>🤝 護送文官離場</span><span>+${stage.hostages!.gold} 兩</span></button>` : ''}
        <button id="act-attack" data-tip="${hasEnemyInRange ? '選擇射程內的敵人進行攻擊' : '射程內沒有敵人'}" class="btn action-btn" ${hasEnemyInRange ? '' : 'disabled'}>
          <span>攻擊</span><span style="font-size:11px;color:#b8a68a">${hasEnemyInRange ? '目標在內' : '無敵'}</span>
        </button>
        <button id="act-strategy" data-tip="${learnedSkills.length > 0 ? '消耗 MP 施展策略' : '此兵種或等級尚無可用策略'}" class="btn action-btn" ${learnedSkills.length > 0 ? '' : 'disabled'}>
          <span>策略</span><span style="font-size:11px;color:#74c0fc">MP ${unit.mp}</span>
        </button>
        <button id="act-item" data-tip="${hasConsumables ? '對自己使用補給品；會用掉本回合行動' : '沒有可用的補給品'}" class="btn action-btn" ${hasConsumables ? '' : 'disabled'}>
          <span>道具</span><span style="font-size:11px;color:#b8a68a">補給</span>
        </button>
        <button id="act-wait" data-tip="留在原地，結束這名好漢的行動" class="btn action-btn">
          <span>待機</span><span style="font-size:11px;color:#b8a68a">結束</span>
        </button>
        <button id="act-undo" data-tip="退回移動前的位置，重新選擇" class="btn action-btn" style="color:#ffb8a8">
          <span>取消／悔棋</span><span style="font-size:11px">右鍵</span>
        </button>
        <button id="act-end-turn" data-tip="不再指揮其他好漢，直接結束我軍回合" class="btn btn-primary action-btn">
          <span>結束回合</span><span style="font-size:11px">全軍</span>
        </button>
      </div>
    `;
    actionMenuEl = actionMenuHost.querySelector('.action-menu-box') as HTMLElement | null;
    positionActionMenu(true);

    const spendTurnOn = async (deed: () => void | Promise<void>) => {
      setUiMode('busy');
      clearActionMenu();
      await deed();
      unmask(unit);
      unit.acted = true;
      unit.moved = true;
      selectedUnit = null;
      originPosBeforeMove = null;
      if (!checkBattleEnd()) {
        setUiMode('idle');
        syncCanvasState();
        renderSidebar();
        checkAutoEndPlayerTurn();
      }
    };
    actionMenuHost.querySelectorAll('[data-trigger-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number((btn as HTMLElement).dataset.triggerIdx);
        const trig = adjTriggers[idx];
        if (trig) void spendTurnOn(() => executeTrigger(trig));
      });
    });
    actionMenuHost.querySelector('#act-chest')?.addEventListener('click', () => chest && void spendTurnOn(() => {
      openedChests.add(chest.id);
      sessionOpenedChests.push(chest.id);
      soundEngine.play('buff');
      const parts: string[] = [];
      if (chest.gold) {
        spoilsGold += chest.gold;
        parts.push(`${chest.gold} 兩`);
      }
      if (chest.equipmentId) {
        const eq = EQUIPMENT_MAP[chest.equipmentId];
        if (eq) {
          spoilsEquipmentIds.push(chest.equipmentId);
          parts.push(`【${eq.name}】`);
        }
      }
      if (chest.consumableId) {
        const item = CONSUMABLE_MAP[chest.consumableId];
        const count = chest.consumableCount ?? 1;
        if (item) {
          battleConsumables[chest.consumableId] = (battleConsumables[chest.consumableId] ?? 0) + count;
          parts.push(`${item.name}×${count}`);
        }
      }
      const rewardText = parts.join('、') || '寶物';
      renderer.spawnFloatingText(chest.x, chest.y, `獲得 ${rewardText}`, '#ffe066', 1.25);
      addLog(`📦 ${unit.name}開啟寶箱，獲得 ${rewardText}（戰勝後入帳）！`);
      awardExpWithLog(unit, 20, 0, 0);
    }));
    actionMenuHost.querySelector('#act-escort')?.addEventListener('click', () => hostage && void spendTurnOn(() => {
      hostage.alive = false;
      rescued += 1;
      spoilsGold += stage.hostages!.gold;
      soundEngine.play('buff');
      renderer.spawnFloatingText(hostage.x, hostage.y, '獲救！', '#78e08f', 1.3);
      addLog(`🤝 ${unit.name}護送一名文官脫險，加賞 ${stage.hostages!.gold} 兩（戰勝後入帳）！`);
      awardExpWithLog(unit, 30, 0, 0);
    }));

    actionMenuHost.querySelector('#act-attack')?.addEventListener('click', () => {
      soundEngine.play('select');
      clearActionMenu();
      attackTiles = new Set(atkGridPts.map((p) => `${p.x},${p.y}`));
      uiMode = 'target_attack';
      syncCanvasState();
    });

    actionMenuHost.querySelector('#act-strategy')?.addEventListener('click', () => {
      soundEngine.play('select');
      openStrategySubmenu(unit, learnedSkills);
    });

    actionMenuHost.querySelector('#act-item')?.addEventListener('click', () => {
      soundEngine.play('select');
      openItemSubmenu(unit);
    });

    actionMenuHost.querySelector('#act-wait')?.addEventListener('click', () => {
      soundEngine.play('cursor');
      unit.acted = true;
      unit.moved = true;
      selectedUnit = null;
      originPosBeforeMove = null;
      clearActionMenu();
      uiMode = 'idle';
      syncCanvasState();
      renderSidebar();
      if (!checkBattleEnd()) {
        checkAutoEndPlayerTurn();
      }
    });

    actionMenuHost.querySelector('#act-end-turn')?.addEventListener('click', () => {
      soundEngine.play('select');
      void endPlayerTurn();
    });

    actionMenuHost.querySelector('#act-undo')?.addEventListener('click', () => {
      handleCancel();
    });

    syncCanvasState();
  };

  const openStrategySubmenu = (unit: BattleUnit, skills: StrategySkill[]) => {
    uiMode = 'choose_strategy';
    actionMenuHost.innerHTML = `
      <div class="koei-panel action-menu-box" style="width:236px">
        <div class="action-menu-title">${unit.name}・選擇策略 (MP ${unit.mp})</div>
        ${skills
          .map(
            (sk) => `
          <button class="btn action-btn btn-pick-skill" data-skill="${sk.id}" ${unit.mp < sk.mpCost ? 'disabled' : ''} data-tip="${sk.description}${unit.mp < sk.mpCost ? '（MP 不足）' : ''}">
            <span>${sk.name}</span>
            <span style="font-size:11px;color:#74c0fc">${sk.mpCost} MP</span>
          </button>`,
          )
          .join('')}
        <button id="act-back-menu" data-tip="回到行動指令" class="btn action-btn" style="color:#ffb8a8"><span>返回指令</span><span>↩</span></button>
      </div>
    `;
    actionMenuEl = actionMenuHost.querySelector('.action-menu-box') as HTMLElement | null;
    positionActionMenu(true);

    actionMenuHost.querySelectorAll('.btn-pick-skill').forEach((btn) => {
      btn.addEventListener('click', () => {
        const sk = STRATEGY_MAP[(btn as HTMLElement).dataset.skill!];
        if (!sk) return;
        soundEngine.play('select');
        activeSkill = sk;
        clearActionMenu();
        const pts = getStrategyRangeTiles(
          unit.x,
          unit.y,
          sk.range,
          width,
          height,
          sk.targetFaction === 'ally',
        );
        strategyTiles = new Set(pts.map((p) => `${p.x},${p.y}`));
        uiMode = 'target_strategy';
        syncCanvasState();
      });
    });

    actionMenuHost.querySelector('#act-back-menu')?.addEventListener('click', () => {
      soundEngine.play('cancel');
      openActionMenu(unit);
    });
  };

  const openItemSubmenu = (unit: BattleUnit) => {
    uiMode = 'choose_item';
    const items = CONSUMABLE_LIST.filter((c) => (battleConsumables[c.id] ?? 0) > 0);
    actionMenuHost.innerHTML = `
      <div class="koei-panel action-menu-box" style="width:236px">
        <div class="action-menu-title">${unit.name}・使用道具</div>
        ${items
          .map(
            (c) => `
          <button class="btn action-btn btn-use-item" data-item="${c.id}" data-tip="${c.description}">
            <span>${c.name}</span>
            <span style="font-size:11px;color:#ffe066">×${battleConsumables[c.id]}</span>
          </button>`,
          )
          .join('')}
        <button id="act-back-menu" data-tip="回到行動指令" class="btn action-btn" style="color:#ffb8a8"><span>返回指令</span><span>↩</span></button>
      </div>
    `;
    actionMenuEl = actionMenuHost.querySelector('.action-menu-box') as HTMLElement | null;
    positionActionMenu(true);
    actionMenuHost.querySelectorAll('.btn-use-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = (btn as HTMLElement).dataset.item!;
        performUseConsumable(unit, id);
      });
    });
    actionMenuHost.querySelector('#act-back-menu')?.addEventListener('click', () => {
      soundEngine.play('cancel');
      openActionMenu(unit);
    });
  };

  const handleCancel = () => {
    aimed = '';
    if (phase !== 'player' || uiMode === 'busy' || uiMode === 'ended') return;
    if (uiMode === 'target_attack' || uiMode === 'choose_strategy' || uiMode === 'target_strategy' || uiMode === 'choose_item') {
      soundEngine.play('cancel');
      activeSkill = null;
      if (selectedUnit) openActionMenu(selectedUnit);
      return;
    }
    if (uiMode === 'action_menu' && selectedUnit) {
      soundEngine.play('cancel');
      if (!originPosBeforeMove) {
        addLog('🕳 身陷坑中，無法悔棋！');
        return;
      }
      selectedUnit.x = originPosBeforeMove.x;
      selectedUnit.y = originPosBeforeMove.y;
      clearActionMenu();
      uiMode = 'unit_selected';
      syncCanvasState();
      renderSidebar();
      return;
    }
    if (uiMode === 'unit_selected') {
      soundEngine.play('cancel');
      selectedUnit = null;
      originPosBeforeMove = null;
      uiMode = 'idle';
      syncCanvasState();
      renderSidebar();
    }
  };

  const canControlUnit = (u: BattleUnit | undefined): u is BattleUnit =>
    Boolean(u && u.alive && u.faction === 'player' && !u.acted && !hasStatus(u, 'confused'));

  const selectUnit = (unit: BattleUnit) => {
    selectedUnit = unit;
    lastSelected = unit;
    originPosBeforeMove = { x: unit.x, y: unit.y };
    const stats = computeUnitStats(unit, grid[unit.y][unit.x]);
    reachableMap = computeReachableTiles(unit, stats.move, grid, units);
    setUiMode('unit_selected');
    syncCanvasState();
    renderSidebar();
  };

  /** With auto-switching on, picks the next hero who can still act, going round from the last one. */
  const selectNextUnit = () => {
    if (!autoNext || phase !== 'player' || uiMode !== 'idle') return;
    const from = lastSelected ? units.indexOf(lastSelected) + 1 : 0;
    const next = [...units.slice(from), ...units.slice(0, from)].find(canControlUnit);
    if (!next) return;
    selectUnit(next);
    renderer.revealTile(next);
  };

  const handleTileHover = (pt: GridPoint | null) => {
    if (hoverTile?.x === pt?.x && hoverTile?.y === pt?.y) return;
    hoverTile = pt;
    syncCanvasState(false);
    renderSidebar();
  };

  /** Where a finger has aimed but not yet struck. */
  let aimed = '';
  const handleTileClick = async (pt: GridPoint, touch: boolean) => {
    if (touch) handleTileHover(pt);
    if (phase !== 'player' || uiMode === 'busy' || uiMode === 'ended') return;
    // A finger cannot hover, so the first tap shows the forecast and the second one strikes
    const targets = uiMode === 'target_attack' ? attackTiles : uiMode === 'target_strategy' ? strategyTiles : undefined;
    const aim = `${pt.x},${pt.y}`;
    if (touch && targets?.has(aim) && aimed !== aim && (uiMode === 'target_strategy' || getUnitAt(units, pt.x, pt.y))) {
      aimed = aim;
      soundEngine.play('cursor');
      renderer.spawnFloatingText(pt.x, pt.y, '再點一次出手', '#ffe066', 1);
      return;
    }
    aimed = '';

    const clickedUnit = getUnitAt(units, pt.x, pt.y);

    if (uiMode === 'idle') {
      if (canControlUnit(clickedUnit)) {
        soundEngine.play('select');
        selectUnit(clickedUnit);
      } else if (clickedUnit) {
        soundEngine.play('cursor');
        renderSidebar();
      }
      return;
    }

    if (uiMode === 'unit_selected' && selectedUnit) {
      const k = `${pt.x},${pt.y}`;
      if (reachableMap.has(k)) {
        let path = reconstructPath(reachableMap, pt.x, pt.y);
        const pit = path.findIndex((p) => hiddenPits.has(`${p.x},${p.y}`));
        if (pit > 0) path = path.slice(0, pit + 1);
        if (path.length > 1) {
          setUiMode('busy');
          soundEngine.play('step');
          const lastDirX = path[path.length - 1].x - path[path.length - 2].x;
          if (lastDirX < 0) selectedUnit.facing = 'left';
          if (lastDirX > 0) selectedUnit.facing = 'right';
          await renderer.animateMove(selectedUnit.uid, path, 75);
          if (left) return;
          ({ x: selectedUnit.x, y: selectedUnit.y } = path[path.length - 1]);
          if (pit > 0) {
            const k = `${selectedUnit.x},${selectedUnit.y}`;
            hiddenPits.delete(k);
            shownProps.add(k);
            selectedUnit.hp = Math.max(1, selectedUnit.hp - PIT_DAMAGE);
            applyStatus(selectedUnit, 'defDown', 2);
            originPosBeforeMove = null; // no taking back a fall
            soundEngine.play('crit');
            renderer.triggerShake(7, 300);
            renderer.spawnFloatingText(selectedUnit.x, selectedUnit.y, `陷坑 -${PIT_DAMAGE}`, '#ff8a5b', 1.2);
            addLog(`🕳 ${selectedUnit.name}誤踏陷坑，防禦下降！`);
          }
          syncCanvasState();
        }
        openActionMenu(selectedUnit);
        renderSidebar();
        return;
      }

      // Clicking another unacted, non-confused player unit switches selection immediately
      if (canControlUnit(clickedUnit) && clickedUnit.uid !== selectedUnit.uid) {
        soundEngine.play('select');
        selectUnit(clickedUnit);
        return;
      }

      handleCancel();
      return;
    }

    if (uiMode === 'target_attack' && selectedUnit) {
      const k = `${pt.x},${pt.y}`;
      if (attackTiles.has(k) && clickedUnit && isHostile(selectedUnit.faction, clickedUnit.faction)) {
        await performPhysicalAttack(selectedUnit, clickedUnit);
      } else {
        handleCancel();
      }
      return;
    }

    if (uiMode === 'target_strategy' && selectedUnit && activeSkill) {
      const k = `${pt.x},${pt.y}`;
      if (!strategyTiles.has(k)) {
        handleCancel();
        return;
      }
      const aoePts = getStrategyAoeTiles(pt.x, pt.y, activeSkill.aoe, width, height);
      const validTargets = aoePts
        .map((p) => getUnitAt(units, p.x, p.y))
        .filter((u): u is BattleUnit => {
          if (!u || !u.alive) return false;
          const factionOk =
            activeSkill!.targetFaction === 'ally'
              ? !isHostile(selectedUnit!.faction, u.faction)
              : isHostile(selectedUnit!.faction, u.faction);
          if (!factionOk) return false;
          return calculateStrategyForecast(selectedUnit!, activeSkill!, u, grid, weather).terrainAllowed;
        });

      if (validTargets.length > 0) {
        await performStrategy(selectedUnit, activeSkill, pt.x, pt.y);
      } else {
        soundEngine.play('cancel');
        addLog('⚠ 此位置沒有符合天候／地形條件的有效目標！');
      }
    }
  };

  // === Turn Lifecycle & AI ===
  const processFactionTurnStart = async (faction: 'player' | 'ally' | 'enemy') => {
    if (faction === 'player' && burning.turns > 0) {
      burning.turns -= 1;
      if (burning.turns === 0) for (const t of burning.tiles) shownProps.delete(`${t.x},${t.y}`);
    }
    for (const t of burning.turns > 0 ? burning.tiles : []) {
      const u = getUnitAt(units, t.x, t.y);
      if (u?.faction !== faction) continue;
      u.hp = Math.max(1, u.hp - 25);
      renderer.spawnFloatingText(u.x, u.y, '-25 灼傷', '#ff8a5b', 1.1);
    }
    if (faction === 'player' && stage.morale && turn > 1 && turn % 3 === 1 && !firedTriggers.has(stage.morale.banner) && !fleeTile) {
      const boss = units.find((u) => u.alive && u.isBoss);
      if (boss) {
        loseMorale(-MORALE_RALLY);
        renderer.spawnFloatingText(boss.x, boss.y, `斬逃兵！軍心 +${MORALE_RALLY}`, '#ff8a5b', 1.3);
        addLog(`⚔ ${boss.name}斬逃兵立威，禁軍軍心回升 ${MORALE_RALLY}！射倒帥旗才能制止他。`);
      }
    }
    for (const u of units) {
      if (!u.alive || u.faction !== faction) continue;
      u.acted = false;
      u.moved = false;

      // Tick statuses
      for (const st of u.statuses) st.turns -= 1;
      u.statuses = u.statuses.filter((s) => s.turns > 0);

      // Terrain healing (村莊 / 營寨 / 城樓) + Treasure regen
      const tInfo = TERRAIN_DATA[grid[u.y][u.x]];
      let hpGain = tInfo.healPercent > 0 ? Math.round((u.maxHp * tInfo.healPercent) / 100) : 0;
      if (unitHasSpecial(u, 'hp_regen')) hpGain += Math.round(u.maxHp * 0.14);
      if (hpGain > 0 && u.hp < u.maxHp) {
        const realGain = Math.min(u.maxHp - u.hp, hpGain);
        u.hp += realGain;
        renderer.spawnFloatingText(u.x, u.y, `+${realGain}`, '#63e6be', 0.95);
      }
      if (unitHasSpecial(u, 'mp_regen') && u.mp < u.maxMp) {
        u.mp = Math.min(u.maxMp, u.mp + 8);
      }
    }

    if (faction === 'player') {
      for (const trig of stage.triggers) {
        if (trig.once && firedTriggers.has(trig.id)) continue;
        if (trig.type === 'turn_start' && trig.turn === turn && !(trig.cancelledBy && firedTriggers.has(trig.cancelledBy))) {
          await executeTrigger(trig);
        }
      }
      const from = bowman();
      marked = from && pickMark(from, units, grid);
      if (marked) {
        renderer.spawnFloatingText(marked.x, marked.y, '🎯 被點名！', '#ff8a5b', 1.3);
        addLog(`🎯 ${from!.name}盯上了${marked.name}！回合結束前躲到屋舍、樹木或城牆後面。`);
        syncCanvasState();
      }
    }
  };

  const isEnded = () => uiMode === 'ended';

  const runAIPhase = async (faction: 'ally' | 'enemy') => {
    const actors = units.filter((u) => u.alive && u.faction === faction && !isHostage(u));
    if (actors.length === 0) return;

    phase = faction;
    uiMode = 'busy';
    updateTopBar();
    await showPhaseBanner(faction === 'ally' ? '友 軍 行 動' : '敵 軍 行 動', 780);
    await processFactionTurnStart(faction);
    syncCanvasState();

    for (const actor of actors) {
      if (!actor.alive || isEnded()) break;
      const decision = decideUnitAI(actor, units, grid, weather);
      const stats = computeUnitStats(actor, grid[actor.y][actor.x]);
      const reach = computeReachableTiles(actor, stats.move, grid, units);
      const destKey = `${decision.moveTo.x},${decision.moveTo.y}`;
      if ((decision.moveTo.x !== actor.x || decision.moveTo.y !== actor.y) && reach.has(destKey)) {
        const path = reconstructPath(reach, decision.moveTo.x, decision.moveTo.y);
        if (path.length > 1) {
          soundEngine.play('step');
          const dx = path[path.length - 1].x - path[path.length - 2].x;
          if (dx < 0) actor.facing = 'left';
          if (dx > 0) actor.facing = 'right';
          await renderer.animateMove(actor.uid, path, 68);
          if (left) return;
          actor.x = decision.moveTo.x;
          actor.y = decision.moveTo.y;
          syncCanvasState();
        }
      }

      const captor = actor.isBoss && fleeTile && stage.capture && units.find((u) => u.alive && u.heroId === stage.capture!.heroId && manhattan(u, actor) === 1);
      if (captor) {
        actor.alive = false;
        spoilsGold += stage.capture!.gold;
        soundEngine.play('crit');
        renderer.triggerShake(8, 420);
        renderer.spawnFloatingText(actor.x, actor.y, '截住！', '#ffe066', 1.5);
        addLog(`⛓ ${captor.name}獨臂截斷密道，${actor.name}無路可逃！朝廷加賞 ${stage.capture!.gold} 兩（戰勝後入帳）！`);
        syncCanvasState();
        await sleep(1100);
        checkBattleEnd();
        return;
      }

      if (actor.fleeing && actor.isBoss && fleeTile && actor.x === fleeTile.x && actor.y === fleeTile.y) {
        if (checkBattleEnd()) return;
      }

      if (actor.fleeing && !actor.isBoss && actor.x === actor.goal?.x && actor.y === actor.goal.y) {
        actor.alive = false;
        fledCount += 1;
        renderer.spawnFloatingText(actor.x, actor.y, '逃脫！', '#ff8a5b', 1.3);
        addLog(`💨 ${actor.name}逃往濟州！（${fledCount} / ${stage.escapeLimit}）`);
        syncCanvasState();
        updateTopBar();
        await sleep(500);
        if (checkBattleEnd()) return;
        continue;
      }

      const act = decision.action;
      if (act.type === 'attack') {
        const target = units.find((u) => u.uid === act.targetUid && u.alive);
        if (target) {
          await performPhysicalAttack(actor, target);
        }
      } else if (act.type === 'strategy') {
        const sk = STRATEGY_MAP[act.skillId];
        if (sk) {
          await performStrategy(actor, sk, act.targetX, act.targetY);
        }
      } else {
        actor.acted = true;
      }

      if (isEnded()) return;
      await sleep(140);
    }
  };

  /** At the end of our turn a broken army sheds its wounded, and at last its commander. */
  const settleMorale = async () => {
    if (!stage.morale) return;
    syncMorale();
    const turning = morale < MORALE_BREAKING && !mood?.unyielding ? waverers(units, 2) : [];
    if (turning.length > 0) {
      uiMode = 'busy';
      turning.forEach(changeSides);
      soundEngine.play('buff');
      syncCanvasState();
      await sleep(900);
    }
    const boss = units.find((u) => u.alive && u.isBoss);
    if (morale > MORALE_ROUT || fleeTile || !boss) return;
    uiMode = 'busy';
    await executeTrigger({
      id: 'morale_flee',
      type: 'hp_below',
      once: true,
      lines: [{ speakerId: boss.heroId, speakerName: boss.name, title: boss.nickname, text: '完了，全完了……備馬！快替本帥備馬！回京，回京！！' }],
      effect: { kind: 'send', uids: [boss.uid], goal: stage.morale.flee },
    });
    applyStatus(boss, 'confused', 3); // two turns lost in the panic: time to reach him
    syncCanvasState();
  };

  const raiseSuspicion = async () => {
    if (!stage.disguise || undercover(units).length === 0) return;
    suspicion = Math.min(SUSPICION_LIMIT, suspicion + suspicionGrowth(units, stage.disguise.watchman));
    if (suspicion >= SUSPICION_LIMIT) {
      uiMode = 'busy';
      const [first] = undercover(units);
      await showInBattleDialog([{ speakerId: stage.disguise.watchman, speakerName: '內侍衛士', text: '且慢！這兩人形跡可疑……是梁山的奸細！拿下！！' }]);
      undercover(units).forEach(unmask);
      renderer.revealTile(first);
    }
    syncCanvasState();
  };

  const looseMarkedArrow = async () => {
    const from = bowman();
    if (!from || !stage.sniper || !marked?.alive) return;
    uiMode = 'busy';
    const target = marked;
    const hit = exposedMark();
    from.facing = target.x < from.x ? 'left' : target.x > from.x ? 'right' : from.facing;
    renderer.animateLunge(from.uid, target, 280, 'bow');
    renderer.spawnEffect('arrow', from, target, 600);
    soundEngine.play('bow');
    await sleep(560);
    if (hit) {
      const dmg = Math.min(target.hp - 1, stage.sniper.damage);
      target.hp -= dmg;
      renderer.spawnEffect('crit_slash', from, target, 420);
      renderer.animateHit(target.uid, from, true);
      soundEngine.play('crit');
      renderer.spawnFloatingText(target.x, target.y, `-${dmg} 重箭！`, '#ff6b6b', 1.3);
      renderer.triggerShake(6, 260);
      addLog(`🎯 ${from.name}一箭射中${target.name}，造成 ${dmg} 點傷害！`);
    } else {
      renderer.animateDodge(target.uid, from);
      soundEngine.play('dodge');
      renderer.spawnFloatingText(target.x, target.y, '掩蔽！', '#78e08f', 1.2);
      addLog(`🛡 ${target.name}躲入掩蔽，${from.name}的箭落空了。`);
    }
    marked = undefined;
    syncCanvasState();
    await sleep(500);
  };

  const endPlayerTurn = async () => {
    if (phase !== 'player' || uiMode === 'busy' || isEnded()) return;
    setUiMode('busy');
    clearActionMenu();
    selectedUnit = null;
    originPosBeforeMove = null;
    activeSkill = null;
    syncCanvasState();
    if (checkBattleEnd()) return;

    for (const trig of stage.triggers) {
      const target = trig.type === 'hp_below' && !firedTriggers.has(trig.id) && units.find((u) => u.alive && u.heroId === trig.targetHeroId);
      if (!target || target.hp > target.maxHp * (trig.hpRatio ?? 0)) continue;
      const { effect } = trig;
      if (effect?.kind === 'maim' && !units.some((u) => u.alive && u.heroId === effect.heroId)) continue;
      await executeTrigger(trig);
      if (checkBattleEnd() || left) return;
    }

    await settleMorale();
    if (checkBattleEnd() || left) return;
    await raiseSuspicion();
    if (checkBattleEnd() || left) return;
    await looseMarkedArrow();
    if (checkBattleEnd() || left) return;
    await runAIPhase('ally');
    if (isEnded() || left) return;
    await runAIPhase('enemy');
    if (isEnded() || left) return;

    turn += 1;
    if (checkBattleEnd()) return;

    phase = 'player';
    setUiMode('busy');
    await showPhaseBanner(`第 ${turn} 回合・我軍行動`, 820);
    if (left) return;
    if (stage.shiftingWind && turn % 3 === 1) {
      await showPhaseBanner(fairWind() ? '風 轉 西 風 ▶ 順 風' : '◀ 風 轉 東 風 逆 風', 900);
      if (left) return;
    }
    await processFactionTurnStart('player');
    if (left || isEnded()) return;
    setUiMode('idle');
    syncCanvasState();
    renderSidebar();
    selectNextUnit();
  };

  const checkAutoEndPlayerTurn = () => {
    if (phase !== 'player' || uiMode !== 'idle') return;
    const remaining = units.filter((u) => u.alive && u.faction === 'player' && !u.acted && !hasStatus(u, 'confused'));
    if (remaining.length === 0) {
      scheduleTimer(() => void endPlayerTurn(), 350);
    } else {
      scheduleTimer(selectNextUnit, 350);
    }
  };

  const STATUS_LABEL: Record<BattleUnit['statuses'][number]['type'], { name: string; color: string }> = {
    atkUp: { name: '攻↑', color: '#2f9e44' },
    defUp: { name: '防↑', color: '#2b7de9' },
    moveUp: { name: '行↑', color: '#0ca678' },
    defDown: { name: '破防', color: '#d64545' },
    confused: { name: '混亂', color: '#9d4edd' },
  };

  // === Incremental Sidebar Renderer (Terrain, Unit Card, Cao Cao Zhuan Forecast; Log List stays untouched on hover) ===
  const renderSidebar = () => {
    const hoveredUnit = hoverTile ? getUnitAt(units, hoverTile.x, hoverTile.y) : undefined;
    const focusUnit = hoveredUnit ?? selectedUnit ?? units.find((u) => u.faction === 'player' && u.alive);
    const tilePt = hoverTile ?? (focusUnit ? { x: focusUnit.x, y: focusUnit.y } : { x: 0, y: 0 });
    const terrain = grid[tilePt.y][tilePt.x];
    const tInfo = TERRAIN_DATA[terrain];

    let forecastHtml = '';
    if (
      uiMode === 'target_attack' &&
      selectedUnit &&
      hoveredUnit &&
      isHostile(selectedUnit.faction, hoveredUnit.faction) &&
      attackTiles.has(`${hoveredUnit.x},${hoveredUnit.y}`)
    ) {
      const fc: AttackForecast = calculateAttackForecast(selectedUnit, hoveredUnit, grid);
      const secondHit = fc.attackerDouble ? Math.round(fc.attackerDamage * 0.85) : 0;
      const totalDmg = fc.attackerDamage + secondHit;
      forecastHtml = `
        <div class="koei-panel side-card forecast-card">
          <div class="side-card-title"><span>⚔ 交戰預測</span><span style="color:#ffd466">${fc.attackerDouble ? '連擊發動!' : '物理攻擊'}</span></div>
          <div class="forecast-cols">
            <div>
              <div style="color:#78b4ff;font-weight:700">${selectedUnit.name}</div>
              <div>預估傷害：<strong style="color:#ffd43b">${fc.attackerDouble ? `${fc.attackerDamage}+${secondHit}` : fc.attackerDamage}</strong></div>
              <div>命中率：${fc.attackerHit}%</div>
              <div>會心率：${fc.attackerCrit}%</div>
            </div>
            <div style="border-left:1px solid #594122;padding-left:8px">
              <div style="color:#ff8a80;font-weight:700">${hoveredUnit.name}</div>
              ${
                fc.canCounter
                  ? `<div>反擊傷害：<strong style="color:#ff8787">${fc.defenderDamage}</strong></div>
                     <div>反擊命中：${fc.defenderHit}%</div>
                     <div>剩餘 HP：${Math.max(0, hoveredUnit.hp - totalDmg)}</div>`
                  : `<div style="color:#78e08f;margin-top:6px">無法反擊！</div>
                     <div>剩餘 HP：${Math.max(0, hoveredUnit.hp - totalDmg)}</div>`
              }
            </div>
          </div>
        </div>
      `;
    } else if (
      uiMode === 'target_strategy' &&
      selectedUnit &&
      activeSkill &&
      hoveredUnit &&
      strategyTiles.has(`${hoveredUnit.x},${hoveredUnit.y}`) &&
      (activeSkill.targetFaction === 'ally'
        ? !isHostile(selectedUnit.faction, hoveredUnit.faction)
        : isHostile(selectedUnit.faction, hoveredUnit.faction))
    ) {
      const fc: StrategyForecast = calculateStrategyForecast(selectedUnit, activeSkill, hoveredUnit, grid, weather);
      forecastHtml = `
        <div class="koei-panel side-card forecast-card">
          <div class="side-card-title"><span>✨ 策略預測・${activeSkill.name}</span><span>${activeSkill.mpCost} MP</span></div>
          ${
            fc.terrainAllowed
              ? `<div style="font-size:13px;line-height:1.6">
                  <div>目標：<strong>${hoveredUnit.name}</strong></div>
                  ${fc.value > 0 ? `<div>預估${activeSkill.effectType === 'heal' ? '回復' : '傷害'}：<strong style="color:#ffd466">${fc.value}</strong></div>` : '<div>效果：狀態附加／輔助</div>'}
                  <div>成功率：<strong>${fc.hit}%</strong> ${fc.weatherBonus > 1 ? `<span style="color:#ffd466">(天候/寶物加成!)</span>` : ''}</div>
                </div>`
              : `<div style="color:#ff8a80;font-size:13px">無法施放：${fc.reason}</div>`
          }
        </div>
      `;
    }

    let unitCardHtml = '';
    if (focusUnit) {
      const uTerrain = grid[focusUnit.y][focusUnit.x];
      const uStats = computeUnitStats(focusUnit, uTerrain);
      const cls = UNIT_CLASSES[focusUnit.classId];
      const factionColor =
        focusUnit.faction === 'player' ? '#78b4ff' : focusUnit.faction === 'ally' ? '#69db7c' : '#ff8a80';
      const wName = focusUnit.weapon ? `${EQUIPMENT_MAP[focusUnit.weapon.templateId]?.name} Lv.${focusUnit.weapon.level}` : '無';
      const aName = focusUnit.armor ? `${EQUIPMENT_MAP[focusUnit.armor.templateId]?.name} Lv.${focusUnit.armor.level}` : '無';
      const accName = focusUnit.accessory ? EQUIPMENT_MAP[focusUnit.accessory.templateId]?.name : '無';
      const statusPills = [
        ...(focusUnit.disguised ? ['<span class="status-pill" style="background:#6f42c1">臥底</span>'] : []),
        ...focusUnit.statuses
          .filter((s) => s.turns > 0)
          .map((s) => {
            const meta = STATUS_LABEL[s.type];
            return `<span class="status-pill" style="background:${meta.color}">${meta.name} ${s.turns}T</span>`;
          }),
      ].join('');

      unitCardHtml = `
        <div class="koei-panel side-card">
          <div class="side-card-title">
            <span style="color:${factionColor}">${focusUnit.name}【${focusUnit.nickname}】</span>
            <span>Lv.${focusUnit.level}・${cls.name}</span>
          </div>
          <div class="unit-card-head">
            <img class="pixel-img" src="${getHeroPortraitDataUrl(focusUnit.heroId)}" />
            <div style="flex:1;font-size:12px">
              <div style="display:flex;justify-content:space-between"><span>HP</span><strong>${focusUnit.hp} / ${focusUnit.maxHp}</strong></div>
              <div class="bar-track"><div class="bar-fill-hp" style="width:${focusUnit.maxHp > 0 ? (focusUnit.hp / focusUnit.maxHp) * 100 : 0}%"></div></div>
              <div style="display:flex;justify-content:space-between;margin-top:4px"><span>MP</span><strong>${focusUnit.mp} / ${focusUnit.maxMp}</strong></div>
              <div class="bar-track"><div class="bar-fill-mp" style="width:${focusUnit.maxMp ? (focusUnit.mp / focusUnit.maxMp) * 100 : 0}%"></div></div>
              ${
                focusUnit.faction === 'player'
                  ? `<div style="display:flex;justify-content:space-between;margin-top:4px"><span>EXP</span><span>${focusUnit.exp}/100</span></div>
                     <div class="bar-track"><div class="bar-fill-exp" style="width:${Math.min(100, focusUnit.exp)}%"></div></div>`
                  : ''
              }
            </div>
          </div>
          ${statusPills ? `<div class="unit-status-pills">${statusPills}</div>` : ''}
          <div class="stat-grid" style="font-size:12px;margin-top:4px">
            <div class="stat-row"><span>攻擊</span><strong>${uStats.atk}</strong></div>
            <div class="stat-row"><span>防禦</span><strong>${uStats.def}</strong></div>
            <div class="stat-row"><span>精神</span><strong>${uStats.spirit}</strong></div>
            <div class="stat-row"><span>移動</span><strong>${uStats.move}</strong></div>
          </div>
          <div style="font-size:11.5px;color:#b8a68a;margin-top:6px;line-height:1.5">
            <div>武：${wName}</div>
            <div>防：${aName} ｜ 寶：${accName}</div>
          </div>
        </div>
      `;
    }

    const terrainAdapt = focusUnit ? tInfo.adapt[focusUnit.classId] ?? 100 : 100;
    const hoverChest = stageChests.find((c) => c.x === tilePt.x && c.y === tilePt.y);
    const chestRowHtml = hoverChest
      ? openedChests.has(hoverChest.id)
        ? `<div style="margin-top:4px;font-size:12px;color:#8c7d65">📦 寶箱（已開啟）</div>`
        : `<div style="margin-top:4px;font-size:12px;color:#ffe066">📦 寶箱：${[
            hoverChest.equipmentId ? EQUIPMENT_MAP[hoverChest.equipmentId]?.name : '',
            hoverChest.consumableId
              ? `${CONSUMABLE_MAP[hoverChest.consumableId]?.name ?? ''}×${hoverChest.consumableCount ?? 1}`
              : '',
            hoverChest.gold ? `${hoverChest.gold} 兩` : '',
          ]
            .filter(Boolean)
            .join('、')}</div>`
      : '';
    sbForecastEl.innerHTML = forecastHtml;
    sbUnitEl.innerHTML = unitCardHtml;
    sbTerrainEl.innerHTML = `
      <div class="koei-panel side-card">
        <div class="side-card-title">
          <span>地形：${tInfo.name} (${tilePt.x}, ${tilePt.y})</span>
          <span style="color:#ffd466">適應 ${terrainAdapt}%</span>
        </div>
        <div style="display:flex;justify-content:space-between;font-size:12.5px;color:#d6c7ad">
          <span>防禦補正：+${tInfo.defBonus}%</span>
          <span>每回合回復：${tInfo.healPercent > 0 ? `+${tInfo.healPercent}% HP` : '無'}</span>
        </div>
        ${chestRowHtml}
      </div>
    `;
  };

  // Top bar buttons
  btnEndTurn.addEventListener('click', () => {
    if (btnEndTurn.disabled) return;
    soundEngine.play('select');
    void endPlayerTurn();
  });

  /** What the player can do right now. */
  const currentStepHint = () => {
    if (phase !== 'player' || uiMode === 'busy' || uiMode === 'ended') return '目前由系統進行中，請稍候輪到我軍。';
    const name = selectedUnit?.name ?? '';
    switch (uiMode) {
      case 'unit_selected':
        return `已選取${name}：點選標示的格子移動，點${name}自己則原地行動。`;
      case 'action_menu':
        return `從指令選單決定${name}要攻擊、施策、用道具或待機；按「取消」可退回移動前。`;
      case 'target_attack':
        return `選擇${name}要攻擊的敵人，側欄會顯示交戰預測。`;
      case 'choose_strategy':
        return `選擇${name}要施展的策略。`;
      case 'target_strategy':
        return `選擇【${activeSkill?.name}】的施放位置，側欄會顯示策略預測。`;
      case 'choose_item':
        return `選擇${name}要使用的道具。`;
      default:
        return '點選一名尚未行動的好漢開始指揮，或按「結束回合」。';
    }
  };

  const showHint = () => {
    const waiting = units.filter(canControlUnit).map((u) => u.name);
    const standing = (heroId?: string) => units.some((u) => u.alive && u.heroId === heroId);
    const special = stage.triggers
      .filter((t) => !firedTriggers.has(t.id) && !firedTriggers.has(t.cancelledBy ?? '') && (!t.needs || firedTriggers.has(t.needs)))
      .flatMap((t) => {
        if ((t.type === 'adjacent_duel' || t.type === 'adjacent_talk') && standing(t.heroAId) && standing(t.heroBId)) {
          return [`${HERO_MAP[t.heroAId!].name}靠近${HERO_MAP[t.heroBId!].name}，可${t.type === 'adjacent_duel' ? '發動單挑' : '進行對話'}`];
        }
        if (t.type === 'tile_action' && t.tile) {
          const who = t.byHero ? [t.byHero].flat().map((id) => HERO_MAP[id].name).join('或') : '任一好漢';
          return [`${who}走到 (${t.tile.x}, ${t.tile.y})，可執行「${t.label ?? '特殊行動'}」`];
        }
        return [];
      });
    special.push(...stageChests.filter((c) => !openedChests.has(c.id)).map((c) => `走到 (${c.x}, ${c.y}) 可開啟寶箱`));
    const mechanics = Object.entries(mechanicTips).flatMap(([id, text]) => (container.querySelector(`#hud-${id}`) ? [text] : []));
    const section = (title: string, lines: string[]) =>
      lines.length > 0 ? `<h3>${title}</h3><ul>${lines.map((l) => `<li>${l}</li>`).join('')}</ul>` : '';

    const dialog = document.createElement('dialog');
    dialog.className = 'koei-panel hint-dialog';
    dialog.innerHTML = `
      <h2>戰場提示</h2>
      ${section('現在可以做', [currentStepHint(), ...(phase === 'player' ? [waiting.length > 0 ? `尚可行動：${waiting.join('、')}` : '全員皆已行動'] : [])])}
      ${section('勝敗條件', [`勝利：${stage.victoryText}`, `敗北：${stage.defeatText}`])}
      ${section('特殊行動', special)}
      ${section('本戰機關', mechanics)}
      <form method="dialog"><button class="btn btn-primary" data-tip="關閉提示，回到戰場">關閉</button></form>
    `;
    dialog.addEventListener('close', () => dialog.remove());
    dialog.addEventListener('click', (e) => e.target === dialog && dialog.close());
    overlayHost.appendChild(dialog);
    dialog.showModal();
  };

  container.querySelector('#btn-battle-hint')?.addEventListener('click', () => {
    soundEngine.play('select');
    showHint();
  });

  container.querySelector('#btn-auto-next')?.addEventListener('click', (e) => {
    autoNext = !autoNext;
    saveAutoNext(autoNext);
    soundEngine.play('cursor');
    (e.currentTarget as HTMLButtonElement).textContent = autoNextLabel();
    selectNextUnit();
  });

  container.querySelector('#btn-battle-bgm')?.addEventListener('click', (e) => {
    soundEngine.toggleBgm();
    (e.currentTarget as HTMLButtonElement).textContent = soundEngine.isBgmEnabled()
      ? '音樂：開'
      : '音樂：關';
  });

  container.querySelector('#btn-retreat-camp')?.addEventListener('click', () => {
    soundEngine.play('cancel');
    cleanupBattle();
    callbacks.onRetreatToCamp();
  });

  container.querySelector('#btn-cancel')?.addEventListener('click', () => handleCancel());

  container.querySelector('#btn-cam-reset')?.addEventListener('click', () => {
    soundEngine.play('cursor');
    renderer.resetCamera();
  });

  // Start rendering and kick off Turn 1 intro triggers!
  syncCanvasState();
  renderSidebar();
  updateTopBar();
  renderer.start();

  void (async () => {
    setUiMode('busy');
    await showPhaseBanner(`第 1 回合・${stage.name}`, 900);
    if (left) return;
    await processFactionTurnStart('player');
    if (left || isEnded()) return;
    setUiMode('idle');
    syncCanvasState();
    renderSidebar();
    selectNextUnit();
  })();

  return cleanupBattle;
}
