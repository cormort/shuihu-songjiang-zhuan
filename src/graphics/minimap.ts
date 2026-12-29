import type { BattleUnit } from '../types/game';

const DOT: Record<BattleUnit['faction'], string> = { player: '#4da3ff', ally: '#5be37c', enemy: '#ff4b3e' };

/** Everything in tiles, measured from the map's top left corner. */
interface MinimapView {
  mapW: number;
  mapH: number;
  view: { x: number; y: number; w: number; h: number };
  units: BattleUnit[];
  selectedUid: string | null;
}

/** A small picture of the whole field with everyone on it; press it to look there. */
export class Minimap {
  private ctx: CanvasRenderingContext2D;
  private field = document.createElement('canvas');

  constructor(
    private canvas: HTMLCanvasElement,
    onLook: (x: number, y: number) => void,
  ) {
    this.ctx = canvas.getContext('2d')!;
    const look = (e: PointerEvent) => {
      if (!(e.buttons & 1)) return;
      const r = canvas.getBoundingClientRect();
      onLook((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
    };
    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId);
      look(e);
    });
    canvas.addEventListener('pointermove', look);
  }

  /** Keeps the given part of a rendered frame as the background. */
  paintField(frame: HTMLCanvasElement, x: number, y: number, w: number, h: number) {
    this.field.width = 560;
    this.field.height = Math.round((560 * h) / w);
    this.field.getContext('2d')!.drawImage(frame, x, y, w, h, 0, 0, this.field.width, this.field.height);
  }

  draw({ mapW, mapH, view, units, selectedUid }: MinimapView) {
    const { canvas, ctx } = this;
    const width = 560;
    const height = Math.round((width * mapH) / mapW);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const t = width / mapW;
    ctx.drawImage(this.field, 0, 0, width, height);
    for (const u of units) {
      if (!u.alive) continue;
      ctx.beginPath();
      ctx.arc((u.x + 0.5) * t, (u.y + 0.5) * t, t * (u.isBoss || u.uid === selectedUid ? 0.55 : 0.4), 0, Math.PI * 2);
      ctx.fillStyle = DOT[u.faction];
      ctx.fill();
      ctx.lineWidth = u.isBoss || u.uid === selectedUid ? 5 : 2.5;
      ctx.strokeStyle = u.isBoss || u.uid === selectedUid ? '#ffe066' : '#1a120c';
      ctx.stroke();
    }
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#fff6d6';
    const x0 = Math.max(3, view.x * t);
    const y0 = Math.max(3, view.y * t);
    ctx.strokeRect(x0, y0, Math.min(width - 3, (view.x + view.w) * t) - x0, Math.min(height - 3, (view.y + view.h) * t) - y0);
  }
}
