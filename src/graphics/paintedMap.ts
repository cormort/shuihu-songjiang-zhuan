import * as THREE from 'three';
import { SceneryArt, StageConfig, TerrainType, WeatherType } from '../types/game';
import { cachedTexture, evictTexture, getTextureGeneration, makeCanvas } from './hd2dAssets';
import { addLighting, buildParticles, Diorama, WEATHER_LOOK } from './hd2dMap';
import { addMesh, hash2d } from './hd2dUtils';

/** Ink-and-watercolour battle map: one blended ground picture plus upright painted props. */

type Prop =
  | 'pine1'
  | 'pine2'
  | 'maple'
  | 'crag'
  | 'farmhouse'
  | 'tent'
  | 'gatehouse'
  | 'reeds'
  | 'wall'
  | 'snowpine'
  | 'flame'
  | SceneryArt;
type Ground = 'grass' | 'road' | 'rock' | 'paving' | 'water' | 'ice';

const GROUND_ID: Record<Ground, number> = {
  grass: 0,
  road: 1,
  rock: 2,
  paving: 3,
  water: 4,
  ice: 5,
};

const PAPER = '#cfc6a4';
const MAX_PX = 128; // desired ground pixels per tile (capped dynamically to fit WebGL MAX_TEXTURE_SIZE)
const MASK = 32; // mask samples per tile
const MARGIN_X = 6; // tiles painted beyond the map before it fades into paper
const MARGIN_Y = 3;
const TEXTURE_TILES: Record<Ground, number> = { grass: 5, road: 3, rock: 4, paving: 3, water: 5, ice: 5 };
const EXPOSURE_FIX = 0.82; // cancels the renderer's exposure boost, which would bleach the paint

/** Mood light per weather, since the paint itself is unlit. */
const TINT: Record<WeatherType, string> = {
  clear: '#ffffff',
  wind: '#fff2e6',
  cloudy: '#dbe4f0',
  rain: '#b9c6d8',
  snow: '#eef3fb',
};

/** Width / height of each prop picture. */
const ASPECT: Record<Prop, number> = {
  pine1: 512 / 472,
  pine2: 375 / 512,
  maple: 494 / 512,
  crag: 512 / 466,
  farmhouse: 512 / 336,
  tent: 512 / 406,
  gatehouse: 512 / 392,
  reeds: 505 / 512,
  wall: 512 / 373,
  flame: 343 / 512,
  banners: 485 / 512,
  campfire: 512 / 481,
  cart: 413 / 512,
  logs: 512 / 446,
  palisade: 512 / 448,
  stockade: 512 / 439,
  watchtower: 267 / 512,
  boat: 512 / 229,
  granary: 422 / 512,
  lantern: 173 / 512,
  manorgate: 512 / 394,
  platform: 512 / 435,
  poplar: 269 / 512,
  spikes: 512 / 279,
  stall: 512 / 459,
  tavern: 512 / 428,
  fireboat: 512 / 266,
  shipcastle: 494 / 512,
  warship: 512 / 187,
  gangplank: 1.5,
  snowpine: 512 / 464,
  starbanner: 202 / 512,
  yurt: 512 / 487,
  altar: 1,
  icecracks: 1.5,
  icehole: 1.5,
  roadblock: 512 / 446,
  belltower: 512 / 493,
  pit: 512 / 335,
  temple: 512 / 387,
  cannon: 512 / 323,
  marsh: 512 / 379,
  watergate: 512 / 474,
  willow: 512 / 508,
  whitehouse: 512 / 318,
  bellnet: 512 / 387,
  memorial: 382 / 512,
  sluice: 435 / 512,
  haystack: 502 / 512,
  commandflag: 183 / 512,
  stonegate: 512 / 399,
  throne: 512 / 453,
  palacegate: 512 / 503,
  palacehall: 512 / 288,
  bolttower: 329 / 512,
  mudflat: 1,
  blaze: 343 / 512,
};

const GROUND_OF: Record<TerrainType, Ground> = {
  plain: 'grass',
  forest: 'grass',
  road: 'road',
  village: 'road',
  fort: 'road',
  bridge: 'water', // the river runs on underneath
  plaza: 'paving',
  castle: 'rock',
  wall: 'paving',
  barrier: 'grass',
  mountain: 'rock',
  water: 'water',
  ice: 'ice',
  mist: 'grass',
  mud: 'grass',
  cliff: 'rock',
  deck: 'water', // the ship's picture is laid on top
};

function loadImage(name: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.src = `./assets/map/${name}.webp`;
  return img.decode().then(() => img);
}

function smoothTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function propTexture(name: Prop, onReady?: () => void): THREE.CanvasTexture {
  const key = `painted_${name}`;
  return cachedTexture(key, () => {
    const gen = getTextureGeneration();
    const [canvas, ctx] = makeCanvas(512, Math.round(512 / ASPECT[name]));
    const tex = smoothTexture(canvas);
    const file =
      name === 'gangplank' ? 'planks' : name === 'roadblock' ? 'logs' : name === 'blaze' ? 'flame' : name;
    loadImage(file)
      .then((img) => {
        if (getTextureGeneration() !== gen || canvas.width === 0) return;
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        tex.needsUpdate = true;
        onReady?.();
      })
      .catch(() => {
        if (getTextureGeneration() === gen) evictTexture(key);
      });
    return tex;
  });
}

const smoothstep = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function valueNoise(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const u = smoothstep(0, 1, x - xi);
  const v = smoothstep(0, 1, y - yi);
  const top = hash2d(xi, yi) * (1 - u) + hash2d(xi + 1, yi) * u;
  const bottom = hash2d(xi, yi + 1) * (1 - u) + hash2d(xi + 1, yi + 1) * u;
  return top * (1 - v) + bottom * v;
}

/** Brush-like wobble, about -0.5..0.5. */
const wobble = (x: number, y: number) =>
  valueNoise(x * 1.7 + 40, y * 1.7 + 40) * 0.5 +
  valueNoise(x * 4.3 + 90, y * 4.3 + 90) * 0.3 +
  valueNoise(x * 11 + 170, y * 11 + 170) * 0.2 -
  0.5;

type Field = (x: number, y: number, idx: number) => number;

/**
 * Helpers that turn the tile grid into soft-edged masks.
 * Precomputes the ground-type grid and wobble field once so 13+ passes do not redo ~12M noise calls.
 */
function mapFields(grid: TerrainType[][]) {
  const mapH = grid.length;
  const mapW = grid[0].length;
  const tilesW = mapW + MARGIN_X * 2;
  const tilesH = mapH + MARGIN_Y * 2;
  const maskW = tilesW * MASK;
  const maskH = tilesH * MASK;

  const tileAt = (x: number, y: number) =>
    grid[Math.min(mapH - 1, Math.max(0, y))][Math.min(mapW - 1, Math.max(0, x))];

  // Precompute ground kind for every map cell once (and track which kinds actually exist)
  const groundGrid = new Uint8Array(mapW * mapH);
  const presentGrounds = new Set<Ground>();
  for (let y = 0; y < mapH; y++) {
    for (let x = 0; x < mapW; x++) {
      const t = grid[y][x];
      let g: Ground;
      if (t === 'barrier' && (tileAt(x - 1, y) === 'deck' || tileAt(x + 1, y) === 'deck')) {
        g = 'water';
      } else if (
        t === 'barrier' &&
        GROUND_OF[tileAt(x - 1, y)] === 'road' &&
        GROUND_OF[tileAt(x + 1, y)] === 'road'
      ) {
        g = 'road';
      } else if (
        (t === 'fort' || t === 'castle' || t === 'barrier') &&
        (tileAt(x - 1, y) === 'plaza' ||
          tileAt(x - 1, y) === 'wall' ||
          tileAt(x + 1, y) === 'plaza' ||
          tileAt(x + 1, y) === 'wall' ||
          tileAt(x, y - 1) === 'plaza' ||
          tileAt(x, y - 1) === 'wall' ||
          tileAt(x, y + 1) === 'plaza' ||
          tileAt(x, y + 1) === 'wall')
      ) {
        g = 'paving';
      } else {
        g = GROUND_OF[t];
      }
      groundGrid[y * mapW + x] = GROUND_ID[g];
      presentGrounds.add(g);
    }
  }

  // Precompute wobble once for all mask pixels
  const wobbleBuf = new Float32Array(maskW * maskH);
  for (let j = 0, p = 0; j < maskH; j++) {
    const y = (j + 0.5) / MASK - MARGIN_Y - 0.5;
    for (let i = 0; i < maskW; i++, p++) {
      const x = (i + 0.5) / MASK - MARGIN_X - 0.5;
      wobbleBuf[p] = wobble(x, y);
    }
  }

  // Reuse a single staging stencil canvas + ImageData across mask calls
  const [stencilCanvas, stencilCtx] = makeCanvas(maskW, maskH);
  const stencilData = stencilCtx.createImageData(maskW, maskH);

  const mask = (alpha: Field, reuse = true) => {
    const [c, ctx] = reuse ? [stencilCanvas, stencilCtx] : makeCanvas(maskW, maskH);
    const data = reuse ? stencilData : ctx.createImageData(maskW, maskH);
    const pixels = data.data;
    for (let j = 0, p = 0, k = 3; j < maskH; j++) {
      const y = (j + 0.5) / MASK - MARGIN_Y - 0.5;
      for (let i = 0; i < maskW; i++, p++, k += 4) {
        pixels[k] = 255 * alpha((i + 0.5) / MASK - MARGIN_X - 0.5, y, p);
      }
    }
    ctx.putImageData(data, 0, 0);
    return c;
  };

  // Precomputed boolean match grid -> fast O(1) bilinear lookup per sample
  const coverageFromBool = (flags: Uint8Array): Field => {
    const at = (x: number, y: number) => {
      const cx = x < 0 ? 0 : x >= mapW ? mapW - 1 : x;
      const cy = y < 0 ? 0 : y >= mapH ? mapH - 1 : y;
      return flags[cy * mapW + cx];
    };
    return (x, y) => {
      const xi = Math.floor(x);
      const yi = Math.floor(y);
      const u = x - xi;
      const v = y - yi;
      return (
        (at(xi, yi) * (1 - u) + at(xi + 1, yi) * u) * (1 - v) +
        (at(xi, yi + 1) * (1 - u) + at(xi + 1, yi + 1) * u) * v
      );
    };
  };

  const coverage = (match: (x: number, y: number) => boolean): Field => {
    const flags = new Uint8Array(mapW * mapH);
    for (let y = 0; y < mapH; y++) {
      for (let x = 0; x < mapW; x++) {
        flags[y * mapW + x] = match(x, y) ? 1 : 0;
      }
    }
    return coverageFromBool(flags);
  };

  const ground = (kind: Ground): Field => {
    const id = GROUND_ID[kind];
    const flags = new Uint8Array(mapW * mapH);
    for (let i = 0; i < groundGrid.length; i++) {
      flags[i] = groundGrid[i] === id ? 1 : 0;
    }
    return coverageFromBool(flags);
  };

  const edge = (cover: Field, level: number, soft: number): Field => (x, y, idx) =>
    smoothstep(level - soft, level + soft, cover(x, y, idx) + wobbleBuf[idx] * 0.42);

  /** How far the painting has dissolved into bare paper beyond the map. */
  const paper: Field = (x, y, idx) => {
    const outside = Math.max(-0.5 - x, x - mapW + 0.5, -0.5 - y, y - mapH + 0.5);
    return outside <= 0 ? 0 : 0.3 + 0.7 * smoothstep(0, 1.5, outside + wobbleBuf[idx] * 0.9);
  };

  const disposeStencil = () => {
    stencilCanvas.width = 0;
    stencilCanvas.height = 0;
  };

  return {
    mapW,
    mapH,
    tilesW,
    tilesH,
    tileAt,
    wobbleBuf,
    presentGrounds,
    mask,
    coverage,
    edge,
    paper,
    ground,
    disposeStencil,
  };
}

