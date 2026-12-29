import * as THREE from 'three';

export { hash2d, parseColor, shade } from './colorUtils';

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

/** Frees GPU geometry, materials and lights below `root`, deduplicating shared resources. */
export function disposeTree(root: THREE.Object3D) {
  const geos = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  root.traverse((obj) => {
    if (obj instanceof THREE.Light) obj.dispose();
    if (
      obj instanceof THREE.Mesh ||
      obj instanceof THREE.Line ||
      obj instanceof THREE.Points ||
      obj instanceof THREE.Sprite
    ) {
      if (obj.geometry) geos.add(obj.geometry);
      const list = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of list) {
        if (m) mats.add(m);
      }
    }
  });
  for (const g of geos) g.dispose();
  for (const m of mats) m.dispose();
}
