import { BattleUnit, TerrainType } from '../types/game';
import { HERO_MAP } from '../data/heroes';
import { getHighResPortraitDataUrl } from './hd2dPortraits';
import { hash2d } from './hd2dUtils';

const PAINTED_PORTRAITS: Record<string, string> = {
  // 一、梁山核心好漢（27 位）
  songjiang: './assets/portraits/songjiang.jpg',
  lujunyi: './assets/portraits/lujunyi.jpg',
  wuyong: './assets/portraits/wuyong.jpg',
  gongsunsheng: './assets/portraits/gongsunsheng.jpg',
  guansheng: './assets/portraits/guansheng.jpg',
  linchong: './assets/portraits/linchong.jpg',
  qinming: './assets/portraits/qinming.jpg',
  huyanzhuo: './assets/portraits/huyanzhuo.jpg',
  huarong: './assets/portraits/huarong.jpg',
  chaijin: './assets/portraits/chaijin.jpg',
  luzhishen: './assets/portraits/luzhishen.jpg',
  wusong: './assets/portraits/wusong.jpg',
  dongping: './assets/portraits/dongping.jpg',
  zhangqing: './assets/portraits/zhangqing.jpg',
  yangzhi: './assets/portraits/yangzhi.jpg',
  xuning: './assets/portraits/xuning.jpg',
  daizong: './assets/portraits/daizong.jpg',
  likui: './assets/portraits/likui.jpg',
  shijin: './assets/portraits/shijin.jpg',
  zhangshun: './assets/portraits/zhangshun.jpg',
  ruanxiaoqi: './assets/portraits/ruanxiaoqi.jpg',
  shixiu: './assets/portraits/shixiu.jpg',
  yanqing: './assets/portraits/yanqing.jpg',
  sunli: './assets/portraits/sunli.jpg',
  yanshun: './assets/portraits/yanshun.jpg',
  andaoquan: './assets/portraits/andaoquan.jpg',
  husanniang: './assets/portraits/husanniang.jpg',
  // 二、盟友、朝廷清流與江湖高人（4 位）
  chaogai: './assets/portraits/chaogai.jpg',
  suyuanjing: './assets/portraits/suyuanjing.jpg',
  lishishi: './assets/portraits/lishishi.jpg',
  luozhenren: './assets/portraits/luozhenren.jpg',
  // 三、地方豪強與早期敵將（10 位）
  huangxin: './assets/portraits/huangxin.jpg',
  liugao: './assets/portraits/liugao.jpg',
  huangwenbing: './assets/portraits/huangwenbing.jpg',
  jiangzhou_dujian: './assets/portraits/jiangzhou_dujian.jpg',
  zhulong: './assets/portraits/zhulong.jpg',
  zhuhu: './assets/portraits/zhuhu.jpg',
  zhubiao: './assets/portraits/zhubiao.jpg',
  luantingyu: './assets/portraits/luantingyu.jpg',
  gaolian: './assets/portraits/gaolian.jpg',
  shiwengong: './assets/portraits/shiwengong.jpg',
  zengtu: './assets/portraits/zengtu.jpg',
  zengsheng: './assets/portraits/zengsheng.jpg',
  hancunbao: './assets/portraits/hancunbao.jpg',
  wangwende: './assets/portraits/wangwende.jpg',
  yeludezhong: './assets/portraits/yeludezhong.jpg',
  dalibo: './assets/portraits/dalibo.jpg',
  enemy_liaocav: './assets/portraits/enemy_liaocav.jpg',
  enemy_liaosoldier: './assets/portraits/enemy_liaosoldier.jpg',
  enemy_liaoarcher: './assets/portraits/enemy_liaosoldier.jpg',
  enemy_fangsoldier: './assets/portraits/enemy_fangsoldier.jpg',
  enemy_fangarcher: './assets/portraits/enemy_fangarcher.jpg',
  enemy_jinsoldier: './assets/portraits/enemy_jinsoldier.jpg',
  fangjie: './assets/portraits/fangjie.jpg',
  enemy_neishi: './assets/portraits/enemy_neishi.jpg',
  enemy_baiguan: './assets/portraits/enemy_baiguan.jpg',
  enemy_sishi: './assets/portraits/enemy_sishi.jpg',
  enemy_jincavalry: './assets/portraits/enemy_jincavalry.jpg',
  enemy_jinarcher: './assets/portraits/enemy_jinarcher.jpg',
  // 四、北宋朝廷奸黨與皇室（5 位）
  gaoqiu: './assets/portraits/gaoqiu.jpg',
  tongguan: './assets/portraits/tongguan.jpg',
  caijing: './assets/portraits/caijing.jpg',
  yangjian: './assets/portraits/yangjian.jpg',
  huizong: './assets/portraits/huizong.jpg',
  // 五、大遼統帥與江南聖公方臘陣營（5 位）
  wuyanguang: './assets/portraits/wuyanguang.jpg',
  fangla: './assets/portraits/fangla.jpg',
  shibao: './assets/portraits/shibao.jpg',
  dengyuanjue: './assets/portraits/dengyuanjue.jpg',
  pangwanchun: './assets/portraits/pangwanchun.jpg',
  // 六、通用官軍與莊勇兵種（3 種）
  enemy_soldier: './assets/portraits/enemy_soldier.jpg',
  enemy_archer: './assets/portraits/enemy_archer.jpg',
  enemy_cavalry: './assets/portraits/enemy_cavalry.jpg',
  enemy_chainhorse: './assets/portraits/enemy_cavalry.jpg',
};