/** Share of the wall picture's width between the centres of its outer battlements. */
const WALL_CUT = 0.59;
/** Six of the palisade picture's eight logs. */
const PALISADE_CUT = 0.75;

/** Pictures lying flat, and those of them that only appear once their tile is opened. */
const LAID_HIDDEN = new Set<string>(['gangplank', 'icehole', 'mudflat']);
const LAID = new Set<string>(['warship', 'icecracks', ...LAID_HIDDEN]);

/** Standing height of the scenery objects, in tiles. */
const SCENERY_HEIGHT: Record<SceneryArt, number> = {
  stockade: 1.9,
  palisade: 1,
  watchtower: 2.3,
  cart: 1.15,
  banners: 1.6,
  campfire: 1.05,
  logs: 1.25,
  platform: 1.35,
  stall: 1.35,
  tavern: 2.1,
  boat: 1.1,
  lantern: 1.6,
  manorgate: 1.8,
  spikes: 0.75,
  poplar: 1.9,
  granary: 1.5,
  marsh: 1.15,
  watergate: 1.9,
  cannon: 1.05,
  temple: 2.3,
  belltower: 1.9,
  pit: 0.72,
  warship: 3.7,
  shipcastle: 2.3,
  fireboat: 0.95,
  gangplank: 0.86,
  yurt: 1.7,
  starbanner: 2,
  altar: 1.35,
  icecracks: 2,
  icehole: 2,
  roadblock: 1.3,
  willow: 1.75,
  whitehouse: 1.15,
  bellnet: 1.15,
  memorial: 1.6,
  sluice: 1.6,
  haystack: 1.05,
  commandflag: 2.7,
  stonegate: 1.15,
  throne: 1.9,
  palacegate: 1.5,
  palacehall: 3.2,
  bolttower: 2.4,
  mudflat: 1.5,
  blaze: 1.15,
};

/** Bridges run east-west; this is half their depth in tiles. */
const BRIDGE_HALF = 0.42;

