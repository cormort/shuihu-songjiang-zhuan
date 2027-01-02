import type { BattleUnit } from '../types/game';

const DOT: Record<BattleUnit['faction'], string> = { player: '#4da3ff', ally: '#5be37c', enemy: '#ff4b3e' };

/** Everything in tiles, measured from the map's top left corner. */
interface MinimapView {
  mapW: number;
  mapH: number;
  view: { x: number; y: number; w: number; h: number };
  units: BattleUnit[];
  selectedUid: string | null;
  chests?: Array<{ id: string; x: number; y: number; opened: boolean }>;
}

/** A small picture of the whole field with everyone on it; press it to look there. */
export class Minimap {
  private ctx: CanvasRenderingContext2D;
  private field = document.createElement('canvas');
  private fieldCtx: CanvasRenderingContext2D;
  private abort = new AbortController();
  private fieldVersion = 0;
  private lastDrawSig = '';

  constructor(
    private canvas: HTMLCanvasElement,
    onLook: (x: number, y: number) => void,
  ) {
    this.ctx = canvas.getContext('2d')!;
    this.fieldCtx = this.field.getContext('2d')!;
    const look = (e: PointerEvent) => {
      if (!(e.buttons & 1)) return;
      const r = canvas.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return;
      const nx = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
      const ny = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
      onLook(nx, ny);
    };
    const { signal } = this.abort;
    canvas.addEventListener(
      'pointerdown',
      (e) => {
        try {
          canvas.setPointerCapture(e.pointerId);
        } catch {
          // Ignore synthetic or non-capturable pointers
        }
        look(e);
      },
      { signal },
    );
    canvas.addEventListener('pointermove', look, { signal });
  }

  /** Keeps the given part of a rendered frame as the background. */
  paintField(frame: HTMLCanvasElement, x: number, y: number, w: number, h: number) {
    if (w <= 1 || h <= 1 || !Number.isFinite(w) || !Number.isFinite(h)) return;
    const targetW = 560;
    const targetH = Math.max(1, Math.round((targetW * h) / w));
    if (this.field.width !== targetW || this.field.height !== targetH) {
      this.field.width = targetW;
      this.field.height = targetH;
    }
    this.fieldCtx.clearRect(0, 0, targetW, targetH);
    this.fieldCtx.drawImage(frame, x, y, w, h, 0, 0, targetW, targetH);
    this.fieldVersion += 1;
    this.lastDrawSig = '';
  }

  draw({ mapW, mapH, view, units, selectedUid, chests }: MinimapView) {
    if (mapW <= 0 || mapH <= 0) return;

    // Skip full 2D redraws when neither the photographed field, camera view, chests, nor unit dots changed
    let sig = `${this.fieldVersion}|${selectedUid ?? ''}|${Math.round(view.x * 20)},${Math.round(view.y * 20)},${Math.round(view.w * 20)},${Math.round(view.h * 20)}`;
    if (chests) {
      for (let i = 0; i < chests.length; i++) {
        const c = chests[i];
        if (!c.opened) sig += `|C:${c.id}`;
      }
    }
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (u.alive) sig += `|${u.uid}:${u.x},${u.y},${u.faction}`;
    }
    if (sig === this.lastDrawSig) return;
    this.lastDrawSig = sig;

    const { canvas, ctx } = this;
    const width = 560;
    const height = Math.max(1, Math.round((width * mapH) / mapW));
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const t = width / mapW;
    ctx.clearRect(0, 0, width, height);
    if (this.field.width > 0 && this.field.height > 0) {
      ctx.drawImage(this.field, 0, 0, width, height);
    }
    if (chests) {
      const r = t * 0.42;
      ctx.fillStyle = '#ffd43b';
      ctx.strokeStyle = '#1a120c';
      ctx.lineWidth = 2.5;
      for (let i = 0; i < chests.length; i++) {
        const c = chests[i];
        if (c.opened) continue;
        const cx = (c.x + 0.5) * t;
        const cy = (c.y + 0.5) * t;
        ctx.beginPath();
        ctx.moveTo(cx, cy - r);
        ctx.lineTo(cx + r, cy);
        ctx.lineTo(cx, cy + r);
        ctx.lineTo(cx - r, cy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (!u.alive) continue;
      const highlight = u.isBoss || u.uid === selectedUid;
      ctx.beginPath();
      ctx.arc((u.x + 0.5) * t, (u.y + 0.5) * t, t * (highlight ? 0.55 : 0.4), 0, Math.PI * 2);
      ctx.fillStyle = DOT[u.faction];
      ctx.fill();
      ctx.lineWidth = highlight ? 5 : 2.5;
      ctx.strokeStyle = highlight ? '#ffe066' : '#1a120c';
      ctx.stroke();
    }
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#fff6d6';
    const x0 = Math.max(3, view.x * t);
    const y0 = Math.max(3, view.y * t);
    ctx.strokeRect(
      x0,
      y0,
      Math.max(0, Math.min(width - 3, (view.x + view.w) * t) - x0),
      Math.max(0, Math.min(height - 3, (view.y + view.h) * t) - y0),
    );
  }

  dispose() {
    this.abort.abort();
    this.field.width = 0;
    this.field.height = 0;
    this.lastDrawSig = '';
  }
}
