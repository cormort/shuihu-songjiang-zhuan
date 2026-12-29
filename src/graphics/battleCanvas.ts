import { BattleUnit, StageConfig, TerrainType, WeatherType } from '../types/game';
import { GridPoint } from '../engine/pathfinding';
import { drawBattleUnitSprite, drawUnitOverlay, getTerrainTileCanvas } from './pixelArt';

export interface FloatingText {
  id: number;
  x: number; // pixel center x
  y: number; // pixel center y
  text: string;
  color: string;
  bornAt: number;
  duration: number;
  scale?: number;
}

export interface VisualEffect {
  id: number;
  kind: 'slash' | 'arrow' | 'muzzle' | 'shell' | 'fireboat' | 'fire' | 'water' | 'thunder' | 'wind' | 'earth' | 'heal' | 'buff' | 'debuff';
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
  /** Tiles about to be shelled. */
  dangerTiles?: Set<string>;
}

export class BattleCanvasRenderer {
  readonly tileSize = 48;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private rafId = 0;
  private state: BattleRenderState | null = null;
  private floatingTexts: FloatingText[] = [];
  private effects: VisualEffect[] = [];
  private movingAnim: MovingSpriteAnim | null = null;
  private shakeUntil = 0;
  private shakeStrength = 0;
  private nextFxId = 1;
  private onTileClick?: (pt: GridPoint) => void;
  private onTileHover?: (pt: GridPoint | null) => void;
  private onRightClick?: () => void;