const tileCache = new Map<string, HTMLCanvasElement>();

function createPixelCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.floor(x), Math.floor(y), Math.floor(w), Math.floor(h));
}

/**
 * Returns a high-craft painted HD-2D watercolor-ink portrait URL (AI key portraits + 160x160 inked portrait fallback).
 */
export function getHeroPortraitDataUrl(heroId: string): string {
  if (PAINTED_PORTRAITS[heroId]) {
    return PAINTED_PORTRAITS[heroId];
  }
  return getHighResPortraitDataUrl(heroId);
}

/**
 * Generates crisp 16x16 -> 48x48 pixel terrain tiles.
 */
export function getTerrainTileCanvas(terrain: TerrainType, variant: number, waterFrame = 0): HTMLCanvasElement {
  const key = terrain === 'water' ? `${terrain}_${variant}_${waterFrame}` : `${terrain}_${variant}`;
  const cached = tileCache.get(key);
  if (cached) return cached;

  const [small, sctx] = createPixelCanvas(16, 16);

  switch (terrain) {
    case 'plain': {
      px(sctx, 0, 0, 16, 16, '#5c8244');
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const r = hash2d(x + variant * 17, y + variant * 31);
          if (r > 0.82) px(sctx, x, y, 1, 1, '#6d9452');
          else if (r < 0.14) px(sctx, x, y, 1, 1, '#4d7038');
        }
      }
      // Small grass blades
      const gx = 3 + (variant % 3) * 4;
      const gy = 4 + ((variant * 5) % 8);
      px(sctx, gx, gy, 1, 2, '#7fa85f');
      px(sctx, gx + 2, gy + 1, 1, 2, '#476832');
      break;
    }
    case 'road': {
      px(sctx, 0, 0, 16, 16, '#b59668');
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const r = hash2d(x + variant * 11, y + variant * 23);
          if (r > 0.84) px(sctx, x, y, 1, 1, '#c7aa7c');
          else if (r < 0.16) px(sctx, x, y, 1, 1, '#997c52');
        }
      }
      px(sctx, 2, 3, 2, 1, '#856b45');
      px(sctx, 10, 11, 2, 1, '#856b45');
      break;
    }
    case 'plaza': {
      px(sctx, 0, 0, 16, 16, '#7e838c');
      // Song stone tiles
      px(sctx, 0, 0, 16, 1, '#5e636b');
      px(sctx, 0, 8, 16, 1, '#5e636b');
      px(sctx, 0, 0, 1, 8, '#5e636b');
      px(sctx, 8, 0, 1, 8, '#5e636b');
      px(sctx, 4, 8, 1, 8, '#5e636b');
      px(sctx, 12, 8, 1, 8, '#5e636b');
      px(sctx, 2, 2, 4, 2, '#8d939e');
      px(sctx, 10, 10, 4, 2, '#8d939e');
      break;
    }
    case 'forest': {
      px(sctx, 0, 0, 16, 16, '#486b36');
      // Layered pine trees
      const drawTree = (tx: number, ty: number) => {
        px(sctx, tx + 2, ty + 6, 2, 3, '#5c3c24');
        px(sctx, tx, ty + 3, 6, 4, '#244723');
        px(sctx, tx + 1, ty + 1, 4, 4, '#2f5c2b');
        px(sctx, tx + 2, ty, 2, 2, '#457a3c');
        px(sctx, tx + 1, ty + 2, 2, 1, '#588f4a');
      };
      drawTree(1, 2);
      drawTree(9, 1);
      drawTree(5, 6);
      break;
    }
    case 'mountain': {
      px(sctx, 0, 0, 16, 16, '#566941');
      // Craggy peak
      px(sctx, 1, 11, 14, 4, '#5a5046');
      px(sctx, 2, 8, 12, 4, '#6e6256');
      px(sctx, 4, 5, 8, 4, '#807365');
      px(sctx, 6, 2, 4, 4, '#948676');
      px(sctx, 7, 1, 2, 2, '#b3a796');
      // Right shadow slope
      px(sctx, 9, 4, 3, 9, '#4c433b');
      px(sctx, 12, 9, 3, 6, '#3d352f');
      break;
    }
    case 'water': {
      px(sctx, 0, 0, 16, 16, '#275c7d');
      const shift = waterFrame * 3;
      for (let y = 0; y < 16; y += 4) {
        const wx = (y * 3 + shift) % 12;
        px(sctx, wx, y + 1, 4, 1, '#4389b0');
        px(sctx, (wx + 7) % 13, y + 3, 3, 1, '#1d4966');
      }
      break;
    }
    case 'bridge': {
      px(sctx, 0, 0, 16, 16, '#275c7d');
      px(sctx, 0, 2, 16, 12, '#8c5d36');
      for (let x = 0; x < 16; x += 3) {
        px(sctx, x, 2, 1, 12, '#694324');
      }
      // Red lacquer railings
      px(sctx, 0, 1, 16, 2, '#9e3326');
      px(sctx, 0, 13, 16, 2, '#9e3326');
      px(sctx, 2, 1, 2, 1, '#d6a449');
      px(sctx, 12, 1, 2, 1, '#d6a449');
      break;
    }
    case 'village': {
      px(sctx, 0, 0, 16, 16, '#5c8244');
      // Fence
      px(sctx, 1, 13, 14, 1, '#7d5634');
      // Cottage walls
      px(sctx, 3, 8, 10, 5, '#dfd3ba');
      px(sctx, 7, 10, 2, 3, '#5c3c22');
      // Thatched / tiled roof
      px(sctx, 2, 6, 12, 3, '#a66d3b');
      px(sctx, 4, 4, 8, 2, '#bf824a');
      px(sctx, 6, 3, 4, 1, '#d49a5d');
      break;
    }
    case 'fort': {
      px(sctx, 0, 0, 16, 16, '#9e855c');
      // Palisade logs
      for (let x = 1; x < 15; x += 2) {
        px(sctx, x, 4, 1, 10, '#6e4928');
        px(sctx, x + 1, 5, 1, 9, '#855a34');
      }
      px(sctx, 2, 7, 12, 6, '#b09468');
      // Tent
      px(sctx, 5, 6, 6, 5, '#e8dec5');
      px(sctx, 6, 5, 4, 2, '#c83a2b');
      // Flag
      px(sctx, 11, 1, 1, 7, '#4a321c');
      px(sctx, 12, 1, 3, 3, '#d69e2e');
      break;
    }
    case 'castle': {
      px(sctx, 0, 0, 16, 16, '#70747d');
      // Stone base
      px(sctx, 1, 8, 14, 7, '#5c6069');
      px(sctx, 6, 10, 4, 5, '#2b241e'); // gate arch
      // Upper wooden tower
      px(sctx, 3, 5, 10, 4, '#8f2d24');
      // Curved Chinese tile roof
      px(sctx, 1, 4, 14, 2, '#2d3b4e');
      px(sctx, 3, 2, 10, 2, '#3c506b');
      px(sctx, 5, 1, 6, 1, '#d4a64a');
      break;
    }
    case 'wall': {
      px(sctx, 0, 0, 16, 16, '#4d5059');
      // Battlements
      px(sctx, 0, 0, 16, 4, '#6d727d');
      px(sctx, 2, 0, 3, 2, '#3a3d45');
      px(sctx, 10, 0, 3, 2, '#3a3d45');
      // Brick courses
      px(sctx, 0, 6, 16, 1, '#3a3d45');
      px(sctx, 0, 11, 16, 1, '#3a3d45');
      px(sctx, 5, 6, 1, 5, '#3a3d45');
      px(sctx, 12, 11, 1, 5, '#3a3d45');
      break;
    }
  }

  const [scaled, ctx] = createPixelCanvas(48, 48);
  ctx.drawImage(small, 0, 0, 48, 48);
  tileCache.set(key, scaled);
  return scaled;
}