function groundTexture(
  grid: TerrainType[][],
  snow: boolean,
  blobs: Array<[number, number, number]>,
  maxTexSize: number,
  onReady?: () => void,
): THREE.CanvasTexture {
  const key = `painted_ground_${snow}_${grid.join('|')}`;
  return cachedTexture(key, () => {
    const gen = getTextureGeneration();
    const mapH = grid.length;
    const mapW = grid[0].length;
    const tilesW = mapW + MARGIN_X * 2;
    const tilesH = mapH + MARGIN_Y * 2;
    // Cap pixel density so texture dimensions stay <= min(4096, GPU MAX_TEXTURE_SIZE)
    const cap = Math.min(4096, Math.max(1024, maxTexSize));
    const px = Math.min(MAX_PX, Math.max(48, Math.floor(cap / Math.max(tilesW, tilesH))));

    const [canvas, ctx] = makeCanvas(tilesW * px, tilesH * px);
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const tex = smoothTexture(canvas);

    Promise.all(['grass', 'road', 'rock', 'paving', 'water', 'planks'].map(loadImage))
      .then(([grass, road, rock, paving, water, planks]) => {
        if (getTextureGeneration() !== gen || canvas.width === 0) return;

        const { tileAt, wobbleBuf, presentGrounds, mask, coverage, edge, paper, ground, disposeStencil } =
          mapFields(grid);
        const [layer, lx] = makeCanvas(canvas.width, canvas.height);
        ctx.imageSmoothingEnabled = lx.imageSmoothingEnabled = true;

        const tiled = (img: HTMLImageElement, tiles: number) => {
          const pattern = ctx.createPattern(img, 'repeat')!;
          pattern.setTransform(new DOMMatrix().scale((tiles * px) / img.width));
          return pattern;
        };
        const paint = (fill: HTMLImageElement | string, stencil: HTMLCanvasElement, tiles = 1) => {
          lx.globalCompositeOperation = 'copy';
          lx.drawImage(stencil, 0, 0, layer.width, layer.height);
          lx.globalCompositeOperation = 'source-in';
          lx.fillStyle = typeof fill === 'string' ? fill : tiled(fill, tiles);
          lx.fillRect(0, 0, layer.width, layer.height);
          ctx.drawImage(layer, 0, 0);
        };

        // Full base grass layer (no mask pass needed)
        ctx.fillStyle = tiled(grass, TEXTURE_TILES.grass);
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        if (snow) paint('#edf2f9', mask((_x, _y, idx) => 0.86 + wobbleBuf[idx] * 0.4));

        if (grid.some((row) => row.includes('forest'))) {
          paint(
            snow ? 'rgba(84, 106, 134, 0.4)' : 'rgba(38, 58, 34, 0.42)',
            mask(edge(coverage((x, y) => tileAt(x, y) === 'forest'), 0.45, 0.3)),
          );
        }

        for (const [kind, img, rim] of [
          ['rock', rock, 'rgba(58, 52, 36, 0.5)'],
          ['paving', paving, 'rgba(58, 52, 36, 0.5)'],
          ['road', road, 'rgba(96, 74, 40, 0.5)'],
          ['water', water, 'rgba(70, 62, 40, 0.75)'],
          ['ice', water, 'rgba(250, 252, 255, 0.95)'],
        ] as const) {
          if (!presentGrounds.has(kind)) continue;
          const cover = ground(kind);
          paint(rim, mask(edge(cover, 0.42, 0.12))); // darker wash bleeding out from under the edge
          const innerStencil = mask(edge(cover, 0.5, 0.05));
          paint(img, innerStencil, TEXTURE_TILES[kind]);
          if (kind === 'ice') paint('rgba(212, 230, 243, 0.62)', innerStencil);
        }

        if (snow) {
          // Drifts lie over roads and rocks, but not on the river
          const river = coverage((x, y) => {
            const t = tileAt(x, y);
            return t === 'water' || t === 'ice';
          });
          paint(
            '#f2f6fb',
            mask(
              (x, y, idx) =>
                smoothstep(-0.05, 0.3, wobble(x * 1.3, y * 1.3)) *
                0.6 *
                (1 - smoothstep(0, 0.4, river(x, y, idx))),
            ),
          );
        }

        // Bridges: planks with a shadow on the water and a beam along each side
        const beamTop = Math.max(4, Math.round((9 * px) / MAX_PX));
        const beamBot = Math.max(5, Math.round((11 * px) / MAX_PX));
        for (let y = 0; y < mapH; y++) {
          for (let x = 0; x < mapW; x++) {
            if (tileAt(x, y) !== 'bridge') continue;
            const x0 = x - 0.5 - (tileAt(x - 1, y) === 'bridge' ? 0 : 0.2);
            const x1 = x + 0.5 + (tileAt(x + 1, y) === 'bridge' ? 0 : 0.2);
            const left = (x0 + MARGIN_X + 0.5) * px;
            const width = (x1 - x0) * px;
            const top = (y - BRIDGE_HALF + MARGIN_Y + 0.5) * px;
            const depth = BRIDGE_HALF * 2 * px;
            ctx.fillStyle = tiled(planks, 1.5);
            ctx.fillRect(left, top, width, depth);
            ctx.fillStyle = '#4a3520';
            ctx.fillRect(left, top, width, beamTop);
            ctx.fillRect(left, top + depth - beamBot, width, beamBot);
            ctx.fillStyle = 'rgba(214, 180, 128, 0.55)';
            ctx.fillRect(left, top + 1, width, 2);
            ctx.fillRect(left, top + depth - beamBot + 1, width, 2);
          }
        }

        // Contact shadows under the props
        for (const [x, y, r] of blobs) {
          const cx = (x + MARGIN_X + 0.5) * px;
          const cy = (y + MARGIN_Y + 0.5) * px;
          ctx.save();
          ctx.translate(cx, cy);
          ctx.scale(1, 0.45);
          const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r * px);
          g.addColorStop(0, 'rgba(24, 26, 18, 0.55)');
          g.addColorStop(1, 'rgba(24, 26, 18, 0)');
          ctx.fillStyle = g;
          ctx.fillRect(-r * px, -r * px, r * px * 2, r * px * 2);
          ctx.restore();
        }

        // Faint tile lines, so distances can still be counted
        ctx.strokeStyle = 'rgba(48, 40, 24, 0.16)';
        ctx.lineWidth = Math.max(1, (2 * px) / MAX_PX);
        ctx.beginPath();
        for (let x = 0; x <= mapW; x++) {
          ctx.moveTo((x + MARGIN_X) * px, MARGIN_Y * px);
          ctx.lineTo((x + MARGIN_X) * px, (mapH + MARGIN_Y) * px);
        }
        for (let y = 0; y <= mapH; y++) {
          ctx.moveTo(MARGIN_X * px, (y + MARGIN_Y) * px);
          ctx.lineTo((mapW + MARGIN_X) * px, (y + MARGIN_Y) * px);
        }
        ctx.stroke();

        paint(PAPER, mask(paper));
        layer.width = 0;
        layer.height = 0;
        disposeStencil();
        tex.needsUpdate = true;
        onReady?.();
      })
      .catch(() => {
        if (getTextureGeneration() === gen) evictTexture(key);
      });
    return tex;
  });
}

