import * as THREE from 'three';
import { TerrainType } from '../types/game';
import { hash2d, shade } from './hd2dUtils';

const textureCache = new Map<string, THREE.CanvasTexture>();

/** Frees GPU copies and detaches them from the finished renderer; the canvases stay cached. */
export function releaseHD2DTextures() {
  for (const tex of textureCache.values()) tex.dispose();
}

export function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

export function toTex(canvas: HTMLCanvasElement, nearest = true, repeat = false): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = nearest ? THREE.NearestFilter : THREE.LinearFilter;
  tex.minFilter = nearest ? THREE.NearestFilter : THREE.LinearMipmapLinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = !nearest;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  tex.needsUpdate = true;
  return tex;
}

/** Returns the cached texture for `key`, painting it on first use. */
export function cachedTexture(key: string, paint: () => THREE.CanvasTexture): THREE.CanvasTexture {
  let tex = textureCache.get(key);
  if (!tex) {
    tex = paint();
    textureCache.set(key, tex);
  }
  return tex;
}

function toBumpTex(canvas: HTMLCanvasElement, repeat = false): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * Crisp 1px dark HD-2D outline around sprite silhouettes (Triangle Strategy / Octopath style).
 */
function applyPixelOutline(canvas: HTMLCanvasElement, outlineColor = '#140d09'): HTMLCanvasElement {
  const w = canvas.width;
  const h = canvas.height;
  const srcCtx = canvas.getContext('2d')!;
  const d = srcCtx.getImageData(0, 0, w, h).data;
  const [out, octx] = makeCanvas(w, h);
  octx.fillStyle = outlineColor;

  const opaque = (x: number, y: number) =>
    x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 160;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (opaque(x, y)) continue;
      if (opaque(x - 1, y) || opaque(x + 1, y) || opaque(x, y - 1) || opaque(x, y + 1)) {
        octx.fillRect(x, y, 1, 1);
      }
    }
  }
  octx.drawImage(canvas, 0, 0);
  return out;
}

/**
 * Generates high-detail 64x64 painterly pixel-art terrain textures + matching bump maps!
 */
