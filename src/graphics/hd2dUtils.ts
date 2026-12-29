import * as THREE from 'three';

/** Deterministic 0..1 noise so maps and textures look the same on every load. */
export function hash2d(x: number, y: number): number {
  let n = x * 374761393 + y * 668265263;
  n = (n ^ (n >> 13)) * 1274126177;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

function clampColor(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

export function parseColor(color: string): number[] {
  if (color.startsWith('rgb')) return color.match(/\d+/g)!.map(Number);
  const h = color.replace('#', '');
  const num = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

/** Lightens (positive delta) or darkens (negative delta) a hex or `rgb()` colour, so calls can be nested. */
export function shade(color: string, delta: number): string {
  const [r, g, b] = parseColor(color);
  return `rgb(${clampColor(r + delta)},${clampColor(g + delta)},${clampColor(b + delta)})`;
}

/** Creates a mesh, positions it and adds it to the parent. `shadow`: c = casts, r = receives. */
export function addMesh(
  parent: THREE.Object3D,
  geometry: THREE.BufferGeometry,
  material: THREE.Material | THREE.Material[],
  [x, y, z]: [number, number, number],
  shadow: '' | 'c' | 'r' | 'cr' = '',
): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = shadow.includes('c');
  mesh.receiveShadow = shadow.includes('r');
  parent.add(mesh);
  return mesh;
}

/** Frees GPU geometry, materials and shadow maps below `root`. Cached textures are left alone. */
export function disposeTree(root: THREE.Object3D) {
  root.traverse((obj) => {
    if (obj instanceof THREE.Light) obj.dispose();
    if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
      obj.geometry.dispose();
      for (const mat of [obj.material].flat()) mat.dispose();
    }
  });
}