/** Living water: the painted stream bed shimmers while its white ripple lines drift downstream. */
function waterSurface(grid: TerrainType[][], tint: THREE.Color, onReady?: () => void): THREE.ShaderMaterial {
  const waterKey = 'painted_water';
  const picture = cachedTexture(waterKey, () => {
    const gen = getTextureGeneration();
    const [canvas, ctx] = makeCanvas(1024, 1024);
    const tex = smoothTexture(canvas);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    loadImage('water')
      .then((img) => {
        if (getTextureGeneration() !== gen || canvas.width === 0) return;
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        tex.needsUpdate = true;
        onReady?.();
      })
      .catch(() => {
        if (getTextureGeneration() === gen) evictTexture(waterKey);
      });
    return tex;
  });
  const shape = cachedTexture(`painted_water_mask_${grid.join('|')}`, () => {
    const { mask, edge, ground, paper, tileAt, disposeStencil } = mapFields(grid);
    const river = edge(ground('water'), 0.5, 0.05);
    const c = mask((x, y, idx) => {
      const row = Math.round(y);
      const reach = [x, x - 0.2, x + 0.2].some((at) => tileAt(Math.round(at), row) === 'bridge');
      return reach && Math.abs(y - row) < BRIDGE_HALF ? 0 : river(x, y, idx) * (1 - paper(x, y, idx));
    }, false);
    disposeStencil();
    return smoothTexture(c);
  });
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uPicture: { value: picture },
      uShape: { value: shape },
      uTint: { value: tint },
      uTiles: { value: TEXTURE_TILES.water },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec2 vTile;
      void main() {
        vUv = uv;
        vTile = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uTiles;
      uniform sampler2D uPicture;
      uniform sampler2D uShape;
      uniform vec3 uTint;
      varying vec2 vUv;
      varying vec2 vTile;
      void main() {
        vec2 bend = vec2(sin(vTile.y * 5.0 - uTime * 1.6), cos(vTile.x * 4.0 + uTime * 1.1)) * 0.022;
        vec3 bed = texture2D(uPicture, (vTile + bend) / uTiles).rgb;
        vec3 drift = texture2D(uPicture, (vTile * vec2(1.0, 0.8) + bend * 2.0 + vec2(0.6, -uTime * 0.28)) / uTiles).rgb;
        float ripple = smoothstep(0.5, 0.85, min(drift.g, drift.b));
        gl_FragColor = vec4((bed + ripple * 0.32) * uTint, texture2D(uShape, vUv).a);
      }
    `,
  });
}

const mistTexture = () =>
  cachedTexture('painted_mist', () => {
    const [canvas, ctx] = makeCanvas(128, 128);
    const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
    g.addColorStop(0, 'rgba(34, 26, 52, 0.75)');
    g.addColorStop(0.55, 'rgba(44, 36, 64, 0.45)');
    g.addColorStop(1, 'rgba(50, 42, 70, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    return smoothTexture(canvas);
  });

export function buildPaintedDiorama(
  scene: THREE.Scene,
  mapGroup: THREE.Group,
  atmosGroup: THREE.Group,
  grid: TerrainType[][],
  weather: WeatherType,
  scenery: StageConfig['scenery'] = [],
  maxTexSize = 4096,
  onAssetReady?: () => void,
): Diorama {
  const mapH = grid.length;
  const mapW = grid[0].length;
  addLighting(scene, WEATHER_LOOK[weather], mapW, mapH);
  const tint = new THREE.Color(TINT[weather]).multiplyScalar(EXPOSURE_FIX);
  scene.background = new THREE.Color(PAPER).multiply(tint);
  propTexture('flame', onAssetReady); // preload so first fire effect doesn't flash blank

  const treeMats: Diorama['treeMats'] = new Map();
  const fadeableMats: THREE.Material[] = [];
  const addOccluder = (key: string, mat: THREE.Material) => {
    const arr = treeMats.get(key);
    if (arr) arr.push(mat);
    else treeMats.set(key, [mat]);
  };
  const spikes = new Map<string, THREE.Material[]>();
  const addSpikeMat = (key: string, mat: THREE.Material) => {
    const arr = spikes.get(key);
    if (arr) arr.push(mat);
    else spikes.set(key, [mat]);
  };
  const blobs: Array<[number, number, number]> = [];
  // Shared unit plane scaled per standing prop to avoid allocating dozens of identical PlaneGeometries
  const unitPlane = new THREE.PlaneGeometry(1, 1);
  // Shared materials for static non-fading props (e.g., distant mountains/cliffs with no standable tiles behind them)
  const staticPropMats = new Map<Prop, THREE.MeshBasicMaterial>();
  const getStaticPropMat = (name: Prop) => {
    let mat = staticPropMats.get(name);
    if (!mat) {
      mat = new THREE.MeshBasicMaterial({
        map: propTexture(name, onAssetReady),
        alphaTest: 0.1,
        transparent: true,
        side: THREE.DoubleSide,
        fog: false,
      });
      mat.color.copy(tint);
      mat.userData.softEdges = true;
      staticPropMats.set(name, mat);
    }
    return mat;
  };

  /** Stands a picture of the given height on tile position (x, y) and registers tiles it occludes. */
  const stand = (name: Prop, x: number, y: number, height: number, mirrored = false, forceUnique = false) => {
    const width = height * ASPECT[name];
    const minUy = Math.max(0, Math.ceil(y - height + 0.12));
    const maxUy = Math.min(mapH - 1, Math.floor(y - 0.01));
    const halfW = width * 0.5 + 0.38;
    const minUx = Math.max(0, Math.ceil(x - halfW));
    const maxUx = Math.min(mapW - 1, Math.floor(x + halfW));

    const occludedKeys: string[] = [];
    for (let uy = minUy; uy <= maxUy; uy++) {
      const row = grid[uy];
      for (let ux = minUx; ux <= maxUx; ux++) {
        const t = row[ux];
        if (t !== 'wall' && t !== 'cliff' && t !== 'mountain') {
          occludedKeys.push(`${ux},${uy}`);
        }
      }
    }

    let mat: THREE.MeshBasicMaterial;
    if (occludedKeys.length === 0 && !forceUnique) {
      mat = getStaticPropMat(name);
    } else {
      mat = new THREE.MeshBasicMaterial({
        map: propTexture(name, onAssetReady),
        alphaTest: 0.1,
        transparent: true,
        side: THREE.DoubleSide,
        fog: false,
      });
      mat.color.copy(tint);
      mat.userData.softEdges = true;
      if (occludedKeys.length > 0) {
        fadeableMats.push(mat);
        for (let i = 0; i < occludedKeys.length; i++) {
          addOccluder(occludedKeys[i], mat);
        }
      }
    }

    const mesh = addMesh(
      mapGroup,
      unitPlane,
      mat,
      [x - (mapW - 1) / 2, height / 2, y - (mapH - 1) / 2],
      'c',
    );
    mesh.scale.set(mirrored ? -width : width, height, 1);
    blobs.push([x, y, width * 0.42]);
    return mat;
  };

  /** Lays a picture seen from above flat on the water. */
  const lay = (name: Prop, x: number, y: number, depth: number) => {
    const mat = new THREE.MeshBasicMaterial({
      map: propTexture(name, onAssetReady),
      transparent: true,
      depthWrite: false,
      fog: false,
    });
    mat.color.copy(tint);
    const geo = new THREE.PlaneGeometry(depth * ASPECT[name], depth).rotateX(-Math.PI / 2);
    addMesh(mapGroup, geo, mat, [
      x - (mapW - 1) / 2,
      LAID_HIDDEN.has(name) ? 0.013 : 0.008,
      y - (mapH - 1) / 2,
    ]).renderOrder = LAID_HIDDEN.has(name) ? -0.5 : -1;
    return mat;
  };

  // Lazily initialized wall/palisade builders so unused textures & geometries are never allocated
  const lazyWallBuilder = (name: Prop, cut: number) => {
    let built: ((x: number, y: number) => THREE.Mesh) | null = null;
    return (x: number, y: number) => {
      if (!built) {
        const height = 1 / (cut * ASPECT[name]);
        const geo = new THREE.PlaneGeometry(1, height);
        const uv = geo.attributes.uv;
        for (let i = 0; i < uv.count; i++) uv.setX(i, 0.5 + (uv.getX(i) - 0.5) * cut);
        const mat = new THREE.MeshBasicMaterial({
          map: propTexture(name, onAssetReady),
          alphaTest: 0.1,
          transparent: true,
          fog: false,
        });
        mat.color.copy(tint);
        built = (tx: number, ty: number) =>
          addMesh(mapGroup, geo, mat, [tx - (mapW - 1) / 2, height / 2 - 1, ty - (mapH - 1) / 2 + 0.48 - 1]);
      }
      return built(x, y);
    };
  };
  const buildWall = lazyWallBuilder('wall', WALL_CUT);
  const buildPalisade = lazyWallBuilder('palisade', PALISADE_CUT);
  const isWater = (x: number, y: number) => grid[y]?.[x] === 'water';

  // Index scenery by cell so the tile loop is O(1) instead of scanning `scenery` per tile
  const sceneryByCell = new Map<string, SceneryArt[]>();
  for (const s of scenery) {
    const k = `${s.x},${s.y}`;
    const list = sceneryByCell.get(k);
    if (list) list.push(s.art);
    else sceneryByCell.set(k, [s.art]);
  }

  for (let y = 0; y < mapH; y++) {
    for (let x = 0; x < mapW; x++) {
      const key = `${x},${y}`;
      const r = hash2d(x * 3 + 1, y * 5 + 2);
      const r2 = hash2d(x * 7 + 3, y * 11 + 5);
      const cellArt = sceneryByCell.get(key) ?? [];

      for (const art of cellArt) {
        if (!LAID.has(art)) continue;
        // The ice pictures cover two rows, this one and the next
        const mat = lay(art, x, art.startsWith('ice') ? y + 0.5 : y, SCENERY_HEIGHT[art]);
        if (LAID_HIDDEN.has(art)) addSpikeMat(key, mat);
      }

      const placed = cellArt.filter((art) => !LAID.has(art));
      if (grid[y][x] === 'mist') {
        // One puff on the ground and one in front of whoever stands there; both vanish with the mist
        const mat = new THREE.MeshBasicMaterial({
          map: mistTexture(),
          transparent: true,
          opacity: 0.62,
          depthWrite: false,
          fog: false,
        });
        mat.userData.mist = true;
        const [wx, wz] = [x - (mapW - 1) / 2, y - (mapH - 1) / 2];
        addMesh(mapGroup, new THREE.PlaneGeometry(2.3, 2.1).rotateX(-Math.PI / 2), mat, [wx, 0.02, wz]);
        addMesh(mapGroup, new THREE.PlaneGeometry(2.2, 1), mat, [wx + (r - 0.5) * 0.6, 0.35, wz + 0.42]);
        addSpikeMat(key, mat);
      }

      if (placed.length > 0) {
        for (const art of placed) {
          if (art === 'marsh') {
            stand(
              art,
              x + (r - 0.5) * 0.4,
              y + 0.1 + (r2 - 0.5) * 0.45,
              SCENERY_HEIGHT.marsh * (0.8 + r * 0.45),
              r2 > 0.5,
            );
            continue;
          }
          const isInteractive =
            art === 'spikes' ||
            art === 'lantern' ||
            art === 'pit' ||
            art === 'fireboat' ||
            art === 'starbanner' ||
            art === 'roadblock' ||
            art === 'bellnet' ||
            art === 'commandflag' ||
            art === 'blaze' ||
            art === 'stonegate' ||
            art === 'palacegate';
          const mat = stand(
            art,
            art === 'fireboat' ? x + 1.1 : art === 'bellnet' ? x - 0.55 : x,
            y +
              (art === 'spikes' || art === 'pit'
                ? 0.3
                : art === 'temple' || art === 'belltower' || art === 'shipcastle'
                  ? -0.3
                  : art === 'manorgate' || art === 'watergate'
                    ? -0.1
                    : 0.1),
            SCENERY_HEIGHT[art],
            false,
            isInteractive,
          );
          if (art === 'pit' || art === 'roadblock' || art === 'blaze') blobs.pop();
          if (art === 'stonegate' || art === 'palacegate') mat.userData.gate = true;
          if (isInteractive) {
            addSpikeMat(key, mat);
          }
        }
        continue;
      }

      switch (grid[y][x]) {
        case 'forest': {
          if (weather === 'snow') {
            stand('snowpine', x + (r > 0.5 ? 0.22 : -0.22), y - 0.22, 1.5 + r2 * 0.3, r2 > 0.5);
            stand('snowpine', x + (r > 0.5 ? -0.2 : 0.2), y + 0.18, 1.15 + r * 0.25, r2 < 0.4);
            break;
          }
          const front: Prop = weather === 'wind' || r > 0.88 ? 'maple' : 'pine1';
          stand('pine2', x + (r > 0.5 ? 0.24 : -0.24), y - 0.22, 1.55 + r2 * 0.25, r2 > 0.5);
          stand(front, x + (r > 0.5 ? -0.16 : 0.16) + (r2 - 0.5) * 0.12, y + 0.18, 1.2 + r * 0.25, r2 < 0.4);
          break;
        }
        case 'mountain':
          stand('crag', x + (r - 0.5) * 0.16, y + 0.22, 1.0 + r2 * 0.4, r > 0.5);
          break;
        case 'cliff': {
          const deep = [1, 2].every((d) => (grid[y - d]?.[x] ?? 'cliff') === 'cliff');
          if (deep && (x + y) % 2) break;
          stand('crag', x + (r - 0.5) * 0.4, y + 0.4, deep ? 2 + r2 * 0.9 : 1.15 + r2 * 0.3, r > 0.5);
          break;
        }
        case 'village':
          stand('farmhouse', x, y - 0.1, 1.2);
          break;
        case 'fort':
          stand('tent', x, y - 0.1, 1.3);
          break;
        case 'castle':
          stand('gatehouse', x, y - 0.1, 1.5);
          break;
        case 'wall':
          buildWall(x, y);
          break;
        case 'barrier':
          buildPalisade(x, y);
          break;
        case 'plain':
          if (weather === 'snow' && r2 < 0.55) break;
          if (isWater(x, y + 1) || isWater(x, y - 1) || isWater(x - 1, y) || isWater(x + 1, y)) {
            stand('reeds', x + (r - 0.5) * 0.4, y + 0.3, 0.55 + r2 * 0.2, r > 0.5);
          }
          break;
      }
    }
  }

  const groundGeo = new THREE.PlaneGeometry(mapW + MARGIN_X * 2, mapH + MARGIN_Y * 2).rotateX(-Math.PI / 2);
  const groundMat = new THREE.MeshBasicMaterial({
    map: groundTexture(grid, weather === 'snow', blobs, maxTexSize, onAssetReady),
    fog: false,
    depthWrite: false,
  });
  groundMat.color.copy(tint);
  addMesh(mapGroup, groundGeo, groundMat, [0, 0, 0]).renderOrder = -3;
  addMesh(mapGroup, groundGeo, new THREE.ShadowMaterial({ opacity: 0.26, fog: false, depthWrite: false }), [0, 0.01, 0], 'r').renderOrder = -1;

  let water: THREE.ShaderMaterial | null = null;
  if (grid.some((row) => row.includes('water'))) {
    water = waterSurface(grid, tint, onAssetReady);
    addMesh(mapGroup, groundGeo, water, [0, 0.005, 0]).renderOrder = -2;
  }

  const emberSources = scenery
    .filter((s) => s.art === 'campfire')
    .map((s) => ({ x: s.x - (mapW - 1) / 2, y: s.y - (mapH - 1) / 2 + 0.1 }));

  return {
    tileHeights: grid.map((row) => row.map(() => 0)),
    treeMats,
    fadeableMats,
    spikes,
    particles: buildParticles(atmosGroup, weather, mapW, mapH, emberSources),
    water,
  };
}