export function getHD2DTerrainMaterialSet(
  terrain: TerrainType,
  variant = 0,
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const key = `t64_${terrain}_${variant}`;
  const bKey = `b64_${terrain}_${variant}`;
  const cached = textureCache.get(key);
  const cachedB = textureCache.get(bKey);
  if (cached && cachedB) return { map: cached, bumpMap: cachedB };

  const S = 64;
  const [c, ctx] = makeCanvas(S, S);
  const [bc, bctx] = makeCanvas(S, S);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, S, S);

  const px = (x: number, y: number, w: number, h: number, col: string, bump?: string) => {
    ctx.fillStyle = col;
    ctx.fillRect(x, y, w, h);
    if (bump) {
      bctx.fillStyle = bump;
      bctx.fillRect(x, y, w, h);
    }
  };

  switch (terrain) {
    case 'plain': {
      px(0, 0, S, S, '#56783d');
      // Soft painterly mossy patches
      for (let i = 0; i < 42; i++) {
        const rx = Math.floor(hash2d(i + variant * 11, 3) * 56);
        const ry = Math.floor(hash2d(i + variant * 17, 7) * 56);
        const rw = 4 + Math.floor(hash2d(i, variant) * 8);
        const rh = 3 + Math.floor(hash2d(variant, i) * 6);
        const pick = hash2d(i * 3, variant * 5);
        const col = pick > 0.6 ? '#678c49' : pick < 0.3 ? '#466430' : '#5e8242';
        px(rx, ry, rw, rh, col, pick > 0.6 ? '#9c9c9c' : '#686868');
      }
      // Fine grass blades & clover speckles
      for (let i = 0; i < 70; i++) {
        const gx = Math.floor(hash2d(i * 7 + variant, i) * 60) + 2;
        const gy = Math.floor(hash2d(i, i * 13 + variant) * 60) + 2;
        px(gx, gy, 1, 3, '#7ca358', '#bdbdbd');
        px(gx + 1, gy + 1, 1, 2, '#3d5929', '#505050');
      }
      // Occasional tiny warm wildflowers
      if (variant % 2 === 0) {
        for (let i = 0; i < 4; i++) {
          const fx = 8 + Math.floor(hash2d(i + variant * 9, 19) * 48);
          const fy = 8 + Math.floor(hash2d(23, i + variant * 13) * 48);
          px(fx, fy, 2, 2, i % 2 === 0 ? '#f0d878' : '#f7f0d4', '#e0e0e0');
        }
      }
      break;
    }
    case 'forest': {
      px(0, 0, S, S, '#375228');
      for (let i = 0; i < 55; i++) {
        const rx = Math.floor(hash2d(i + variant * 7, 5) * 56);
        const ry = Math.floor(hash2d(9, i + variant * 11) * 56);
        const col = i % 3 === 0 ? '#2b401e' : i % 3 === 1 ? '#456332' : '#5c462e';
        px(rx, ry, 6, 4, col, i % 3 === 2 ? '#a0a0a0' : '#707070');
      }
      // Fallen pine needles & mossy roots
      for (let i = 0; i < 45; i++) {
        const gx = Math.floor(hash2d(i * 5, variant + 3) * 60);
        const gy = Math.floor(hash2d(variant + 9, i * 11) * 60);
        px(gx, gy, 3, 1, '#705638', '#999');
      }
      break;
    }
    case 'road': {
      px(0, 0, S, S, '#9c7e54');
      // Hand-laid Song cobblestones & dirt mortar!
      for (let row = 0; row < 4; row++) {
        const y = row * 16;
        const off = (row % 2) * 8;
        for (let col = -1; col < 5; col++) {
          const x = col * 16 + off;
          const tone = hash2d(col + variant * 7, row * 13);
          const stone = tone > 0.65 ? '#bda075' : tone < 0.35 ? '#8f724b' : '#ab8d62';
          px(x + 2, y + 2, 13, 12, stone, '#c4c4c4');
          px(x + 2, y + 2, 13, 2, shade(stone, 18), '#e0e0e0');
          px(x + 2, y + 12, 13, 2, shade(stone, -24), '#454545');
        }
      }
      // Subtle moss tufts in cracks
      for (let i = 0; i < 10; i++) {
        const mx = Math.floor(hash2d(i + variant, 31) * 58);
        const my = Math.floor(hash2d(41, i + variant) * 58);
        px(mx, my, 3, 2, '#5a783f', '#909090');
      }
      break;
    }
    case 'plaza': {
      px(0, 0, S, S, '#5c606b');
      // Imperial carved Song flagstones
      for (let row = 0; row < 4; row++) {
        const y = row * 16;
        const off = (row % 2) * 16;
        for (let col = -1; col < 3; col++) {
          const x = col * 32 + off;
          const tone = hash2d(col * 5 + variant, row * 9);
          const colHex = tone > 0.5 ? '#878c99' : '#7a7f8c';
          px(x + 1, y + 1, 30, 14, colHex, '#bdbdbd');
          px(x + 1, y + 1, 30, 2, '#9fa5b5', '#dcdcdc');
          px(x + 1, y + 13, 30, 2, '#626673', '#4a4a4a');
        }
      }
      break;
    }
    case 'mountain': {
      px(0, 0, S, S, '#595047');
      for (let i = 0; i < 36; i++) {
        const rx = Math.floor(hash2d(i * 3 + variant, 11) * 52);
        const ry = Math.floor(hash2d(17, i * 5 + variant) * 52);
        const rw = 8 + Math.floor(hash2d(i, 2) * 10);
        const rh = 6 + Math.floor(hash2d(4, i) * 8);
        const t = hash2d(i + variant, i * 7);
        const col = t > 0.65 ? '#877a6c' : t < 0.35 ? '#453e37' : '#6e6256';
        px(rx, ry, rw, rh, col, t > 0.65 ? '#d8d8d8' : '#4a4a4a');
        px(rx, ry, rw, 2, shade(col, 20), '#f0f0f0');
      }
      // Moss on rocky shelf
      px(4, 6, 14, 7, '#4c6637', '#a8a8a8');
      px(42, 46, 16, 8, '#4c6637', '#a8a8a8');
      break;
    }
    case 'bridge': {
      px(0, 0, S, S, '#7d4f2b');
      for (let x = 0; x < S; x += 8) {
        const tone = (x / 8) % 2 === 0 ? '#966339' : '#85552f';
        px(x + 1, 4, 6, S - 8, tone, '#c8c8c8');
        px(x + 1, 4, 2, S - 8, shade(tone, 14), '#dcdcdc');
        px(x, 4, 1, S - 8, '#422814', '#303030');
        // Brass studs
        px(x + 3, 8, 2, 2, '#d9ab4c', '#fff');
        px(x + 3, S - 10, 2, 2, '#d9ab4c', '#fff');
      }
      // Red lacquer border rails
      px(0, 0, S, 5, '#9e2e24', '#e0e0e0');
      px(0, S - 5, S, 5, '#9e2e24', '#e0e0e0');
      break;
    }
    case 'village': {
      px(0, 0, S, S, '#8c7856');
      for (let i = 0; i < 30; i++) {
        const rx = Math.floor(hash2d(i + variant, 7) * 54);
        const ry = Math.floor(hash2d(13, i + variant) * 54);
        px(rx, ry, 8, 6, i % 2 === 0 ? '#9e8863' : '#786547', '#909090');
      }
      // Courtyard stone curb
      px(2, 2, S - 4, 3, '#6e6559', '#c0c0c0');
      px(2, S - 5, S - 4, 3, '#6e6559', '#c0c0c0');
      break;
    }
    case 'fort': {
      px(0, 0, S, S, '#8c724d');
      for (let i = 0; i < 24; i++) {
        const rx = Math.floor(hash2d(i, variant + 5) * 54);
        const ry = Math.floor(hash2d(variant + 9, i) * 54);
        px(rx, ry, 10, 6, i % 2 === 0 ? '#9e8159' : '#755e3d', '#a0a0a0');
      }
      // Timber border framing
      px(0, 0, S, 4, '#5e3c1f', '#d0d0d0');
      px(0, S - 4, S, 4, '#5e3c1f', '#d0d0d0');
      px(0, 0, 4, S, '#5e3c1f', '#d0d0d0');
      px(S - 4, 0, 4, S, '#5e3c1f', '#d0d0d0');
      break;
    }
    case 'castle': {
      px(0, 0, S, S, '#616673');
      for (let y = 0; y < S; y += 16) {
        for (let x = 0; x < S; x += 16) {
          px(x + 1, y + 1, 14, 14, (x + y) % 32 === 0 ? '#767c8a' : '#6c7280', '#c0c0c0');
        }
      }
      break;
    }
    case 'wall': {
      px(0, 0, S, S, '#545966');
      for (let x = 0; x < S; x += 16) {
        px(x + 1, 2, 14, S - 4, '#696f7d', '#c8c8c8');
        px(x + 1, 2, 14, 4, '#848b9c', '#ececec');
      }
      break;
    }
    default: {
      px(0, 0, S, S, '#1f5e82');
      break;
    }
  }

  const map = toTex(c, true);
  const bumpMap = toBumpTex(bc);
  textureCache.set(key, map);
  textureCache.set(bKey, bumpMap);
  return { map, bumpMap };
}

