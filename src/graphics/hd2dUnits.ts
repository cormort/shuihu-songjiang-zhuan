import * as THREE from 'three';
import { BattleUnit, HeroTemplate } from '../types/game';
import { HERO_MAP } from '../data/heroes';
import { cachedTexture, getTextureGeneration, makeCanvas, toTex } from './hd2dAssets';
import { parseColor, shade } from './colorUtils';

type Palette = HeroTemplate['portraitPalette'];
type Ctx = CanvasRenderingContext2D;

// Shapes are laid out on a 96x128 grid, then reduced to chunky 48x64 pixel art.
const W = 96;
const H = 128;
const PX_W = W / 2;
const PX_H = H / 2;
const STEEL = '#aab6c4';
const GOLD = '#e3b64e';
const WOOD = '#7d5228';
const INK = '#1c1a22';

/** Flat fill from an SVG path string. */
function fill(ctx: Ctx, d: string, color: string) {
  ctx.fillStyle = color;
  ctx.fill(new Path2D(d));
}

/** Cel-shaded fill: shadow on the left, base in the middle, lit edge on the right. */
function form(ctx: Ctx, d: string, color: string, x0: number, x1: number, depth = 26) {
  const g = ctx.createLinearGradient(x0, 0, x1, 6);
  const dark = shade(color, -depth);
  const lit = shade(color, depth * 0.8);
  g.addColorStop(0, dark);
  g.addColorStop(0.3, dark);
  g.addColorStop(0.36, color);
  g.addColorStop(0.72, color);
  g.addColorStop(0.78, lit);
  g.addColorStop(1, lit);
  ctx.fillStyle = g;
  ctx.fill(new Path2D(d));
}

function stroke(ctx: Ctx, d: string, color: string, width: number) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke(new Path2D(d));
}