/**
 * Draws a crisp 16-bit SRPG battle sprite at pixel coordinates (ox, oy) within a 48x48 tile.
 */
export function drawBattleUnitSprite(
  ctx: CanvasRenderingContext2D,
  unit: BattleUnit,
  ox: number,
  oy: number,
  tileSize: number,
  timeMs: number,
) {
  const hero = HERO_MAP[unit.heroId];
  const pal = hero?.portraitPalette ?? {
    skin: '#d9ae89',
    hair: '#222',
    primary: unit.faction === 'enemy' ? '#7a2c2c' : '#2a4d7c',
    secondary: '#d4a64a',
    accent: '#c83228',
    headgear: 'helmet' as const,
    beard: 'none' as const,
    weaponIcon: 'spear' as const,
  };

  const bob = unit.acted ? 0 : Math.floor(timeMs / 340) % 2 === 0 ? 0 : -2;
  const s = tileSize / 16; // 3px per logical pixel at 48x48

  ctx.save();
  if (unit.acted && unit.faction === 'player') {
    ctx.filter = 'brightness(0.62) saturate(0.55)';
  }

  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
  ctx.beginPath();
  ctx.ellipse(ox + tileSize * 0.5, oy + tileSize * 0.84, tileSize * 0.34, tileSize * 0.12, 0, 0, Math.PI * 2);
  ctx.fill();

  // Faction base ring
  ctx.strokeStyle =
    unit.faction === 'player' ? '#4aa3ff' : unit.faction === 'ally' ? '#5cd65c' : '#ff4d4d';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(ox + tileSize * 0.5, oy + tileSize * 0.84, tileSize * 0.36, tileSize * 0.13, 0, 0, Math.PI * 2);
  ctx.stroke();

  const p = (gx: number, gy: number, gw: number, gh: number, color: string) => {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(ox + gx * s), Math.round(oy + gy * s + bob), Math.round(gw * s), Math.round(gh * s));
  };

  const isMounted = unit.classId === 'cavalry';
  const flip = unit.facing === 'left';

  if (flip) {
    ctx.translate(ox + tileSize, 0);
    ctx.scale(-1, 1);
    ox = 0;
  }

  if (isMounted) {
    // Warhorse body
    p(3, 9, 9, 4, '#6e4226');
    p(10, 7, 3, 4, '#6e4226'); // neck
    p(12, 7, 2, 2, '#59341d'); // muzzle
    p(4, 13, 2, 2, '#4a2b17'); // rear leg
    p(10, 13, 2, 2, '#4a2b17'); // front leg
    p(2, 10, 2, 2, '#2b1b12'); // tail
    // Saddle
    p(5, 8, 4, 2, pal.secondary);
    // Rider
    p(5, 4, 4, 5, pal.primary);
    p(5, 2, 4, 3, pal.skin);
    p(5, 1, 4, 2, pal.headgear === 'helmet' ? '#8c99a6' : pal.secondary);
    p(6, 0, 2, 1, '#c83228');
    // Lance
    p(11, 2, 1, 9, '#9e7544');
    p(11, 1, 1, 2, '#e2e9f0');
  } else {
    // Boots
    p(5, 12, 2, 2, '#242020');
    p(9, 12, 2, 2, '#242020');
    // Body / Robe / Armor
    p(4, 7, 8, 5, pal.primary);
    p(6, 7, 4, 5, pal.secondary);
    p(5, 8, 6, 3, pal.primary);
    // Cape for leader / boss
    if (unit.classId === 'leader' || unit.isBoss) {
      p(3, 7, 2, 6, pal.accent);
    }
    // Head
    p(5, 3, 6, 4, pal.skin);
    // Eyes
    p(9, 4, 1, 1, '#1a1818');
    // Hair / Hat
    if (pal.headgear === 'official') {
      p(4, 1, 8, 2, '#1f222b');
      p(2, 2, 12, 1, '#1f222b');
    } else if (pal.headgear === 'helmet') {
      p(5, 1, 6, 2, '#8b97a6');
      p(7, 0, 2, 2, '#c83228');
    } else if (pal.headgear === 'feather') {
      p(5, 1, 6, 2, '#dce3ec');
      p(4, 0, 2, 2, '#e0b144');
      p(10, 0, 2, 2, '#e0b144');
    } else if (pal.headgear === 'monk') {
      p(5, 2, 6, 1, pal.secondary);
    } else if (pal.headgear === 'taoist') {
      p(6, 1, 4, 2, '#2b3c59');
      p(7, 0, 2, 1, '#e0ba54');
    } else {
      p(5, 2, 6, 2, pal.secondary);
    }

    // Weapon in hand
    if (unit.classId === 'archer') {
      p(12, 5, 1, 6, '#b8833e');
      p(13, 6, 1, 4, '#7d5422');
      p(11, 6, 1, 4, '#f0e7d0');
    } else if (unit.classId === 'lancer') {
      p(12, 1, 1, 13, '#8a6234');
      p(12, 0, 2, 3, '#e2e9f0');
      p(11, 3, 2, 1, '#c83228');
    } else if (unit.classId === 'strategist') {
      p(11, 6, 3, 3, '#f2ede0');
      p(11, 9, 1, 2, '#754c24');
    } else if (unit.classId === 'taoist') {
      p(12, 4, 1, 7, '#a8e4ff');
      p(11, 9, 3, 1, '#e0ba54');
    } else if (pal.weaponIcon === 'axes') {
      p(12, 6, 3, 3, '#c7d1db');
      p(12, 9, 1, 4, '#6b4522');
      p(2, 7, 2, 2, '#c7d1db');
    } else if (pal.weaponIcon === 'staff') {
      p(12, 2, 2, 11, '#7c858f');
      p(12, 2, 2, 2, '#d4a64a');
    } else {
      p(12, 5, 1, 6, '#dce4ed');
      p(11, 10, 3, 1, '#d4a64a');
    }
  }

  ctx.restore();

  // Unflipped overlay: HP bar, name badge, boss/essential badge, status pills
  const bx = Math.round(unit.facing === 'left' ? 0 : 0);
  void bx;
}