/**
 * 64x64 Stratified Cliff / Earth / Song Brick Side-Wall Textures + Bump Maps
 */
export function getHD2DSideMaterialSet(kind: 'earth' | 'rock' | 'stone' | 'wood'): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const key = `side64_${kind}`;
  const bKey = `sideB64_${kind}`;
  const cached = textureCache.get(key);
  const cachedB = textureCache.get(bKey);
  if (cached && cachedB) return { map: cached, bumpMap: cachedB };

  const S = 64;
  const [c, ctx] = makeCanvas(S, S);
  const [bc, bctx] = makeCanvas(S, S);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, S, S);

  if (kind === 'earth') {
    ctx.fillStyle = '#5c422c';
    ctx.fillRect(0, 0, S, S);
    // Lush overhanging grassy lip
    ctx.fillStyle = '#4e7337';
    ctx.fillRect(0, 0, S, 10);
    for (let x = 0; x < S; x += 6) {
      const drop = 4 + Math.floor(hash2d(x, 3) * 8);
      ctx.fillStyle = '#40612c';
      ctx.fillRect(x, 8, 5, drop);
      bctx.fillStyle = '#dcdcdc';
      bctx.fillRect(x, 0, 5, 8 + drop);
    }
    for (let i = 0; i < 36; i++) {
      const rx = Math.floor(hash2d(i, 7) * 56);
      const ry = 14 + Math.floor(hash2d(11, i) * 46);
      ctx.fillStyle = i % 2 === 0 ? '#73553a' : '#45311f';
      ctx.fillRect(rx, ry, 9, 5);
      bctx.fillStyle = i % 2 === 0 ? '#b0b0b0' : '#505050';
      bctx.fillRect(rx, ry, 9, 5);
    }
  } else if (kind === 'rock') {
    ctx.fillStyle = '#4f4740';
    ctx.fillRect(0, 0, S, S);
    for (let y = 0; y < S; y += 10) {
      ctx.fillStyle = '#332d28';
      ctx.fillRect(0, y, S, 2);
      for (let x = 0; x < S; x += 16) {
        const off = (y / 10) % 2 === 0 ? 0 : 8;
        const tone = hash2d(x, y);
        ctx.fillStyle = tone > 0.55 ? '#756a5f' : '#5e554c';
        ctx.fillRect((x + off) % S, y + 2, 14, 8);
        ctx.fillStyle = '#8f8274';
        ctx.fillRect((x + off) % S, y + 2, 14, 2);
        bctx.fillStyle = '#d4d4d4';
        bctx.fillRect((x + off) % S, y + 2, 14, 6);
      }
    }
  } else if (kind === 'stone') {
    ctx.fillStyle = '#3b3e47';
    ctx.fillRect(0, 0, S, S);
    for (let row = 0; row < 4; row++) {
      const y = row * 16;
      const off = (row % 2) * 16;
      for (let col = -1; col < 3; col++) {
        const x = col * 32 + off;
        const t = hash2d(col + 3, row * 7);
        ctx.fillStyle = t > 0.5 ? '#666b7a' : '#5a5f6e';
        ctx.fillRect(x + 2, y + 2, 28, 13);
        ctx.fillStyle = '#7f8696';
        ctx.fillRect(x + 2, y + 2, 28, 2);
        bctx.fillStyle = '#cfcfcf';
        bctx.fillRect(x + 2, y + 2, 28, 12);
      }
    }
  } else {
    ctx.fillStyle = '#5c3b1e';
    ctx.fillRect(0, 0, S, S);
    for (let x = 0; x < S; x += 8) {
      ctx.fillStyle = x % 16 === 0 ? '#784e2a' : '#6b4423';
      ctx.fillRect(x + 1, 0, 6, S);
      bctx.fillStyle = '#c8c8c8';
      bctx.fillRect(x + 1, 0, 6, S);
    }
  }

  const map = toTex(c, true, true);
  const bumpMap = toBumpTex(bc, true);
  textureCache.set(key, map);
  textureCache.set(bKey, bumpMap);
  return { map, bumpMap };
}

