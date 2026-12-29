/** Pure Three-free math & color utilities shared across UI and graphics modules. */

/** Deterministic 0..1 noise so maps and textures look the same on every load. */
export function hash2d(x: number, y: number): number {
  let n = x * 374761393 + y * 668265263;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

function clampColor(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

export function parseColor(color: string): [number, number, number] {
  if (color.startsWith('rgb')) {
    const parts = color.match(/\d+/g);
    if (parts && parts.length >= 3) {
      return [Number(parts[0]), Number(parts[1]), Number(parts[2])];
    }
    return [128, 128, 128];
  }
  const h = color.replace('#', '');
  const full = h.length === 3 ? h[0] + h[0] + h[1] + h[1] + h[2] + h[2] : h;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [128, 128, 128];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

/** Lightens (positive delta) or darkens (negative delta) a hex or `rgb()` colour, so calls can be nested. */
export function shade(color: string, delta: number): string {
  const [r, g, b] = parseColor(color);
  return `rgb(${clampColor(r + delta)},${clampColor(g + delta)},${clampColor(b + delta)})`;
}