function dot(ctx: Ctx, x: number, y: number, rx: number, ry: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawCape(ctx: Ctx, color: string, sway: number) {
  form(ctx, `M36 48 Q24 66 ${15 - sway} 108 Q24 116 32 111 Q40 118 50 112 L56 50 Z`, color, 10, 58);
  stroke(ctx, `M34 62 Q27 84 ${25 - sway} 108`, shade(color, -40), 1.5);
}

/** Legs or robe below the belt. */
function drawLowerBody(ctx: Ctx, pal: Palette, robed: boolean) {
  if (robed) {
    form(ctx, 'M41 114 L41 122 Q41 124 50 124 L51 114 Z M52 114 L52 122 Q53 124 63 124 L61 114 Z', INK, 40, 63, 14);
    form(ctx, 'M36 76 Q31 96 28 116 Q46 122 67 116 Q63 94 59 76 Z', pal.primary, 28, 67);
    stroke(ctx, 'M29 114.5 Q46 120 66 114.5', pal.secondary, 3);
    stroke(ctx, 'M38 86 Q36 100 35 113 M58 88 Q60 101 61 112', shade(pal.primary, -34), 1.4);
  } else {
    form(ctx, 'M37 92 L36 112 L46 112 L47 92 Z', shade(pal.primary, -34), 34, 48, 12);
    form(ctx, 'M50 92 L52 112 L62 112 L60 92 Z', shade(pal.primary, -24), 48, 63, 12);
    form(ctx, 'M35 107 L34 121 Q34 124 48 124 Q48 119 46 117 L46 107 Z', '#3a2c26', 34, 48, 14);
    form(ctx, 'M52 107 L51 121 Q51 124 67 124 Q67 119 62 117 L62 107 Z', '#453530', 50, 66, 14);
    stroke(ctx, 'M35 108 L46 108 M52 108 L62 108', pal.secondary, 2.4);
    // Split battle skirt with lamellar rows
    form(ctx, 'M36 76 Q32 88 31 101 L46 104 L48 78 Z', pal.primary, 30, 50);
    form(ctx, 'M48 78 L51 104 L66 100 Q63 88 59 76 Z', pal.primary, 40, 67);
    for (const y of [86, 92]) stroke(ctx, `M34 ${y} L46 ${y + 2} M51 ${y + 2} L63 ${y}`, shade(pal.primary, -36), 1.2);
    stroke(ctx, 'M31.5 100 L46 103 M51 103 L65.5 99', pal.secondary, 2.2);
  }
  // Hanging front sash
  form(ctx, 'M44 78 L43 105 L48 109 L53 105 L52 78 Z', pal.accent, 42, 54, 18);
}

function drawTorso(ctx: Ctx, pal: Palette, armored: boolean) {
  form(ctx, 'M37 47 Q32 50 33 60 L36 79 L60 79 L63 60 Q64 50 58 47 Z', pal.primary, 32, 64);
  if (armored) {
    form(ctx, 'M38 53 L38 74 L58 74 L58 53 Q48 58 38 53 Z', shade(pal.secondary, -18), 34, 62, 20);
    ctx.fillStyle = shade(pal.secondary, -58);
    for (let y = 59; y <= 71; y += 4) for (let x = 40 + ((y - 59) % 8) / 2; x < 58; x += 4) ctx.fillRect(x, y, 2, 1.4);
  } else {
    stroke(ctx, 'M57 48 Q50 62 39 71', shade(pal.primary, -36), 1.4);
  }
  // Crossed collar
  stroke(ctx, 'M41 47 Q46 57 55 62', shade(pal.secondary, -20), 3);
  stroke(ctx, 'M56 47 Q51 58 41 65', pal.secondary, 3.2);
  form(ctx, 'M35 75 L61 75 L61 81 L35 81 Z', shade(pal.secondary, -8), 34, 62, 22);
  dot(ctx, 48.5, 78, 3.6, 3.2, GOLD);
  dot(ctx, 48.5, 78, 1.6, 1.4, pal.accent);
}

function drawArm(ctx: Ctx, pal: Palette, side: 'back' | 'front', armored: boolean, wide: boolean) {
  const back = side === 'back';
  const sleeve = shade(pal.primary, back ? -14 : 8);
  if (back) {
    form(ctx, wide ? 'M34 50 Q25 58 21 76 L31 81 Q36 70 39 58 Z' : 'M34 50 Q26 58 24 73 L31 76 Q36 68 39 58 Z', sleeve, 20, 40, 0);
    dot(ctx, 27, 78, 3.4, 3.6, pal.skin);
  } else {
    form(ctx, wide ? 'M59 49 Q69 54 75 70 L64 81 Q59 72 56 58 Z' : 'M59 49 Q68 54 73 69 L66 74 Q59 68 56 58 Z', sleeve, 54, 76, 0);
    stroke(ctx, wide ? 'M74 70 L64.5 80' : 'M72 69 L66 73', pal.secondary, 2.4);
    dot(ctx, 71, 75, 3.8, 3.6, pal.skin);
  }
  if (armored) {
    const cx = back ? 33 : 62;
    form(ctx, `M${cx - 8} 59 Q${cx - 8} 47 ${cx} 47 Q${cx + 8} 47 ${cx + 8} 59 Q${cx} 63 ${cx - 8} 59 Z`, pal.secondary, cx - 9, cx + 9);
    stroke(ctx, `M${cx - 6} 55 Q${cx} 58 ${cx + 6} 55`, shade(pal.secondary, -46), 1.3);
  }
}

function drawHead(ctx: Ctx, pal: Palette) {
  const { skin, hair, accent, secondary, headgear, beard } = pal;
  const woman = headgear === 'woman';
  const helmeted = headgear === 'helmet' || headgear === 'feather' || headgear === 'liao_helm';

  if (woman) form(ctx, 'M36 24 Q29 40 32 58 Q38 62 41 54 L42 30 Z', hair, 28, 44, 12);
  form(ctx, 'M43 40 L43 50 Q48 54 54 50 L54 40 Z', shade(skin, -52), 42, 55, 8);
  form(ctx, 'M35 24 Q35 13 48 13 Q61 13 61 25 Q62 34 59 39 Q55 46 50 46 Q42 45 38 38 Q35 32 35 24 Z', skin, 32, 63, 20);
  if (!helmeted) dot(ctx, 37, 32, 2.6, 3.6, shade(skin, -14));

  if (beard === 'full') {
    form(ctx, 'M37 33 Q40 38 46 38 Q52 35.5 59 37 L60 33 Q63 44 57 52 Q51 59 45 52 Q38 46 37 33 Z', hair, 34, 64, 12);
  } else if (beard === 'short') {
    form(ctx, 'M38 36 Q42 41 47 38.4 Q52 36.6 58 38 Q58 46 51 48.5 Q42 47 38 36 Z', hair, 36, 60, 12);
  } else if (beard === 'mustache') {
    stroke(ctx, 'M52 37.6 Q47 37.6 45 41.5 M53 37.6 Q57 37.6 58.6 41', hair, 1.7);
    fill(ctx, 'M49.5 43 L54 43 L51.5 53 Z', hair);
  }

  if (headgear !== 'monk') {
    // Hairline and sideburn
    form(ctx, 'M34 30 Q32 12 48 11 Q62 11 62 23 Q54 20 43 23 Q40 26 40 34 L36.5 35 Z', hair, 32, 64, 14);
  }

  switch (headgear) {
    case 'official':
      form(ctx, 'M34 21 Q34 9 40 8 L41 3 Q48 0 56 3 L57 8 Q62 10 62 21 Q48 17 34 21 Z', '#24242f', 33, 63, 14);
      stroke(ctx, 'M34 17 Q26 14 18 17 M62 17 Q70 14 79 17', '#24242f', 3);
      dot(ctx, 50, 14, 2.6, 2.6, secondary);
      break;
    case 'helmet':
      form(ctx, 'M33 25 Q32 8 48 7 Q63 8 63 24 Q48 19 33 25 Z', STEEL, 32, 64, 34);
      form(ctx, 'M33 23 L31 39 Q36 41 40 37 L40 23 Z', shade(STEEL, -26), 30, 41, 14);
      stroke(ctx, 'M33 24 Q48 18 63 23.5', secondary, 3);
      stroke(ctx, 'M48 8 L48 18', shade(STEEL, 40), 1.6);
      fill(ctx, 'M46.5 8 Q40 3 31 7 Q38 -2 49.5 1 L49.5 8 Z', accent);
      break;
    case 'feather':
      stroke(ctx, 'M41 10 Q33 -1 17 5 Q11 8 9 16', '#c98f2c', 3);
      stroke(ctx, 'M55 10 Q63 -1 79 5 Q85 8 87 16', '#f0c248', 3);
      stroke(ctx, 'M20 4 L19 7 M29 3 L29 5 M76 4 L77 7 M67 3 L67 5', '#a3322a', 1.8);
      form(ctx, 'M33 25 Q33 8 48 7 Q63 8 63 24 Q48 18 33 25 Z', '#dfe6ee', 32, 64, 34);
      stroke(ctx, 'M33 24 Q48 18 63 23.5', secondary, 2.8);
      dot(ctx, 50, 12, 3, 3.4, accent);
      break;
    case 'liao_helm':
      form(ctx, 'M35 18 Q36 4 48 3 Q60 4 61 18 Z', shade(accent, -10), 34, 62);
      form(ctx, 'M31 25 Q30 15 48 15 Q66 15 65 25 Q48 20 31 25 Z', '#8a6a48', 30, 66);
      form(ctx, 'M31 23 L30 41 Q35 43 39 38 L40 23 Z', '#765838', 29, 41);
      dot(ctx, 48, 4, 3, 3, GOLD);
      break;
    case 'bandana':
      form(ctx, 'M33 24 Q33 10 48 9 Q63 10 63 23 Q48 17 33 24 Z', accent, 32, 64);
      stroke(ctx, 'M33.5 23 Q48 16.5 62.5 22.5', shade(accent, -34), 1.6);
      fill(ctx, 'M35 21 Q26 21 23 33 Q29 31 31 27 Q30 34 33 38 Q37 30 37 22 Z', shade(accent, -20));
      break;
    case 'monk':
      stroke(ctx, 'M35.5 22 Q48 16 61 21.5', GOLD, 3);
      dot(ctx, 51, 18.6, 2.4, 2.4, accent);
      break;
    case 'taoist':
      form(ctx, 'M39 13 L42 1 Q49 -1 55 1 L58 13 Q48 10 39 13 Z', shade(pal.primary, -8), 38, 59);
      stroke(ctx, 'M33 8 L65 5', GOLD, 2);
      stroke(ctx, 'M39.5 12.5 Q48 9.5 57.5 12.5', GOLD, 2);
      break;
    case 'woman':
      dot(ctx, 44, 8, 7, 6, shade(hair, 10));
      stroke(ctx, 'M35 5 L54 11', GOLD, 1.8);
      dot(ctx, 55, 13, 3.2, 3, accent);
      dot(ctx, 55, 13, 1.2, 1.2, '#ffe9b0');
      break;
    case 'emperor':
      form(ctx, 'M36 19 L37 8 L59 8 L61 19 Q48 15 36 19 Z', '#2a2530', 34, 62, 14);
      form(ctx, 'M29 4 L68 4 L69 9 L28 9 Z', '#3a2f36', 28, 69, 16);
      for (const x of [60, 63.5, 67]) stroke(ctx, `M${x} 10 L${x} 23`, '#f0d27a', 1.3);
      break;
    case 'none':
      dot(ctx, 46, 8, 5.4, 5, shade(hair, 10));
      stroke(ctx, 'M41.5 12 L51 12', accent, 2);
      break;
  }
}

type WeaponKind = Palette['weaponIcon'] | 'spirit_sword';

function weaponFor(unit: BattleUnit, pal: Palette): WeaponKind {
  if (unit.classId === 'archer') return 'bow';
  if (unit.classId === 'strategist') return 'fan';
  if (unit.classId === 'taoist') return 'spirit_sword';
  if (unit.classId === 'lancer') return pal.weaponIcon === 'halberd' ? 'halberd' : 'spear';
  return pal.weaponIcon;
}

/** Curved blade held upright with its grip at (x, 75). `lean` tilts the tip. */
function drawBlade(ctx: Ctx, x: number, lean: number, color: string) {
  fill(ctx, `M${x - 2} 70 L${x + lean - 2} 34 Q${x + lean + 1} 28 ${x + lean + 4} 27 Q${x + lean + 5} 48 ${x + 3} 70 Z`, color);
  stroke(ctx, `M${x + 2} 69 L${x + lean + 3} 31`, '#ffffff', 1.4);
  stroke(ctx, `M${x - 5} 71 L${x + 6} 71`, GOLD, 3);
  stroke(ctx, `M${x} 73 L${x - 1} 81`, '#5b3524', 3.4);
}

function drawAxe(ctx: Ctx, x: number, dir: 1 | -1) {
  stroke(ctx, `M${x} 90 L${x} 48`, WOOD, 3);
  fill(ctx, `M${x} 49 L${x + dir * 9} 43 Q${x + dir * 17} 55 ${x + dir * 9} 67 L${x} 60 Z`, STEEL);
  stroke(ctx, `M${x + dir * 9.5} 44 Q${x + dir * 16} 55 ${x + dir * 9.5} 66`, '#f7fbff', 2);
}

/** Second weapon of a pair; drawn before the body so the off-hand overlaps it. */
function drawOffhandWeapon(ctx: Ctx, kind: WeaponKind) {
  if (kind === 'axes') drawAxe(ctx, 25, -1);
  if (kind === 'sabers') drawBlade(ctx, 26, -8, shade(STEEL, 24));
  if (kind === 'whip') stroke(ctx, 'M27 82 L17 42', shade(STEEL, -30), 4);
}

function drawWeapon(ctx: Ctx, kind: WeaponKind, pal: Palette) {
  const shaft = (top: number, color = WOOD) => {
    stroke(ctx, `M73 ${top} L71 121`, color, 3.2);
    stroke(ctx, `M74 ${top} L72 121`, shade(color, 34), 1);
  };
  switch (kind) {
    case 'spear':
      shaft(22);
      fill(ctx, 'M73 1 Q79 12 76 22 L70 22 Q67 12 73 1 Z', '#dfe8f2');
      stroke(ctx, 'M73 4 L73 20', '#ffffff', 1.5);
      fill(ctx, 'M68 22 L78 22 L80 32 L76 30 L73 34 L70 30 L66 32 Z', '#cf3329');
      break;
    case 'halberd':
      shaft(20);
      fill(ctx, 'M73 1 L77 20 L69 20 Z', '#dfe8f2');
      fill(ctx, 'M75 16 L82 12 Q91 24 82 36 L75 31 Q80 24 75 16 Z', STEEL);
      stroke(ctx, 'M82.5 13 Q90 24 82.5 35', '#ffffff', 1.5);
      break;
    case 'staff':
      shaft(12, '#6f7a88');
      dot(ctx, 73, 9, 6, 6, GOLD);
      dot(ctx, 73, 9, 2.6, 2.6, '#7a5a1e');
      stroke(ctx, 'M71 112 L71 121', GOLD, 5);
      break;
    case 'mace':
      shaft(30);
      dot(ctx, 73, 24, 7.5, 12, '#6b6470');
      for (const [x, y] of [[69, 17], [76, 18], [72, 23], [78, 26], [68, 28], [74, 31]]) dot(ctx, x, y, 1.4, 1.4, '#e4e9f0');
      break;
    case 'whip':
      stroke(ctx, 'M71 82 L82 38', STEEL, 4.4);
      stroke(ctx, 'M74 71 L82 40', '#eef3f8', 1.2);
      stroke(ctx, 'M69 70 L78 73', GOLD, 3);
      break;
    case 'axes':
      drawAxe(ctx, 72, 1);
      break;
    case 'bow':
      stroke(ctx, 'M70 38 Q88 56 86 75 Q88 94 70 112', '#8a5426', 4);
      stroke(ctx, 'M71 39 Q87 57 85 75', '#d39a55', 1.4);
      stroke(ctx, 'M70 38 L66 75 L70 112', '#efe6d0', 1);
      stroke(ctx, 'M57 75 L91 75', '#d9c9a3', 1.8);
      fill(ctx, 'M89 71.5 L96 75 L89 78.5 Z', '#e8eef5');
      break;
    case 'fan':
      stroke(ctx, 'M71 80 L73 68', WOOD, 3);
      form(ctx, 'M73 70 Q61 60 62 46 Q68 40 74 38 Q81 40 87 47 Q87 61 73 70 Z', '#f4efe2', 60, 88, 16);
      stroke(ctx, 'M73 68 L66 47 M73 68 L74 41 M73 68 L83 48', '#c8bda4', 1.2);
      dot(ctx, 73, 67, 3, 3, pal.accent);
      break;
    case 'spirit_sword':
      drawBlade(ctx, 72, 5, '#8fe0fa');
      break;
    case 'sabers':
      drawBlade(ctx, 72, 9, shade(STEEL, 24));
      break;
    case 'stones':
      dot(ctx, 72, 71, 5, 4.6, '#8d8f98');
      dot(ctx, 73.5, 69.5, 2, 1.6, '#d3d6de');
      break;
    case 'needle':
      stroke(ctx, 'M71 77 L82 58', '#e8eef5', 1.6);
      break;
    default:
      drawBlade(ctx, 72, 4, shade(STEEL, 30));
  }
}

/** Runs `draw` with the layout point (ax, ay) moved to (tx, ty) and scaled around it. */
function placed(ctx: Ctx, [ax, ay]: number[], [tx, ty]: number[], [sx, sy]: number[], draw: () => void) {
  ctx.save();
  ctx.translate(tx, ty);
  ctx.scale(sx, sy);
  ctx.translate(-ax, -ay);
  draw();
  ctx.restore();
}

// Chibi proportions: a big head on a short body, feet staying at y=124.
const BODY_SCALE = [0.86, 0.62];
const HEAD_SCALE = [1.34, 1.26];
const bodyY = (y: number) => 124 - (124 - y) * BODY_SCALE[1];

function drawBody(ctx: Ctx, draw: () => void) {
  placed(ctx, [48, 124], [48, 124], BODY_SCALE, draw);
}

/** Draws the upper body and returns the eye positions in canvas space. */
function drawUpperBody(ctx: Ctx, unit: BattleUnit, pal: Palette, armored: boolean, wideSleeves: boolean): DOMPoint[] {
  const weapon = weaponFor(unit, pal);
  const hand = (x: number, draw: () => void) =>
    placed(ctx, [x, 75], [48 + (x - 48) * BODY_SCALE[0], bodyY(75) - 3], [0.82, 0.82], draw);

  hand(26, () => drawOffhandWeapon(ctx, weapon));
  drawBody(ctx, () => {
    drawArm(ctx, pal, 'back', armored, wideSleeves);
    drawTorso(ctx, pal, armored);
  });
  let eyes: DOMPoint[] = [];
  placed(ctx, [48, 46], [48, bodyY(47) + 5], HEAD_SCALE, () => {
    drawHead(ctx, pal);
    eyes = [47, 55.5].map((x) => ctx.getTransform().transformPoint({ x, y: 32 }));
  });
  hand(71, () => drawWeapon(ctx, weapon, pal));
  drawBody(ctx, () => drawArm(ctx, pal, 'front', armored, wideSleeves));
  return eyes;
}

function drawHorse(ctx: Ctx, coat: string, pal: Palette, step: number) {
  const mane = '#241a18';
  const far = shade(coat, -34);
  const leg = (x: number, swing: number, color: string) => {
    form(ctx, `M${x} 92 L${x + 1 + swing} 108 L${x + swing} 121 L${x + 6 + swing} 121 L${x + 7 + swing} 108 L${x + 10} 92 Z`, color, x - 2, x + 12, 10);
    fill(ctx, `M${x - 1 + swing} 119 L${x + 7 + swing} 119 L${x + 8 + swing} 124 L${x - 1 + swing} 124 Z`, '#1d1817');
  };
  stroke(ctx, `M15 80 Q5 86 ${6 - step} 108`, mane, 7);
  leg(24, step * 2, far);
  leg(58, -step * 2, far);
  leg(15, -step * 2, coat);
  leg(66, step * 2, coat);
  form(ctx, 'M12 84 Q12 72 28 73 L62 73 Q72 66 76 50 L88 56 Q88 78 80 92 Q68 101 48 99 Q30 102 18 97 Q12 92 12 84 Z', coat, 4, 98);
  form(ctx, 'M75 52 Q76 42 83 41 Q89 46 95 57 Q96 63 90 64 Q84 63 80 60 Z', coat, 66, 96);
  fill(ctx, 'M77 44 L77 36 L82 41 Z', far);
  stroke(ctx, 'M77 45 Q69 54 66 70', mane, 5);
  dot(ctx, 84.5, 49.5, 1.7, 1.8, '#120d0c');
  dot(ctx, 92.5, 59, 1, 1, '#120d0c');
  stroke(ctx, 'M81 59 L88 50 M85 62 Q74 72 60 72', '#c9973a', 1.6);
  // Barding across chest and rump
  form(ctx, 'M28 72 L60 72 L62 92 Q46 97 27 92 Z', pal.accent, 24, 64);
  stroke(ctx, 'M28 91 Q45 96 61 91', pal.secondary, 3);
  stroke(ctx, 'M62 84 Q74 88 83 82 M27 84 Q20 85 13 82', pal.secondary, 2.4);
}

type Rgb = number[];
const mix = (a: Rgb, b: Rgb, t: number): Rgb => a.map((v, i) => Math.round(v + (b[i] - v) * t));

/** Pixel-art colour ramp: shadows drift towards violet, highlights towards warm cream. */
function ramp(color: string): Rgb[] {
  const base = parseColor(color);
  const shadow = [44, 24, 66];
  const light = [255, 238, 196];
  return [mix(base, shadow, 0.62), mix(base, shadow, 0.34), base, mix(base, light, 0.28), mix(base, light, 0.55)];
}

function nearest(colors: Rgb[], r: number, g: number, b: number): Rgb {
  let best = colors[0];
  let bestDist = Infinity;
  for (const c of colors) {
    const dist = 2 * (c[0] - r) ** 2 + 4 * (c[1] - g) ** 2 + 3 * (c[2] - b) ** 2;
    if (dist < bestDist) {
      bestDist = dist;
      best = c;
    }
  }
  return best;
}

/**
 * Reduces the layout canvas to 48x64 pixel art: every pixel snaps to a small set of ramps
 * (so no blurry in-between colours), faces are placed by hand, and the one-pixel outline
 * is tinted by the colour it surrounds.
 */
function pixelate(source: HTMLCanvasElement, eyes: DOMPoint[], pal: Palette, coat: string): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(PX_W, PX_H);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, PX_W, PX_H);
  const { data } = ctx.getImageData(0, 0, PX_W, PX_H);

  const colors = [pal.skin, pal.hair, pal.primary, pal.secondary, pal.accent, STEEL, GOLD, WOOD, '#453530', '#e9eef4'].flatMap(ramp);
  // Horse coats keep plain brown shades; the violet shadow ramp would turn them maroon
  colors.push(...[-56, -34, -14, 0, 18].map((d) => parseColor(shade(coat, d))));
  const pixels: Array<Rgb | null> = [];
  for (let i = 0; i < data.length; i += 4) {
    pixels.push(data[i + 3] > 120 ? nearest(colors, data[i], data[i + 1], data[i + 2]) : null);
  }
  const put = (x: number, y: number, color: Rgb) => {
    if (x >= 0 && y >= 0 && x < PX_W && y < PX_H) pixels[y * PX_W + x] = color;
  };

  const skinLight = ramp(pal.skin)[4];
  const blush = mix(parseColor(pal.skin), [222, 92, 84], 0.42);
  const youthful = pal.beard === 'none' && pal.headgear !== 'monk';
  eyes.forEach((eye) => {
    const x = Math.floor(eye.x / 2);
    const y = Math.round(eye.y / 2) - 1;
    for (let row = 0; row < 3; row++) put(x, y + row, [38, 22, 40]);
    put(x + 1, y, [38, 22, 40]);
    put(x + 1, y + 1, [96, 58, 62]);
    put(x + 1, y + 2, skinLight);
    if (youthful) {
      put(x, y + 4, blush);
      put(x + 1, y + 4, blush);
    }
    // Older or fiercer faces get a brow; young ones stay soft
    if (!youthful) for (const dx of [0, 1]) put(x + dx, y - 2, ramp(pal.hair)[1]);
  });

  const out = ctx.createImageData(PX_W, PX_H);
  const at = (x: number, y: number) => (x >= 0 && y >= 0 && x < PX_W && y < PX_H ? pixels[y * PX_W + x] : null);
  for (let y = 0; y < PX_H; y++) {
    for (let x = 0; x < PX_W; x++) {
      const inside = at(x, y);
      const edge = inside ?? at(x, y + 1) ?? at(x, y - 1) ?? at(x + 1, y) ?? at(x - 1, y);
      if (!edge) continue;
      const color = inside ?? mix(edge, [22, 12, 30], 0.8);
      out.data.set([...color, 255], (y * PX_W + x) * 4);
    }
  }
  ctx.putImageData(out, 0, 0);
  return canvas;
}