/**
 * Lush 64x96 Detailed Pixel-Painted Chinese Pine & Autumn Maple Tree Textures!
 */
export function getHD2DTreeTexture(style: 'pine' | 'pine_dark' | 'maple' = 'pine'): THREE.CanvasTexture {
  const key = `tree64_${style}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [c, ctx] = makeCanvas(64, 96);
  const palette =
    style === 'maple'
      ? { dark: '#6b2218', mid: '#a83a22', light: '#d96629', sun: '#f5a742' }
      : style === 'pine_dark'
        ? { dark: '#152e1c', mid: '#214729', light: '#356b38', sun: '#5d994e' }
        : { dark: '#1c3b20', mid: '#2d5c2e', light: '#47823e', sun: '#78b856' };

  // Sculpted gnarled bark trunk & roots
  ctx.fillStyle = '#3d2515';
  ctx.fillRect(27, 64, 10, 30);
  ctx.fillStyle = '#5c3922';
  ctx.fillRect(29, 64, 6, 28);
  ctx.fillStyle = '#754b2e';
  ctx.fillRect(32, 65, 2, 26);
  // Flared roots
  ctx.fillStyle = '#472c19';
  ctx.fillRect(23, 88, 18, 6);

  // Helper to paint a layered pixel foliage cluster
  const drawCanopy = (cx: number, cy: number, rx: number, ry: number) => {
    for (let y = -ry; y <= ry; y += 2) {
      for (let x = -rx; x <= rx; x += 2) {
        const dist = (x * x) / (rx * rx) + (y * y) / (ry * ry);
        const jitter = hash2d(cx + x, cy + y) * 0.25;
        if (dist + jitter > 1.05) continue;
        // Upper-right sunlit highlight, lower-left deep shadow
        const lightScore = (x / rx) * 0.45 - (y / ry) * 0.65 + (hash2d(x * 3, y * 5) - 0.5) * 0.3;
        ctx.fillStyle =
          lightScore > 0.42
            ? palette.sun
            : lightScore > 0.08
              ? palette.light
              : lightScore > -0.32
                ? palette.mid
                : palette.dark;
        ctx.fillRect(Math.round(cx + x), Math.round(cy + y), 2, 2);
      }
    }
  };

  if (style === 'maple') {
    drawCanopy(22, 54, 18, 14);
    drawCanopy(42, 50, 18, 14);
    drawCanopy(32, 34, 22, 18);
    drawCanopy(34, 20, 14, 12);
  } else {
    // Classic Song mountain pine tiers
    drawCanopy(32, 62, 25, 11);
    drawCanopy(24, 48, 20, 10);
    drawCanopy(39, 44, 19, 10);
    drawCanopy(32, 30, 18, 11);
    drawCanopy(32, 16, 12, 10);
  }

  const outlined = applyPixelOutline(c, '#11170e');
  const tex = toTex(outlined, true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Waterbank reeds & marsh grass cluster (like Mount Liangshan!)
 */
export function getHD2DReedTexture(): THREE.CanvasTexture {
  const key = 'reed_cluster';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [c, ctx] = makeCanvas(32, 40);
  const stalks = [6, 10, 14, 18, 22, 25];
  for (const sx of stalks) {
    const h = 18 + Math.floor(hash2d(sx, 7) * 16);
    const lean = Math.round((sx - 15) * 0.25);
    for (let y = 0; y < h; y += 2) {
      const px = Math.round(sx + (lean * y) / h);
      const py = 38 - y;
      ctx.fillStyle = y > h * 0.65 ? '#89a854' : '#4a6e34';
      ctx.fillRect(px, py, 2, 2);
    }
    // Golden reed plume tip
    ctx.fillStyle = '#d9be7a';
    ctx.fillRect(Math.round(sx + lean) - 1, 36 - h, 3, 5);
  }
  const tex = toTex(applyPixelOutline(c, '#162111'), true);
  textureCache.set(key, tex);
  return tex;
}

/**
 * Lush wildflower & grass tuft
 */
export function getHD2DGrassTuftTexture(): THREE.CanvasTexture {
  const key = 'grass_tuft_32';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const [c, ctx] = makeCanvas(24, 20);
  for (let i = 0; i < 9; i++) {
    const bx = 3 + i * 2;
    const h = 7 + Math.floor(hash2d(i, 5) * 9);
    ctx.fillStyle = i % 2 === 0 ? '#5c8c42' : '#7cb056';
    ctx.fillRect(bx, 19 - h, 2, h);
    if (i === 3 || i === 6) {
      ctx.fillStyle = i === 3 ? '#ffe480' : '#fff5d1';
      ctx.fillRect(bx, 17 - h, 2, 2);
    }
  }
  const tex = toTex(c, true);
  textureCache.set(key, tex);
  return tex;
}
