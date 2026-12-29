import * as THREE from 'three';
import { cachedTexture } from './hd2dAssets';

/** Brush marks for the combat effects. The marks are white; the material's colour is the ink. */
function painted(name: string, w: number, h: number, paint: (c: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  return cachedTexture(`ink_${name}`, () => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    paint(canvas.getContext('2d')!);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  });
}

/** One pull of a half-dry brush: solid where it lands, breaking into hairs where it leaves. */
const strokeTexture = () =>
  painted('stroke', 256, 64, (c) => {
    for (let y = 2; y < 62; y += 1.5) {
      const edge = Math.abs(y - 32) / 32;
      if (edge > 0.55 && Math.random() < (edge - 0.45) * 0.9) continue; // stray hairs at the rim
      let x = Math.random() * 14 * edge;
      while (x < 256) {
        const dry = x / 256;
        const len = 20 + Math.random() * 90 * (1.2 - dry);
        c.fillStyle = `rgba(255,255,255,${(0.95 - edge * 0.35) * (1 - Math.random() * dry * 0.6)})`;
        c.fillRect(x, y, len, 1.9);
        x += len + Math.random() * 34 * dry * (0.4 + edge);
      }
    }
  });

/** Ink dropped on paper: an uneven blot with flecks thrown round it. */
const blotTexture = () =>
  painted('blot', 128, 128, (c) => {
    const drop = (x: number, y: number, r: number, a: number) => {
      const g = c.createRadialGradient(x, y, r * 0.35, x, y, r);
      g.addColorStop(0, `rgba(255,255,255,${a})`);
      g.addColorStop(0.8, `rgba(255,255,255,${a * 0.75})`);
      g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g;
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
    };
    drop(64, 64, 27, 0.8);
    for (let i = 0; i < 46; i++) {
      const a = Math.random() * Math.PI * 2;
      const far = Math.random();
      const d = 18 + far * 42;
      drop(64 + Math.cos(a) * d, 64 + Math.sin(a) * d, 2 + (1 - far) * 9 * Math.random() + 0.8, 0.9);
    }
  });

/** An arrow pointing right: iron head, wooden shaft, grey feathers, all with an ink outline. */
export const arrowTexture = () =>
  painted('arrow', 256, 48, (c) => {
    c.lineJoin = 'round';
    c.strokeStyle = '#2a211b';
    const shape = (fill: string, width: number, pts: number[][]) => {
      c.beginPath();
      pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.closePath();
      c.lineWidth = width;
      c.stroke();
      c.fillStyle = fill;
      c.fill();
    };
    shape('#a9743f', 5, [[14, 21], [216, 21], [216, 27], [14, 27]]);
    shape('#ece4d2', 4, [[8, 6], [50, 6], [68, 21], [24, 21]]);
    shape('#c9bda6', 4, [[8, 42], [50, 42], [68, 27], [24, 27]]);
    shape('#8d3a2c', 3, [[70, 20], [80, 20], [80, 28], [70, 28]]);
    shape('#c3c8c9', 5, [[212, 14], [250, 24], [212, 34], [220, 24]]);
  });

const ink = (map: THREE.Texture, color: string) =>
  new THREE.MeshBasicMaterial({ map, color, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide });

export interface Stroke {
  /** Shows the part of the stroke between `tail` and `head` (0..1 along arc length). */
  draw(tail: number, head: number, opacity: number): void;
}

/** Subdivides a coarse polyline (such as lightning) so stroke reveals animate smoothly at 30 FPS. */
export function subdivide(points: Array<[number, number]>, steps: number): Array<[number, number]> {
  if (points.length < 2 || steps <= 1) return points;
  const out: Array<[number, number]> = [points[0]];
  for (let i = 0; i < points.length - 1; i++) {
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    for (let s = 1; s <= steps; s++) {
      const f = s / steps;
      out.push([x0 + (x1 - x0) * f, y0 + (y1 - y0) * f]);
    }
  }
  return out;
}