function fallbackPalette(unit: BattleUnit): Palette {
  return {
    skin: '#d9ae89',
    hair: '#222024',
    primary: unit.faction === 'enemy' ? '#7a2c2c' : '#2a4d7c',
    secondary: '#d4a64a',
    accent: '#c83228',
    headgear: 'helmet',
    beard: 'none',
    weaponIcon: 'spear',
  };
}

/** Heroes with a hand-painted 512x512 sprite in public/assets/sprites; everyone else is drawn in code. */
const PAINTED_SPRITES = new Set([
  // Liangshan
  'songjiang', 'lujunyi', 'wuyong', 'gongsunsheng', 'guansheng', 'linchong', 'qinming', 'huyanzhuo', 'huarong',
  'chaijin', 'luzhishen', 'wusong', 'dongping', 'zhangqing', 'yangzhi', 'xuning', 'daizong', 'likui', 'shijin',
  'zhangshun', 'ruanxiaoqi', 'shixiu', 'yanqing', 'sunli', 'yanshun', 'andaoquan', 'husanniang', 'chaogai',
  // Opponents in the playable stages
  'huangxin', 'liugao', 'huangwenbing', 'jiangzhou_dujian', 'zhulong', 'zhuhu', 'zhubiao', 'luantingyu',
  'enemy_soldier', 'enemy_archer', 'enemy_cavalry', 'enemy_chainhorse',
  'shiwengong', 'zengtu', 'zengsheng', 'gaoqiu', 'hancunbao', 'wangwende',
  'wuyanguang', 'yeludezhong', 'dalibo', 'enemy_liaocav', 'enemy_liaosoldier', 'enemy_liaoarcher',
  'shibao', 'dengyuanjue', 'pangwanchun', 'enemy_fangsoldier', 'enemy_fangarcher',
  'tongguan', 'enemy_jinsoldier', 'enemy_jincavalry', 'enemy_jinarcher',
  'fangla', 'fangjie', 'enemy_neishi',
  'caijing', 'yangjian', 'suyuanjing', 'enemy_baiguan', 'enemy_sishi',
]);
const SPRITE_PX = 512;
const spriteImages = new Map<string, HTMLImageElement>();