  constructor(
    canvas: HTMLCanvasElement,
    handlers: {
      onTileClick: (pt: GridPoint) => void;
      onTileHover: (pt: GridPoint | null) => void;
      onRightClick: () => void;
    },
  ) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.ctx.imageSmoothingEnabled = false;
    this.onTileClick = handlers.onTileClick;
    this.onTileHover = handlers.onTileHover;
    this.onRightClick = handlers.onRightClick;
    this.bindInput();
  }

  private getTileFromMouse(e: MouseEvent): GridPoint | null {
    if (!this.state) return null;
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width / rect.width;
    const scaleY = this.canvas.height / rect.height;
    const px = (e.clientX - rect.left) * scaleX;
    const py = (e.clientY - rect.top) * scaleY;
    const tx = Math.floor(px / this.tileSize);
    const ty = Math.floor(py / this.tileSize);
    if (ty < 0 || ty >= this.state.grid.length || tx < 0 || tx >= this.state.grid[0].length) {
      return null;
    }
    return { x: tx, y: ty };
  }

  private bindInput() {
    this.canvas.addEventListener('mousemove', (e) => {
      const pt = this.getTileFromMouse(e);
      this.onTileHover?.(pt);
    });
    this.canvas.addEventListener('mouseleave', () => {
      this.onTileHover?.(null);
    });
    this.canvas.addEventListener('click', (e) => {
      const pt = this.getTileFromMouse(e);
      if (pt) this.onTileClick?.(pt);
    });
    this.canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      this.onRightClick?.();
    });
  }

  setState(state: BattleRenderState) {
    this.state = state;
    const targetW = state.grid[0].length * this.tileSize;
    const targetH = state.grid.length * this.tileSize;
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
      this.ctx.imageSmoothingEnabled = false;
    }
  }

  start() {
    if (this.rafId) return;
    const loop = (now: number) => {
      this.render(now);
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  stop() {
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  spawnFloatingText(tx: number, ty: number, text: string, color = '#fff', scale = 1) {
    this.floatingTexts.push({
      id: this.nextFxId++,
      x: (tx + 0.5) * this.tileSize,
      y: (ty + 0.35) * this.tileSize,
      text,
      color,
      bornAt: performance.now(),
      duration: 1050,
      scale,
    });
  }

  spawnEffect(
    kind: VisualEffect['kind'],
    fromTile: GridPoint,
    toTile: GridPoint,
    duration = 460,
  ) {
    this.effects.push({
      id: this.nextFxId++,
      kind,
      fromX: (fromTile.x + 0.5) * this.tileSize,
      fromY: (fromTile.y + 0.5) * this.tileSize,
      toX: (toTile.x + 0.5) * this.tileSize,
      toY: (toTile.y + 0.5) * this.tileSize,
      bornAt: performance.now(),
      duration,
    });
  }

  triggerShake(strength = 6, durationMs = 240) {
    this.shakeStrength = strength;
    this.shakeUntil = performance.now() + durationMs;
  }

  animateMove(unitUid: string, path: GridPoint[], msPerTile = 85): Promise<void> {
    if (path.length <= 1) return Promise.resolve();
    return new Promise((resolve) => {
      this.movingAnim = {
        unitUid,
        path,
        startedAt: performance.now(),
        msPerTile,
        resolve,
      };
    });
  }

  private render(now: number) {
    if (!this.state) return;
    const { ctx, tileSize } = this;
    const {
      grid,
      units,
      weather,
      selectedUnitUid,
      hoverTile,
      moveTiles,
      attackTiles,
      strategyTiles,
      aoePreviewTiles,
      previewPath,
      escapeTile,
    } = this.state;

    const h = grid.length;
    const w = grid[0].length;

    ctx.save();
    // Screen shake on crits / explosions
    if (now < this.shakeUntil) {
      const dx = (Math.random() - 0.5) * this.shakeStrength * 2;
      const dy = (Math.random() - 0.5) * this.shakeStrength * 2;
      ctx.translate(dx, dy);
    }

    const waterFrame = Math.floor(now / 420) % 4;

    // 1. Draw Terrain Tiles
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const terrain = grid[y][x];
        const variant = (x * 7 + y * 13) % 6;
        const tileCanvas = getTerrainTileCanvas(terrain, variant, waterFrame);
        ctx.drawImage(tileCanvas, x * tileSize, y * tileSize);
      }
    }

    // Subtle tactical grid lines
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.16)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= w; x++) {
      ctx.beginPath();
      ctx.moveTo(x * tileSize + 0.5, 0);
      ctx.lineTo(x * tileSize + 0.5, h * tileSize);
      ctx.stroke();
    }
    for (let y = 0; y <= h; y++) {
      ctx.beginPath();
      ctx.moveTo(0, y * tileSize + 0.5);
      ctx.lineTo(w * tileSize, y * tileSize + 0.5);
      ctx.stroke();
    }

    // Escape Tile Beacon (Stage 2)
    if (escapeTile) {
      const pulse = 0.4 + 0.3 * Math.sin(now / 260);
      ctx.fillStyle = `rgba(255, 212, 59, ${pulse})`;
      ctx.fillRect(escapeTile.x * tileSize + 2, escapeTile.y * tileSize + 2, tileSize - 4, tileSize - 4);
      ctx.strokeStyle = '#fff0a6';
      ctx.lineWidth = 2;
      ctx.strokeRect(escapeTile.x * tileSize + 3, escapeTile.y * tileSize + 3, tileSize - 6, tileSize - 6);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 12px "Noto Serif TC", serif';
      ctx.textAlign = 'center';
      ctx.fillText('撤離', (escapeTile.x + 0.5) * tileSize, (escapeTile.y + 0.58) * tileSize);
    }

    // 2. Range Highlights
    const pulseAlpha = 0.34 + 0.08 * Math.sin(now / 240);
    for (const k of moveTiles) {
      const [tx, ty] = k.split(',').map(Number);
      ctx.fillStyle = `rgba(54, 138, 255, ${pulseAlpha})`;
      ctx.fillRect(tx * tileSize + 1, ty * tileSize + 1, tileSize - 2, tileSize - 2);
      ctx.strokeStyle = 'rgba(140, 200, 255, 0.72)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(tx * tileSize + 2, ty * tileSize + 2, tileSize - 4, tileSize - 4);
    }

    for (const k of attackTiles) {
      const [tx, ty] = k.split(',').map(Number);
      ctx.fillStyle = `rgba(235, 58, 52, ${pulseAlpha + 0.08})`;
      ctx.fillRect(tx * tileSize + 1, ty * tileSize + 1, tileSize - 2, tileSize - 2);
      ctx.strokeStyle = 'rgba(255, 160, 140, 0.85)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(tx * tileSize + 2, ty * tileSize + 2, tileSize - 4, tileSize - 4);
    }

    for (const k of strategyTiles) {
      const [tx, ty] = k.split(',').map(Number);
      ctx.fillStyle = `rgba(148, 82, 235, ${pulseAlpha})`;
      ctx.fillRect(tx * tileSize + 1, ty * tileSize + 1, tileSize - 2, tileSize - 2);
    }

    for (const k of aoePreviewTiles) {
      const [tx, ty] = k.split(',').map(Number);
      ctx.fillStyle = 'rgba(255, 196, 46, 0.45)';
      ctx.fillRect(tx * tileSize + 2, ty * tileSize + 2, tileSize - 4, tileSize - 4);
    }

    // 3. Movement Path Preview
    if (previewPath.length > 1) {
      ctx.strokeStyle = '#ffe066';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      previewPath.forEach((pt, idx) => {
        const px = (pt.x + 0.5) * tileSize;
        const py = (pt.y + 0.5) * tileSize;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    }

    // 4. Units (sorted top-to-bottom for overlap clarity)
    const sortedUnits = [...units].filter((u) => u.alive).sort((a, b) => a.y - b.y);
    for (const unit of sortedUnits) {
      let drawX = unit.x * tileSize;
      let drawY = unit.y * tileSize;

      if (this.movingAnim && this.movingAnim.unitUid === unit.uid) {
        const elapsed = Math.max(0, now - this.movingAnim.startedAt);
        const totalSegs = this.movingAnim.path.length - 1;
        const segFloat = elapsed / this.movingAnim.msPerTile;
        if (segFloat >= totalSegs) {
          const done = this.movingAnim;
          this.movingAnim = null;
          done.resolve();
        } else {
          const idx = Math.max(0, Math.min(totalSegs - 1, Math.floor(segFloat)));
          const t = Math.max(0, Math.min(1, segFloat - idx));
          const a = this.movingAnim.path[idx];
          const b = this.movingAnim.path[idx + 1];
          if (a && b) {
            drawX = (a.x + (b.x - a.x) * t) * tileSize;
            drawY = (a.y + (b.y - a.y) * t) * tileSize;
          }
        }
      }

      if (unit.uid === selectedUnitUid) {
        ctx.strokeStyle = '#ffdf5e';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(drawX + 2, drawY + 2, tileSize - 4, tileSize - 4);
      }

      drawBattleUnitSprite(ctx, unit, drawX, drawY, tileSize, now);
      drawUnitOverlay(ctx, unit, drawX, drawY, tileSize);
    }

    // 5. Hover Cursor (classic golden corner brackets)
    if (hoverTile) {
      const hx = hoverTile.x * tileSize;
      const hy = hoverTile.y * tileSize;
      ctx.strokeStyle = '#fff3b0';
      ctx.lineWidth = 2;
      const len = 11;
      ctx.beginPath();
      // Top-left
      ctx.moveTo(hx + 2, hy + len);
      ctx.lineTo(hx + 2, hy + 2);
      ctx.lineTo(hx + len, hy + 2);
      // Top-right
      ctx.moveTo(hx + tileSize - len, hy + 2);
      ctx.lineTo(hx + tileSize - 2, hy + 2);
      ctx.lineTo(hx + tileSize - 2, hy + len);
      // Bottom-left
      ctx.moveTo(hx + 2, hy + tileSize - len);
      ctx.lineTo(hx + 2, hy + tileSize - 2);
      ctx.lineTo(hx + len, hy + tileSize - 2);
      // Bottom-right
      ctx.moveTo(hx + tileSize - len, hy + tileSize - 2);
      ctx.lineTo(hx + tileSize - 2, hy + tileSize - 2);
      ctx.lineTo(hx + tileSize - 2, hy + tileSize - len);
      ctx.stroke();
    }

    // 6. Weather Atmosphere Overlay
    if (weather === 'wind') {
      ctx.fillStyle = 'rgba(235, 245, 220, 0.35)';
      for (let i = 0; i < 16; i++) {
        const lx = ((now * 0.14 + i * 97) % (w * tileSize + 40)) - 20;
        const ly = (i * 53 + Math.sin(now / 350 + i) * 14) % (h * tileSize);
        ctx.fillRect(lx, ly, 6, 2);
      }
    } else if (weather === 'rain') {
      ctx.strokeStyle = 'rgba(170, 210, 255, 0.38)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 36; i++) {
        const rx = ((i * 73 + now * 0.18) % (w * tileSize));
        const ry = ((i * 41 + now * 0.48) % (h * tileSize));
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 5, ry + 12);
        ctx.stroke();
      }
    } else if (weather === 'cloudy') {
      ctx.fillStyle = 'rgba(20, 28, 45, 0.12)';
      ctx.fillRect(0, 0, w * tileSize, h * tileSize);
    }

    // 7. Combat & Strategy Effects
    this.effects = this.effects.filter((fx) => now - fx.bornAt < fx.duration);
    for (const fx of this.effects) {
      const t = Math.max(0, Math.min(1, (now - fx.bornAt) / fx.duration));
      this.drawEffect(ctx, fx, t);
    }

    // 8. Floating Combat Numbers
    this.floatingTexts = this.floatingTexts.filter((ft) => now - ft.bornAt < ft.duration);
    for (const ft of this.floatingTexts) {
      const t = Math.max(0, Math.min(1, (now - ft.bornAt) / ft.duration));
      const y = ft.y - t * 34;
      const alpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      const fontSize = Math.round(16 * (ft.scale ?? 1));
      ctx.font = `900 ${fontSize}px "Noto Serif TC", sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#120d0a';
      ctx.strokeText(ft.text, ft.x, y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, y);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawEffect(ctx: CanvasRenderingContext2D, fx: VisualEffect, t: number) {
    ctx.save();
    if (fx.kind === 'slash') {
      ctx.strokeStyle = `rgba(255, 245, 200, ${1 - t})`;
      ctx.lineWidth = 5 * (1 - t * 0.5);
      ctx.beginPath();
      ctx.moveTo(fx.toX - 18, fx.toY - 18);
      ctx.lineTo(fx.toX - 18 + 36 * Math.min(1, t * 1.6), fx.toY - 18 + 36 * Math.min(1, t * 1.6));
      ctx.stroke();
    } else if (fx.kind === 'arrow') {
      const cx = fx.fromX + (fx.toX - fx.fromX) * t;
      const cy = fx.fromY + (fx.toY - fx.fromY) * t - Math.sin(t * Math.PI) * 28;
      ctx.strokeStyle = '#ffe599';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - 8, cy);
      ctx.lineTo(cx + 8, cy);
      ctx.stroke();
    } else if (fx.kind === 'fire') {
      const rad = 10 + t * 22;
      ctx.fillStyle = `rgba(255, 90, 20, ${0.85 * (1 - t)})`;
      ctx.beginPath();
      ctx.arc(fx.toX, fx.toY, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(255, 225, 80, ${0.9 * (1 - t)})`;
      ctx.beginPath();
      ctx.arc(fx.toX, fx.toY - 4 * t, rad * 0.55, 0, Math.PI * 2);
      ctx.fill();
    } else if (fx.kind === 'thunder') {
      ctx.strokeStyle = `rgba(220, 240, 255, ${1 - t})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(fx.toX, fx.toY - 90);
      ctx.lineTo(fx.toX - 10, fx.toY - 45);
      ctx.lineTo(fx.toX + 8, fx.toY - 20);
      ctx.lineTo(fx.toX, fx.toY + 4);
      ctx.stroke();
      ctx.fillStyle = `rgba(180, 220, 255, ${0.5 * (1 - t)})`;
      ctx.beginPath();
      ctx.arc(fx.toX, fx.toY, 24 * t, 0, Math.PI * 2);
      ctx.fill();
    } else if (fx.kind === 'water' || fx.kind === 'wind') {
      ctx.strokeStyle = fx.kind === 'water' ? `rgba(72, 180, 255, ${1 - t})` : `rgba(170, 255, 210, ${1 - t})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(fx.toX, fx.toY, 6 + t * 26, 0, Math.PI * 2);
      ctx.stroke();
    } else if (fx.kind === 'earth') {
      ctx.fillStyle = `rgba(140, 105, 70, ${1 - t})`;
      ctx.fillRect(fx.toX - 12, fx.toY - 45 * (1 - t), 24, 18);
    } else if (fx.kind === 'heal' || fx.kind === 'buff') {
      ctx.strokeStyle = fx.kind === 'heal' ? `rgba(92, 235, 130, ${1 - t})` : `rgba(255, 212, 82, ${1 - t})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(fx.toX, fx.toY - t * 14, 14 + t * 10, 0, Math.PI * 2);
      ctx.stroke();
    } else if (fx.kind === 'debuff') {
      ctx.strokeStyle = `rgba(190, 90, 255, ${1 - t})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(fx.toX, fx.toY, 20 * (1 - t * 0.4), 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}