/** Pulls a brush along `points`: a coloured stroke with darker ink showing round its edge. */
export function addStroke(
  parent: THREE.Object3D,
  rawPoints: Array<[number, number]>,
  width: number,
  color: string,
  edge = '#2b2420',
  renderOrder = 60,
): Stroke {
  // Deduplicate coincident vertices so joined curves never form degenerate quads
  const points: Array<[number, number]> = [];
  for (let i = 0; i < rawPoints.length; i++) {
    const p = rawPoints[i];
    if (points.length === 0) {
      points.push(p);
    } else {
      const prev = points[points.length - 1];
      if (Math.hypot(p[0] - prev[0], p[1] - prev[1]) > 1e-4) points.push(p);
    }
  }
  if (points.length < 2) {
    return { draw() {} };
  }

  const last = points.length - 1;
  // Cumulative arc-length parameterization keeps dry-brush texture and draw speed uniform across segments
  const uArr = new Float32Array(points.length);
  let totalLen = 0;
  for (let i = 1; i <= last; i++) {
    totalLen += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
    uArr[i] = totalLen;
  }
  const invLen = totalLen > 1e-5 ? 1 / totalLen : 1;
  for (let i = 1; i <= last; i++) uArr[i] *= invLen;

  // Smoothed brush-pressure wobble avoids sawtooth polygon noise while keeping a hand-drawn feel
  const rawWobble = points.map(() => 0.88 + Math.random() * 0.24);
  const wobble = rawWobble.map(
    (_, i) => (rawWobble[Math.max(0, i - 1)] + rawWobble[i] * 2 + rawWobble[Math.min(last, i + 1)]) * 0.25,
  );

  // Precompute clamped miter normals so sharp corners (e.g. lightning) keep bold brush width without pinching
  const norms = new Float32Array(points.length * 2);
  for (let i = 0; i <= last; i++) {
    let inX = 0;
    let inY = 0;
    let outX = 0;
    let outY = 0;
    if (i > 0) {
      const dx = points[i][0] - points[i - 1][0];
      const dy = points[i][1] - points[i - 1][1];
      const l = Math.hypot(dx, dy) || 1;
      inX = -dy / l;
      inY = dx / l;
    }
    if (i < last) {
      const dx = points[i + 1][0] - points[i][0];
      const dy = points[i + 1][1] - points[i][1];
      const l = Math.hypot(dx, dy) || 1;
      outX = -dy / l;
      outY = dx / l;
    }
    if (i === 0) {
      norms[i * 2] = outX;
      norms[i * 2 + 1] = outY;
    } else if (i === last) {
      norms[i * 2] = inX;
      norms[i * 2 + 1] = inY;
    } else {
      const bx = inX + outX;
      const by = inY + outY;
      const bLen = Math.hypot(bx, by);
      if (bLen < 1e-3) {
        norms[i * 2] = outX;
        norms[i * 2 + 1] = outY;
      } else {
        const mx = bx / bLen;
        const my = by / bLen;
        const miter = Math.min(1.55, 1 / Math.max(0.5, mx * outX + my * outY));
        norms[i * 2] = mx * miter;
        norms[i * 2 + 1] = my * miter;
      }
    }
  }

  const tex = strokeTexture();
  const meshes = [edge, color].map((c, layer) => {
    const pos: number[] = [];
    const uv: number[] = [];
    const index: number[] = [];
    for (let i = 0; i <= last; i++) {
      const [x, y] = points[i];
      const u = uArr[i];
      const half = (width / 2) * Math.sin(Math.PI * (0.06 + u * 0.92)) ** 0.7 * wobble[i] * (layer ? 0.62 : 1);
      const nx = norms[i * 2] * half;
      const ny = norms[i * 2 + 1] * half;
      pos.push(x + nx, y + ny, 0, x - nx, y - ny, 0);
      uv.push(u, 1, u, 0);
      if (i < last) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(index);
    const mesh = new THREE.Mesh(geo, ink(tex, c));
    mesh.renderOrder = renderOrder + layer;
    mesh.visible = false;
    parent.add(mesh);
    return mesh;
  });

  return {
    draw(tail, head, opacity) {
      const t0 = Math.max(0, Math.min(1, tail));
      const t1 = Math.max(0, Math.min(1, head));
      let from = 0;
      let to = 0;
      if (t1 > t0 && opacity > 0.002) {
        while (from < last && uArr[from + 1] <= t0) from++;
        to = from;
        while (to < last && uArr[to] < t1) to++;
      }
      const count = Math.max(0, to - from) * 6;
      const visible = count > 0 && opacity > 0.002;
      for (const m of meshes) {
        m.visible = visible;
        if (visible) {
          m.geometry.setDrawRange(from * 6, count);
          m.material.opacity = opacity;
        }
      }
    },
  };
}

export function addPicture(parent: THREE.Object3D, map: THREE.Texture, w: number, h: number, color = '#ffffff', renderOrder = 59) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), ink(map, color));
  mesh.renderOrder = renderOrder;
  parent.add(mesh);
  return mesh;
}

export function addBlot(parent: THREE.Object3D, size: number, color: string, renderOrder = 59) {
  const mesh = addPicture(parent, blotTexture(), size, size, color, renderOrder);
  mesh.rotation.z = Math.random() * Math.PI * 2;
  return mesh;
}