/** World size of a unit's billboard. Riders are painted smaller to fit their horse, so they scale up. */
export function getUnitPlaneSize(unit: BattleUnit): [number, number] {
  if (!PAINTED_SPRITES.has(unit.heroId)) return [1.2, 1.6];
  const size = unit.classId === 'cavalry' ? 1.65 : 1.45;
  return [size, size];
}

function renderProceduralUnit(unit: BattleUnit, frame: 0 | 1): HTMLCanvasElement {
  const isEnemy = unit.faction === 'enemy';
  const caped = unit.classId === 'leader' || Boolean(unit.isBoss) || CAPED_HEROES.has(unit.heroId);
  const pal = HERO_MAP[unit.heroId]?.portraitPalette ?? fallbackPalette(unit);
  const [canvas, ctx] = makeCanvas(W, H);
  const robed = ['leader', 'strategist', 'taoist'].includes(unit.classId) || pal.headgear === 'official';
  const armored = !robed && ['helmet', 'feather', 'liao_helm', 'woman'].includes(pal.headgear);

  const coat = isEnemy ? '#6b4630' : '#8a5a38';
  let eyes: DOMPoint[] = [];
  const drop = frame * 2; // one final pixel of breathing
  const cape = () => caped && drawBody(ctx, () => drawCape(ctx, pal.accent, frame * 2));

  if (unit.classId === 'cavalry') {
    drawHorse(ctx, coat, pal, frame);
    ctx.save();
    ctx.translate(6, 1 + drop);
    ctx.scale(0.86, 0.86);
    cape();
    form(ctx, 'M40 90 Q38 104 44 114 L54 114 Q58 102 58 90 Z', shade(pal.primary, -20), 36, 60);
    form(ctx, 'M43 111 L42 124 L58 124 Q58 119 54 118 L54 111 Z', '#3a2c26', 40, 58, 14);
    eyes = drawUpperBody(ctx, unit, pal, true, false);
    ctx.restore();
  } else {
    ctx.translate(0, drop);
    cape();
    ctx.translate(0, -drop);
    drawBody(ctx, () => drawLowerBody(ctx, pal, robed));
    ctx.translate(0, drop);
    eyes = drawUpperBody(ctx, unit, pal, armored, robed);
  }
  return pixelate(canvas, eyes, pal, coat);
}

