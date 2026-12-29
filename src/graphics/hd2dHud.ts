import { BattleUnit, StatusEffect } from '../types/game';
import { FloatingText } from './renderTypes';

export interface ScreenPoint {
  sx: number;
  sy: number;
}

const BAR_W = 44;
const BAR_H = 5;

const STATUS_BADGE: Record<StatusEffect, { text: string; color: string }> = {
  confused: { text: '亂', color: '#9d4edd' },
  atkUp: { text: '攻', color: '#2f9e44' },
  defUp: { text: '防', color: '#2f9e44' },
  moveUp: { text: '行', color: '#2f9e44' },
  defDown: { text: '破', color: '#d64545' },
};

/** HP bar, commander badge and first status badge, just below the unit's feet. */
export function drawUnitHud(ctx: CanvasRenderingContext2D, unit: BattleUnit, { sx, sy }: ScreenPoint) {
  const bx = Math.round(sx - BAR_W / 2);
  const by = Math.round(sy + 5);
  const hpRatio = unit.maxHp > 0 ? Math.max(0, Math.min(1, unit.hp / unit.maxHp)) : 0;

  ctx.save();
  ctx.fillStyle = 'rgba(14, 10, 8, 0.9)';
  ctx.fillRect(bx - 1, by - 1, BAR_W + 2, BAR_H + 2);
  ctx.fillStyle = '#3b1c1c';
  ctx.fillRect(bx, by, BAR_W, BAR_H);
  if (unit.faction === 'player') ctx.fillStyle = hpRatio > 0.35 ? '#4be070' : '#f5be3d';
  else ctx.fillStyle = unit.faction === 'ally' ? '#59c9f0' : '#f04f4f';
  ctx.fillRect(bx, by, Math.round(BAR_W * hpRatio), BAR_H);

  ctx.textAlign = 'center';
  if (unit.isEssential || unit.isBoss) {
    ctx.fillStyle = unit.isEssential ? '#1f4f94' : '#961e1e';
    ctx.fillRect(bx - 15, by - 6, 13, 13);
    ctx.strokeStyle = '#f5d273';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx - 14.5, by - 5.5, 12, 12);
    ctx.fillStyle = '#fff5d1';
    ctx.font = 'bold 9px "Noto Serif TC", serif';
    ctx.fillText(unit.isEssential ? '帥' : '將', bx - 8.5, by + 3.5);
  }

  if (unit.disguised || unit.statuses.length > 0) {
    const badge = unit.disguised ? { text: '臥', color: '#6f42c1' } : STATUS_BADGE[unit.statuses[0].type];
    if (badge) {
      ctx.fillStyle = badge.color;
      ctx.fillRect(bx + BAR_W + 3, by - 6, 13, 13);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 9px sans-serif';
      ctx.fillText(badge.text, bx + BAR_W + 9.5, by + 3.5);
    }
  }
  ctx.restore();
}

/** Damage / status text that rises and fades. `t` is 0..1 progress. */
export function drawFloatingText(
  ctx: CanvasRenderingContext2D,
  ft: Pick<FloatingText, 'text' | 'color' | 'scale' | 'offsetY'>,
  t: number,
  { sx, sy }: ScreenPoint,
) {
  const y = sy - (ft.offsetY ?? 0) - t * 44;
  ctx.save();
  ctx.globalAlpha = Math.max(0, t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3);
  ctx.font = `900 ${Math.round(18 * (ft.scale ?? 1))}px "Noto Serif TC", sans-serif`;
  ctx.textAlign = 'center';
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#120d0a';
  ctx.strokeText(ft.text, sx, y);
  ctx.fillStyle = ft.color;
  ctx.fillText(ft.text, sx, y);
  ctx.restore();
}