export function drawUnitOverlay(
  ctx: CanvasRenderingContext2D,
  unit: BattleUnit,
  ox: number,
  oy: number,
  tileSize: number,
) {
  // HP bar at bottom of tile
  const barW = tileSize - 8;
  const barH = 5;
  const bx = ox + 4;
  const by = oy + tileSize - 7;
  const hpRatio = Math.max(0, Math.min(1, unit.hp / unit.maxHp));

  ctx.fillStyle = '#111010';
  ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
  ctx.fillStyle = '#3b1c1c';
  ctx.fillRect(bx, by, barW, barH);
  ctx.fillStyle =
    unit.faction === 'player'
      ? hpRatio > 0.35
        ? '#45d466'
        : '#f2b632'
      : unit.faction === 'ally'
        ? '#59c9f0'
        : '#e84848';
  ctx.fillRect(bx, by, Math.round(barW * hpRatio), barH);

  // Essential / Boss tag at top-left
  if (unit.isEssential || unit.isBoss) {
    ctx.fillStyle = unit.isEssential ? '#1f4f94' : '#961e1e';
    ctx.fillRect(ox + 2, oy + 2, 14, 13);
    ctx.strokeStyle = '#f0cc69';
    ctx.lineWidth = 1;
    ctx.strokeRect(ox + 2.5, oy + 2.5, 13, 12);
    ctx.fillStyle = '#fff5d1';
    ctx.font = 'bold 10px "Noto Serif TC", serif';
    ctx.textAlign = 'center';
    ctx.fillText(unit.isEssential ? '帥' : '將', ox + 9, oy + 12);
  }

  // Status badges at top-right
  if (unit.statuses.length > 0) {
    const st = unit.statuses[0];
    const badgeColor =
      st.type === 'confused'
        ? '#9d4edd'
        : st.type === 'defDown'
          ? '#d64545'
          : '#2f9e44';
    const badgeText =
      st.type === 'confused'
        ? '亂'
        : st.type === 'atkUp'
          ? '攻'
          : st.type === 'defUp'
            ? '防'
            : st.type === 'moveUp'
              ? '行'
              : '破';
    ctx.fillStyle = badgeColor;
    ctx.fillRect(ox + tileSize - 15, oy + 2, 13, 13);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(badgeText, ox + tileSize - 8.5, oy + 11.5);
  }
}