function paintedTexture(unit: BattleUnit, frame: 0 | 1): THREE.CanvasTexture {
  const gen = getTextureGeneration();
  const [canvas, ctx] = makeCanvas(SPRITE_PX, SPRITE_PX);
  const tex = toTex(canvas, false);
  let img = spriteImages.get(unit.heroId);
  if (!img) {
    img = new Image();
    img.src = `./assets/sprites/${unit.heroId}.webp`;
    spriteImages.set(unit.heroId, img);
  }
  const source = img;
  const paint = () => {
    if (getTextureGeneration() !== gen || canvas.width === 0) return;
    if (source.naturalWidth <= 0 || source.naturalHeight <= 0) {
      paintFallback();
      return;
    }
    // Breathing: everything above the shins sinks a little, the feet stay planted
    const srcW = source.naturalWidth;
    const srcH = source.naturalHeight;
    const shinsSrc = Math.round(srcH * ((SPRITE_PX - 64) / SPRITE_PX));
    const shinsDst = SPRITE_PX - 64;
    const sink = frame * 4;
    const sinkSrc = Math.round((sink / SPRITE_PX) * srcH);
    ctx.clearRect(0, 0, SPRITE_PX, SPRITE_PX);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(source, 0, shinsSrc, srcW, srcH - shinsSrc, 0, shinsDst, SPRITE_PX, 64);
    ctx.drawImage(source, 0, 0, srcW, shinsSrc - sinkSrc, 0, sink, SPRITE_PX, shinsDst - sink);
    tex.needsUpdate = true;
  };
  const paintFallback = () => {
    if (getTextureGeneration() !== gen || canvas.width === 0) return;
    spriteImages.delete(unit.heroId);
    const fallback = renderProceduralUnit(unit, frame);
    ctx.clearRect(0, 0, SPRITE_PX, SPRITE_PX);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(fallback, 0, 0, SPRITE_PX, SPRITE_PX);
    tex.needsUpdate = true;
  };
  if (source.complete) {
    if (source.naturalWidth > 0) paint();
    else paintFallback();
  } else {
    source.addEventListener('load', paint, { once: true });
    source.addEventListener('error', paintFallback, { once: true });
  }
  return tex;
}

const CAPED_HEROES = new Set(['linchong', 'wusong', 'gongsunsheng']);

/**
 * Battle sprite: the painted one if the hero has it, otherwise 48x64 pixel art drawn in code.
 * Frame 1 is the "breathing" half of the idle loop. Horizontal facing is flipped on the mesh scale
 * rather than duplicating 512x512 textures per direction.
 */
export function getHD2DUnitTexture(unit: BattleUnit, frame: 0 | 1): THREE.CanvasTexture {
  if (PAINTED_SPRITES.has(unit.heroId)) {
    return cachedTexture(`sprite_${unit.heroId}_${frame}`, () => paintedTexture(unit, frame));
  }
  const isEnemy = unit.faction === 'enemy';
  const caped = unit.classId === 'leader' || Boolean(unit.isBoss) || CAPED_HEROES.has(unit.heroId);
  const key = ['unit', unit.heroId, unit.classId, isEnemy, caped, frame].join('_');

  return cachedTexture(key, () => toTex(renderProceduralUnit(unit, frame)));
}
