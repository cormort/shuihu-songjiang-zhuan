import { HERO_MAP } from '../data/heroes';
import { shade } from './hd2dUtils';

const portraitCache = new Map<string, string>();

/**
 * High-craft 160x160 Chinese Ink & Watercolor Portrait Renderer (Octopath / KOEI style)
 * Replaces blocky 32x32 squares with expressive illustrated hero portraits:
 * - Sculpted facial shading, brow/eyes/iris highlights, cheekbones & beard brushwork
 * - Ornate Song-dynasty headgear (winged official hat, pheasant-plume helm, monk circlet, Daoist crown)
 * - Layered armor plates, embroidery trim, weapons & warm golden-hour rim lighting
 */
export function getHighResPortraitDataUrl(heroId: string): string {
  const cached = portraitCache.get(heroId);
  if (cached) return cached;

  const size = 160;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const hero = HERO_MAP[heroId];

  // 1. Atmospheric Ink-Wash & Warm Rim Backdrop
  const bgGrad = ctx.createRadialGradient(size * 0.65, size * 0.3, 12, size * 0.5, size * 0.5, size * 0.78);
  if (!hero) {
    bgGrad.addColorStop(0, '#4f3b24');
    bgGrad.addColorStop(1, '#17110c');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, size, size);
    drawScrollEmblem(ctx, size);
    const url = canvas.toDataURL();
    portraitCache.set(heroId, url);
    return url;
  }

  const pal = hero.portraitPalette;
  bgGrad.addColorStop(0, '#59422b');
  bgGrad.addColorStop(0.55, '#2b2019');
  bgGrad.addColorStop(1, '#120d0a');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, size, size);

  // Subtle ink cloud swirls in background
  ctx.save();
  ctx.globalAlpha = 0.14;
  ctx.fillStyle = '#f2c97d';
  ctx.beginPath();
  ctx.arc(size * 0.74, size * 0.28, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = pal.accent;
  ctx.beginPath();
  ctx.arc(size * 0.24, size * 0.75, 48, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 2. Signature Weapon Silhouette Behind Right Shoulder
  drawPortraitWeapon(ctx, pal.weaponIcon, pal.secondary, pal.accent);

  // 3. Flowing Cape / Mantle
  ctx.save();
  ctx.fillStyle = pal.accent;
  ctx.beginPath();
  ctx.moveTo(22, 160);
  ctx.quadraticCurveTo(26, 108, 48, 102);
  ctx.lineTo(116, 102);
  ctx.quadraticCurveTo(138, 114, 144, 160);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#18100c';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();

  // 4. Layered Song Armor / Official Robe / Kasaya
  const bodyGrad = ctx.createLinearGradient(30, 102, 130, 160);
  bodyGrad.addColorStop(0, lighten(pal.primary, 24));
  bodyGrad.addColorStop(0.55, pal.primary);
  bodyGrad.addColorStop(1, darken(pal.primary, 36));
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(16, 160);
  ctx.quadraticCurveTo(28, 114, 54, 105);
  ctx.lineTo(106, 105);
  ctx.quadraticCurveTo(132, 114, 144, 160);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#18100c';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Ornate Crossed Song Collar (交領右衽)
  ctx.beginPath();
  ctx.moveTo(58, 104);
  ctx.lineTo(84, 144);
  ctx.lineTo(102, 104);
  ctx.strokeStyle = pal.secondary;
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.strokeStyle = '#1b120d';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Gold Shoulder Pauldrons / Silk Embroidery
  drawPauldron(ctx, 36, 120, pal.secondary, pal.primary, -0.3);
  drawPauldron(ctx, 124, 120, pal.secondary, pal.primary, 0.3);

  // Chest centerpiece emblem / beads
  if (heroId === 'wusong' || heroId === 'luzhishen') {
    // Iron prayer beads across chest
    for (let i = 0; i < 9; i++) {
      const t = i / 8;
      const bx = 52 + t * 56;
      const by = 114 + Math.sin(t * Math.PI) * 26;
      ctx.fillStyle = '#3b3532';
      ctx.beginPath();
      ctx.arc(bx, by, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#8c837a';
      ctx.beginPath();
      ctx.arc(bx - 1.5, by - 1.5, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Gilded chest plate / jade medallion
    ctx.fillStyle = pal.secondary;
    ctx.beginPath();
    ctx.ellipse(80, 142, 12, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1c130c';
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }

  // 5. Neck with under-chin shadow
  ctx.fillStyle = darken(pal.skin, 18);
  ctx.beginPath();
  ctx.roundRect(67, 88, 26, 25, 8);
  ctx.fill();
  ctx.fillStyle = 'rgba(20,10,5,0.34)';
  ctx.beginPath();
  ctx.ellipse(80, 96, 14, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  // 6. Ears
  ctx.fillStyle = darken(pal.skin, 8);
  ctx.beginPath();
  ctx.ellipse(49, 72, 6, 11, -0.1, 0, Math.PI * 2);
  ctx.ellipse(111, 72, 6, 11, 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#24160e';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // 7. Sculpted Head & Warm Rim-Lit Skin Shading
  const faceGrad = ctx.createRadialGradient(92, 60, 8, 80, 72, 42);
  faceGrad.addColorStop(0, lighten(pal.skin, 22));
  faceGrad.addColorStop(0.65, pal.skin);
  faceGrad.addColorStop(1, darken(pal.skin, 28));

  ctx.fillStyle = faceGrad;
  ctx.beginPath();
  ctx.moveTo(52, 54);
  ctx.quadraticCurveTo(51, 82, 63, 95);
  ctx.quadraticCurveTo(80, 106, 97, 95);
  ctx.quadraticCurveTo(109, 82, 108, 54);
  ctx.quadraticCurveTo(80, 38, 52, 54);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#24160e';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Subtle warm sunset rim highlight along right cheek
  ctx.strokeStyle = 'rgba(255, 222, 148, 0.55)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(105, 56);
  ctx.quadraticCurveTo(106, 78, 95, 93);
  ctx.stroke();

  // 8. Hair Base (unless bald monk Lu Zhishen)
  if (pal.headgear !== 'monk') {
    ctx.fillStyle = pal.hair;
    ctx.beginPath();
    ctx.moveTo(49, 64);
    ctx.quadraticCurveTo(48, 38, 80, 36);
    ctx.quadraticCurveTo(112, 38, 111, 64);
    ctx.quadraticCurveTo(104, 52, 98, 50);
    ctx.quadraticCurveTo(80, 46, 62, 50);
    ctx.quadraticCurveTo(56, 52, 49, 64);
    ctx.closePath();
    ctx.fill();
  } else {
    // 6 incense scars on monk forehead
    ctx.fillStyle = '#7a452a';
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.arc(65 + i * 6, 47, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // 9. Expressive Eyes, Heroic Eyebrows, Nose & Mouth
  const isFierce = heroId === 'likui' || heroId === 'luzhishen' || heroId === 'wusong' || heroId === 'yanshun';
  const browTilt = isFierce ? 5 : 2.5;

  // Eyebrows (ink brushstroke)
  ctx.strokeStyle = pal.hair;
  ctx.lineWidth = isFierce ? 4.2 : 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(57, 62 - browTilt * 0.5);
  ctx.quadraticCurveTo(66, 59, 73, 62 + browTilt);
  ctx.moveTo(103, 62 - browTilt * 0.5);
  ctx.quadraticCurveTo(94, 59, 87, 62 + browTilt);
  ctx.stroke();

  // Eyes (almond heroic eyes with white sclera, dark iris, crisp specular gleam)
  for (const [ex, dir] of [
    [66, 1],
    [94, -1],
  ] as const) {
    ctx.fillStyle = '#faf5eb';
    ctx.beginPath();
    ctx.ellipse(ex, 69, 6.8, 3.8, dir * 0.08, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#1b1412';
    ctx.beginPath();
    ctx.arc(ex + dir * 0.8, 69, 3.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fff9e6';
    ctx.beginPath();
    ctx.arc(ex + dir * 1.8, 67.8, 1.1, 0, Math.PI * 2);
    ctx.fill();

    // Upper eyelid ink line
    ctx.strokeStyle = '#1a110c';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(ex - 7.5, 69);
    ctx.quadraticCurveTo(ex, 64, ex + 7.5, 69);
    ctx.stroke();
  }

  // Sculpted Nose bridge & shadow
  ctx.strokeStyle = darken(pal.skin, 34);
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(79, 68);
  ctx.lineTo(77, 79);
  ctx.quadraticCurveTo(80, 82, 84, 79);
  ctx.stroke();

  // Mouth
  ctx.strokeStyle = pal.headgear === 'woman' ? '#b8424d' : '#6b362a';
  ctx.lineWidth = pal.headgear === 'woman' ? 2.6 : 2.2;
  ctx.beginPath();
  if (heroId === 'likui') {
    ctx.moveTo(70, 88);
    ctx.quadraticCurveTo(80, 84, 90, 88);
  } else if (pal.headgear === 'woman') {
    ctx.moveTo(74, 88);
    ctx.quadraticCurveTo(80, 91, 86, 88);
  } else {
    ctx.moveTo(72, 88);
    ctx.quadraticCurveTo(80, 90.5, 88, 88);
  }
  ctx.stroke();

  // 10. Inked Beard Brushwork
  drawBeard(ctx, pal.beard, pal.hair);

  // 11. Song-Dynasty Headgear
  drawHeadgear(ctx, pal.headgear, pal.primary, pal.secondary, pal.accent);

  // 12. Subtle Golden Filigree Portrait Frame + Corner Vignette
  const vig = ctx.createRadialGradient(size / 2, size / 2, size * 0.34, size / 2, size / 2, size * 0.72);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(10,7,4,0.45)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#c9a354';
  ctx.lineWidth = 3;
  ctx.strokeRect(1.5, 1.5, size - 3, size - 3);
  ctx.strokeStyle = 'rgba(255, 232, 168, 0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(5.5, 5.5, size - 11, size - 11);

  const url = canvas.toDataURL();
  portraitCache.set(heroId, url);
  return url;
}

function drawScrollEmblem(ctx: CanvasRenderingContext2D, size: number) {
  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.fillStyle = '#dec99b';
  ctx.beginPath();
  ctx.roundRect(-36, -46, 72, 92, 4);
  ctx.fill();
  ctx.strokeStyle = '#5c3c1e';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#8c5a2b';
  ctx.fillRect(-44, -52, 88, 10);
  ctx.fillRect(-44, 42, 88, 10);
  ctx.fillStyle = '#3b2817';
  ctx.font = 'bold 28px "Noto Serif TC", serif';
  ctx.textAlign = 'center';
  ctx.fillText('水', 0, -6);
  ctx.fillText('滸', 0, 26);
  ctx.restore();
}

function drawPauldron(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  gold: string,
  base: string,
  rot: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  const g = ctx.createLinearGradient(-16, -12, 16, 12);
  g.addColorStop(0, lighten(gold, 28));
  g.addColorStop(1, darken(gold, 28));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, 0, 18, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1c120b';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = base;
  ctx.beginPath();
  ctx.ellipse(0, 2, 11, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBeard(ctx: CanvasRenderingContext2D, beard: string, hair: string) {
  if (beard === 'none') return;
  ctx.save();
  ctx.fillStyle = hair;
  ctx.strokeStyle = hair;
  if (beard === 'mustache') {
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(78, 84);
    ctx.quadraticCurveTo(68, 83, 62, 90);
    ctx.moveTo(82, 84);
    ctx.quadraticCurveTo(92, 83, 98, 90);
    ctx.stroke();
    // Neat goatee
    ctx.beginPath();
    ctx.moveTo(74, 93);
    ctx.quadraticCurveTo(80, 112, 86, 93);
    ctx.fill();
  } else if (beard === 'short') {
    ctx.beginPath();
    ctx.moveTo(57, 81);
    ctx.quadraticCurveTo(60, 102, 80, 108);
    ctx.quadraticCurveTo(100, 102, 103, 81);
    ctx.quadraticCurveTo(96, 91, 80, 93);
    ctx.quadraticCurveTo(64, 91, 57, 81);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(67, 85);
    ctx.quadraticCurveTo(80, 81, 93, 85);
    ctx.stroke();
  } else if (beard === 'full') {
    ctx.beginPath();
    ctx.moveTo(53, 76);
    ctx.quadraticCurveTo(54, 112, 80, 119);
    ctx.quadraticCurveTo(106, 112, 107, 76);
    ctx.quadraticCurveTo(98, 88, 80, 89);
    ctx.quadraticCurveTo(62, 88, 53, 76);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#120d0a';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  ctx.restore();
}

function drawHeadgear(
  ctx: CanvasRenderingContext2D,
  headgear: string,
  primary: string,
  secondary: string,
  accent: string,
) {
  ctx.save();
  if (headgear === 'official') {
    // Classic Song-dynasty long-winged black gauze cap (展腳襆頭)
    ctx.fillStyle = '#1b1d26';
    ctx.strokeStyle = '#0d0e12';
    ctx.lineWidth = 2;
    // Wings
    ctx.beginPath();
    ctx.roundRect(8, 38, 144, 7, 3);
    ctx.fill();
    ctx.stroke();
    // Cap crown
    ctx.beginPath();
    ctx.roundRect(50, 22, 60, 28, [12, 12, 4, 4]);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2d3140';
    ctx.fillRect(58, 26, 44, 10);
    // Gold jade ornament
    ctx.fillStyle = secondary;
    ctx.beginPath();
    ctx.ellipse(80, 39, 8, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (headgear === 'helmet') {
    const hg = ctx.createLinearGradient(50, 18, 110, 50);
    hg.addColorStop(0, '#c2cdd9');
    hg.addColorStop(0.5, '#7c8896');
    hg.addColorStop(1, '#3f4652');
    ctx.fillStyle = hg;
    ctx.beginPath();
    ctx.moveTo(47, 52);
    ctx.quadraticCurveTo(48, 22, 80, 19);
    ctx.quadraticCurveTo(112, 22, 113, 52);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#181412';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    // Gold brow band
    ctx.fillStyle = secondary;
    ctx.fillRect(48, 46, 64, 6);
    // Crimson horsehair plume
    ctx.fillStyle = '#c83228';
    ctx.beginPath();
    ctx.moveTo(80, 19);
    ctx.quadraticCurveTo(70, 5, 80, 3);
    ctx.quadraticCurveTo(95, 8, 92, 22);
    ctx.closePath();
    ctx.fill();
  } else if (headgear === 'feather') {
    // Silver helm + Twin sweeping golden pheasant feathers (花榮雉雞翎!)
    ctx.strokeStyle = '#e8b948';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(64, 28);
    ctx.quadraticCurveTo(36, 4, 16, 16);
    ctx.moveTo(96, 28);
    ctx.quadraticCurveTo(124, 4, 144, 16);
    ctx.stroke();
    ctx.strokeStyle = '#c83228';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 5]);
    ctx.stroke();
    ctx.setLineDash([]);

    const sg = ctx.createLinearGradient(50, 22, 110, 50);
    sg.addColorStop(0, '#eef4fa');
    sg.addColorStop(1, '#8796a8');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(48, 50);
    ctx.quadraticCurveTo(50, 24, 80, 22);
    ctx.quadraticCurveTo(110, 24, 112, 50);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#1a1c24';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(80, 36, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (headgear === 'bandana') {
    ctx.fillStyle = secondary;
    ctx.beginPath();
    ctx.roundRect(47, 42, 66, 12, 4);
    ctx.fill();
    ctx.strokeStyle = '#1c120c';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Trailing knot ribbon
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(111, 46);
    ctx.lineTo(128, 54);
    ctx.lineTo(122, 66);
    ctx.lineTo(108, 52);
    ctx.closePath();
    ctx.fill();
  } else if (headgear === 'monk') {
    // Golden Buddhist headband circlet
    ctx.fillStyle = '#e0b34c';
    ctx.fillRect(49, 49, 62, 6);
    ctx.strokeStyle = '#4a2f0c';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(49, 49, 62, 6);
  } else if (headgear === 'taoist') {
    // Song Daoist topknot + Lotus/Taiji crown
    ctx.fillStyle = '#243554';
    ctx.beginPath();
    ctx.roundRect(58, 18, 44, 28, [10, 10, 3, 3]);
    ctx.fill();
    ctx.strokeStyle = '#121826';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#f0c869';
    ctx.beginPath();
    ctx.arc(80, 31, 7, 0, Math.PI * 2);
    ctx.fill();
    // Wooden hairpin
    ctx.strokeStyle = '#f0c869';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(46, 28);
    ctx.lineTo(114, 28);
    ctx.stroke();
  } else if (headgear === 'woman') {
    // Song noblewoman / heroine chignon with golden phoenix hairpin & silk ribbon
    ctx.fillStyle = '#1b1820';
    ctx.beginPath();
    ctx.arc(80, 28, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(54, 42, 12, 0, Math.PI * 2);
    ctx.arc(106, 42, 12, 0, Math.PI * 2);
    ctx.fill();
    // Golden phoenix hairpin & blossoms
    ctx.strokeStyle = secondary;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(42, 26);
    ctx.lineTo(118, 26);
    ctx.stroke();
    ctx.fillStyle = primary;
    ctx.beginPath();
    ctx.arc(62, 32, 5.5, 0, Math.PI * 2);
    ctx.arc(98, 32, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = secondary;
    ctx.beginPath();
    ctx.arc(80, 24, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (headgear === 'emperor') {
    // Imperial Golden Dragon Crown (翼善冠 / 冕冠)
    ctx.fillStyle = '#1f1916';
    ctx.fillRect(36, 22, 88, 7);
    const cg = ctx.createLinearGradient(52, 16, 108, 48);
    cg.addColorStop(0, '#ffe999');
    cg.addColorStop(0.5, '#d9a438');
    cg.addColorStop(1, '#8c5f14');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.roundRect(50, 26, 60, 24, [10, 10, 3, 3]);
    ctx.fill();
    ctx.strokeStyle = '#3b2408';
    ctx.lineWidth = 2;
    ctx.stroke();
    // Hanging jade pearls
    ctx.fillStyle = '#f7ebd2';
    for (let i = 0; i < 6; i++) {
      const px = 46 + i * 13.5;
      ctx.fillRect(px, 29, 1.5, 16);
      ctx.beginPath();
      ctx.arc(px + 0.75, 46, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(80, 38, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (headgear === 'liao_helm') {
    // Liao Northern Iron Spired Helm with fur trim
    const lg = ctx.createLinearGradient(46, 14, 114, 52);
    lg.addColorStop(0, '#a8b5c2');
    lg.addColorStop(0.5, '#586675');
    lg.addColorStop(1, '#2a323b');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.moveTo(45, 52);
    ctx.quadraticCurveTo(48, 22, 80, 12);
    ctx.quadraticCurveTo(112, 22, 115, 52);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#14181e';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    // Fur rim & tall spike
    ctx.fillStyle = '#d9cfb8';
    ctx.fillRect(44, 46, 72, 7);
    ctx.fillStyle = '#c83228';
    ctx.fillRect(78, 2, 4, 14);
  }
  void primary;
  ctx.restore();
}

function drawPortraitWeapon(
  ctx: CanvasRenderingContext2D,
  weapon: string,
  gold: string,
  accent: string,
) {
  ctx.save();
  if (weapon === 'spear' || weapon === 'staff') {
    ctx.strokeStyle = '#7d5630';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(126, 158);
    ctx.lineTo(138, 10);
    ctx.stroke();
    if (weapon === 'spear') {
      ctx.fillStyle = '#e6eef7';
      ctx.beginPath();
      ctx.moveTo(138, 4);
      ctx.lineTo(131, 32);
      ctx.lineTo(145, 32);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#c83228';
      ctx.beginPath();
      ctx.ellipse(137, 36, 9, 5, 0.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = gold;
      ctx.fillRect(132, 8, 12, 16);
    }
  } else if (weapon === 'bow') {
    ctx.strokeStyle = '#a87536';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(110, 82, 48, -0.85, 0.95);
    ctx.stroke();
    ctx.strokeStyle = '#f2e8cf';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(141, 46);
    ctx.lineTo(138, 120);
    ctx.stroke();
  } else if (weapon === 'fan') {
    ctx.fillStyle = '#f2ede0';
    ctx.beginPath();
    ctx.moveTo(128, 134);
    ctx.arc(128, 134, 48, -Math.PI * 0.85, -Math.PI * 0.22);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#b8a88a';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  } else if (weapon === 'axes') {
    ctx.strokeStyle = '#5c3c22';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(128, 155);
    ctx.lineTo(138, 30);
    ctx.stroke();
    ctx.fillStyle = '#c2ccd6';
    ctx.beginPath();
    ctx.moveTo(136, 36);
    ctx.quadraticCurveTo(158, 52, 154, 80);
    ctx.lineTo(134, 72);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#1f2329';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (weapon === 'halberd') {
    // Crescent blade / Green Dragon Glaive (青龍偃月刀 / 方天畫戟)
    ctx.strokeStyle = '#6e4924';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(126, 158);
    ctx.lineTo(136, 16);
    ctx.stroke();
    ctx.fillStyle = '#dce6f2';
    ctx.beginPath();
    ctx.moveTo(136, 12);
    ctx.quadraticCurveTo(156, 28, 148, 66);
    ctx.lineTo(132, 56);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#1d2228';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = gold;
    ctx.fillRect(130, 56, 11, 7);
  } else if (weapon === 'mace') {
    // Wolf-fang mace / meteor hammer
    ctx.strokeStyle = '#5c3c22';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(126, 156);
    ctx.lineTo(136, 44);
    ctx.stroke();
    ctx.fillStyle = '#8b96a3';
    ctx.beginPath();
    ctx.ellipse(137, 32, 13, 18, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1b1f24';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = gold;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(137 + Math.cos(a) * 12, 32 + Math.sin(a) * 16, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (weapon === 'whip') {
    // Bamboo-segmented twin steel whips (雙鋼鞭)
    ctx.strokeStyle = '#b4c0cc';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(128, 150);
    ctx.lineTo(138, 18);
    ctx.stroke();
    ctx.strokeStyle = '#262b33';
    ctx.lineWidth = 2;
    for (let y = 26; y < 140; y += 16) {
      ctx.beginPath();
      ctx.moveTo(126, y);
      ctx.lineTo(142, y - 2);
      ctx.stroke();
    }
  } else if (weapon === 'stones') {
    // Featherless flying stones (沒羽飛石)
    for (const [sx, sy, r] of [
      [132, 42, 9],
      [146, 62, 7],
      [126, 72, 6],
    ]) {
      ctx.fillStyle = '#b8c4cf';
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1c2026';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }
  } else if (weapon === 'needle') {
    // Physician's gold needle & medicine gourd
    ctx.fillStyle = '#c48f3d';
    ctx.beginPath();
    ctx.arc(136, 72, 14, 0, Math.PI * 2);
    ctx.arc(136, 52, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3b240c';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = '#ffe58f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(126, 26);
    ctx.lineTo(146, 38);
    ctx.stroke();
  } else {
    // Gleaming Song sword / sabers
    ctx.fillStyle = '#dce6f2';
    ctx.beginPath();
    ctx.moveTo(136, 12);
    ctx.lineTo(143, 28);
    ctx.lineTo(134, 128);
    ctx.lineTo(126, 128);
    ctx.lineTo(130, 28);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#1d2026';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    ctx.fillStyle = gold;
    ctx.fillRect(118, 126, 26, 7);
    ctx.fillStyle = accent;
    ctx.fillRect(128, 133, 6, 18);
  }
  ctx.restore();
}

const lighten = shade;
const darken = (hex: string, amt: number) => shade(hex, -amt);