/**
 * Draws retro atmospheric pixel-art backdrop for story scenes.
 */
export function drawStorySceneBg(
  canvas: HTMLCanvasElement,
  bg: 'court' | 'mountain' | 'camp' | 'execution' | 'manor' | 'night_road',
) {
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  const w = canvas.width;
  const h = canvas.height;

  if (bg === 'night_road' || bg === 'mountain') {
    // Deep indigo night sky + moon + silhouetted ridges + pine trees
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#0f1628');
    grad.addColorStop(0.6, '#1f2d47');
    grad.addColorStop(1, '#1c241b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Moon
    ctx.fillStyle = '#f5e8ba';
    ctx.beginPath();
    ctx.arc(w * 0.78, h * 0.22, 22, 0, Math.PI * 2);
    ctx.fill();

    // Mountain silhouettes
    ctx.fillStyle = '#182436';
    ctx.beginPath();
    ctx.moveTo(0, h * 0.72);
    ctx.lineTo(w * 0.2, h * 0.36);
    ctx.lineTo(w * 0.44, h * 0.58);
    ctx.lineTo(w * 0.68, h * 0.3);
    ctx.lineTo(w, h * 0.62);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.fill();

    // Torch glow along road
    ctx.fillStyle = '#25211b';
    ctx.fillRect(0, h * 0.72, w, h * 0.28);
    for (let i = 0; i < 4; i++) {
      const tx = w * (0.18 + i * 0.22);
      const ty = h * 0.68;
      ctx.fillStyle = 'rgba(255, 145, 45, 0.28)';
      ctx.beginPath();
      ctx.arc(tx, ty - 10, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff9d2e';
      ctx.fillRect(tx - 3, ty - 14, 6, 8);
      ctx.fillStyle = '#5c3c22';
      ctx.fillRect(tx - 2, ty - 6, 4, 20);
    }
  } else if (bg === 'execution') {
    // Dramatic crimson dusk sky + Jiangzhou city wall + red banners
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#361318');
    grad.addColorStop(0.55, '#7a2c24');
    grad.addColorStop(1, '#4a3d36');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // City wall & gatehouse
    ctx.fillStyle = '#2b282b';
    ctx.fillRect(0, h * 0.45, w, h * 0.3);
    for (let x = 0; x < w; x += 24) {
      ctx.fillRect(x, h * 0.41, 14, 10);
    }
    // Plaza floor
    ctx.fillStyle = '#60636b';
    ctx.fillRect(0, h * 0.72, w, h * 0.28);
    // Banners
    for (const bx of [w * 0.15, w * 0.85]) {
      ctx.fillStyle = '#4a321d';
      ctx.fillRect(bx, h * 0.26, 5, h * 0.48);
      ctx.fillStyle = '#b82520';
      ctx.fillRect(bx + 5, h * 0.28, 28, 44);
      ctx.fillStyle = '#e8c45f';
      ctx.fillRect(bx + 11, h * 0.36, 16, 4);
    }
  } else {
    // Camp / Manor / Court — warm Liangshan Zhongyi Hall interior
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#2a1d14');
    grad.addColorStop(0.65, '#473020');
    grad.addColorStop(1, '#261a12');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Wooden pillars
    ctx.fillStyle = '#6e281f';
    ctx.fillRect(w * 0.08, 0, 26, h);
    ctx.fillRect(w * 0.88, 0, 26, h);

    // Central Liangshan banner plaque "替天行道"
    ctx.fillStyle = '#1b1410';
    ctx.fillRect(w * 0.34, h * 0.12, w * 0.32, 44);
    ctx.strokeStyle = '#d4a64a';
    ctx.lineWidth = 3;
    ctx.strokeRect(w * 0.34, h * 0.12, w * 0.32, 44);
    ctx.fillStyle = '#f2d379';
    ctx.font = 'bold 22px "Noto Serif TC", serif';
    ctx.textAlign = 'center';
    ctx.fillText(bg === 'manor' ? '獨龍岡軍帳' : '聚義忠義堂', w * 0.5, h * 0.12 + 30);

    // Floor planks
    ctx.fillStyle = '#382518';
    ctx.fillRect(0, h * 0.72, w, h * 0.28);
  }

  // HD-2D Atmospheric Golden Light Shafts, Glowing Motes & Vignette
  ctx.save();
  const rayGrad = ctx.createLinearGradient(w * 0.9, 0, w * 0.2, h);
  rayGrad.addColorStop(0, bg === 'execution' ? 'rgba(255, 140, 70, 0.24)' : 'rgba(255, 214, 130, 0.2)');
  rayGrad.addColorStop(1, 'rgba(255, 214, 130, 0)');
  ctx.fillStyle = rayGrad;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    const sx = w * (0.45 + i * 0.2);
    ctx.moveTo(sx, 0);
    ctx.lineTo(sx + 90, 0);
    ctx.lineTo(sx - 120, h);
    ctx.lineTo(sx - 210, h);
    ctx.closePath();
    ctx.fill();
  }

  // Soft glowing bokeh dust motes
  for (let i = 0; i < 24; i++) {
    const mx = ((i * 137) % 100) * 0.01 * w;
    const my = ((i * 89) % 78) * 0.01 * h + 20;
    const r = 1.5 + (i % 3);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 224, 130, 0.55)' : 'rgba(255, 170, 90, 0.4)';
    ctx.beginPath();
    ctx.arc(mx, my, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Edge vignette
  const vig = ctx.createRadialGradient(w * 0.5, h * 0.48, w * 0.22, w * 0.5, h * 0.5, w * 0.65);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(10,7,5,0.52)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}
