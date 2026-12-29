import * as THREE from 'three';

/** Brush marks for the combat effects. The marks are white; the material's colour is the ink. */
const cache = new Map<string, THREE.CanvasTexture>();
function painted(name: string, w: number, h: number, paint: (c: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  let tex = cache.get(name);
  if (!tex) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    paint(canvas.getContext('2d')!);
    tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    cache.set(name, tex);
  }
  return tex;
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
  /** Shows the part of the stroke between `tail` and `head` (0..1). */
  draw(tail: number, head: number, opacity: number): void;
}

/** Pulls a brush along `points`: a coloured stroke with darker ink showing round its edge. */
export function addStroke(
  parent: THREE.Object3D,
  points: Array<[number, number]>,
  width: number,
  color: string,
  edge = '#2b2420',
): Stroke {
  const last = points.length - 1;
  const wobble = points.map(() => 0.86 + Math.random() * 0.28); // no hand pulls a brush evenly
  const meshes = [edge, color].map((c, layer) => {
    const pos: number[] = [];
    const uv: number[] = [];
    const index: number[] = [];
    points.forEach(([x, y], i) => {
      const [ax, ay] = points[Math.max(0, i - 1)];
      const [bx, by] = points[Math.min(last, i + 1)];
      const len = Math.hypot(bx - ax, by - ay) || 1;
      const u = i / last;
      const half = (width / 2) * Math.sin(Math.PI * (0.06 + u * 0.92)) ** 0.7 * wobble[i] * (layer ? 0.62 : 1);
      const nx = (-(by - ay) / len) * half;
      const ny = ((bx - ax) / len) * half;
      pos.push(x + nx, y + ny, 0, x - nx, y - ny, 0);
      uv.push(u, 1, u, 0);
      if (i < last) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(index);
    const mesh = new THREE.Mesh(geo, ink(strokeTexture(), c));
    mesh.renderOrder = 60 + layer;
    parent.add(mesh);
    return mesh;
  });
  return {
    draw(tail, head, opacity) {
      const from = Math.floor(Math.max(0, tail) * last);
      const to = Math.ceil(Math.min(1, head) * last);
      for (const m of meshes) {
        m.geometry.setDrawRange(from * 6, Math.max(0, to - from) * 6);
        m.material.opacity = opacity;
      }
    },
  };
}

export function addPicture(parent: THREE.Object3D, map: THREE.Texture, w: number, h: number, color = '#ffffff') {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), ink(map, color));
  mesh.renderOrder = 59;
  parent.add(mesh);
  return mesh;
}

export function addBlot(parent: THREE.Object3D, size: number, color: string) {
  const mesh = addPicture(parent, blotTexture(), size, size, color);
  mesh.rotation.z = Math.random() * Math.PI * 2;
  return mesh;
}
