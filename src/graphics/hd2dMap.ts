import * as THREE from 'three';
import { TerrainType, WeatherType } from '../types/game';
import {
  getHD2DGrassTuftTexture,
  getHD2DReedTexture,
  getHD2DSideMaterialSet,
  getHD2DTerrainMaterialSet,
  getHD2DTreeTexture,
} from './hd2dAssets';
import {
  buildHangingLantern,
  buildScenicSkyAndMountains,
  buildSongCastleKeep,
  buildSongFortCamp,
  buildSongVillageCottage,
  TorchLightRecord,
} from './hd2dProps';
import { createHD2DWaterMaterial } from './hd2dShaders';
import { addMesh, hash2d } from './hd2dUtils';

export interface Particle3D {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
}

export interface Diorama {
  tileHeights: number[][];
  tilePickMeshes: THREE.Mesh[];
  torches: TorchLightRecord[];
  /** Tree materials per forest tile, keyed "x,y". */
  /** Spikes and signal lanterns: they vanish once the gate opens or the lantern is shot down. */
  spikes?: Map<string, THREE.Material>;
  treeMats: Map<string, THREE.Material[]>;
  particles: Particle3D[];
  water: THREE.ShaderMaterial | null;
}

interface WeatherLook {
  sun: string;
  sunIntensity: number;
  hemiSky: string;
  hemiGround: string;
  fog: string;
  ray: string;
  rayIntensity: number;
  particle: string;
  waterGlint: string;
}

export const WEATHER_LOOK: Record<WeatherType, WeatherLook> = {
  // Golden afternoon
  clear: {
    sun: '#ffdda6', sunIntensity: 3.9, hemiSky: '#cfe2ff', hemiGround: '#8a7050', fog: '#d9b98a',
    ray: '#ffd98f', rayIntensity: 0.1, particle: '#ffeb9e', waterGlint: '#ffe094',
  },
  // Windswept sunset
  wind: {
    sun: '#ffd0a0', sunIntensity: 3.5, hemiSky: '#e8cdd0', hemiGround: '#7a6058', fog: '#c99a84',
    ray: '#ffb070', rayIntensity: 0.1, particle: '#ffaa5c', waterGlint: '#ffaa63',
  },
  // Soft overcast daylight
  cloudy: {
    sun: '#e6edf7', sunIntensity: 2.9, hemiSky: '#c3d3ea', hemiGround: '#6b6660', fog: '#9fb0c6',
    ray: '#dbe6f5', rayIntensity: 0.05, particle: '#dce8ff', waterGlint: '#b4d6ff',
  },
  // Cool, dim downpour that stays readable
  rain: {
    sun: '#b9cde8', sunIntensity: 2.2, hemiSky: '#9fb6d6', hemiGround: '#525a66', fog: '#64788f',
    ray: '#a9c4e6', rayIntensity: 0.03, particle: '#a8d0ff', waterGlint: '#ffe094',
  },
  // Pale northern winter light
  snow: {
    sun: '#eaf1fb', sunIntensity: 3.0, hemiSky: '#d6e2f2', hemiGround: '#8b93a0', fog: '#c3cedb',
    ray: '#e6eefa', rayIntensity: 0.04, particle: '#ffffff', waterGlint: '#d0e4ff',
  },
};

type SideKind = 'earth' | 'rock' | 'stone' | 'wood';

const TERRAIN_SIDE: Record<TerrainType, SideKind> = {
  water: 'earth',
  bridge: 'wood',
  deck: 'wood',
  ice: 'rock',
  mist: 'earth',
  mud: 'earth',
  cliff: 'earth',
  plain: 'earth',
  road: 'earth',
  forest: 'earth',
  plaza: 'stone',
  village: 'earth',
  fort: 'wood',
  castle: 'stone',
  wall: 'stone',
  barrier: 'wood',
  mountain: 'rock',
};

const BLOCK_BOTTOM = -0.56;

export function addLighting(scene: THREE.Scene, look: WeatherLook) {
  scene.fog = new THREE.FogExp2(look.fog, 0.016);
  scene.add(new THREE.HemisphereLight(look.hemiSky, look.hemiGround, 1.45));

  const sun = new THREE.DirectionalLight(look.sun, look.sunIntensity);
  sun.position.set(12, 16, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const cam = sun.shadow.camera;
  cam.near = 2;
  cam.far = 45;
  cam.left = cam.bottom = -14;
  cam.right = cam.top = 14;
  sun.shadow.bias = -0.0007;
  scene.add(sun);

  const rim = new THREE.DirectionalLight('#9cc2ff', 0.85);
  rim.position.set(-10, 9, -9);
  scene.add(rim);
}

function sideMaterial(kind: SideKind, bumpScale: number, roughness: number) {
  return new THREE.MeshStandardMaterial({ ...getHD2DSideMaterialSet(kind), bumpScale, roughness });
}

function cutoutMaterial(map: THREE.Texture, alphaTest: number, roughness: number) {
  return new THREE.MeshStandardMaterial({ map, alphaTest, side: THREE.DoubleSide, roughness });
}

/** Makes a forest tile's trees see-through while they would hide a unit. */
export function fadeTrees(mats: THREE.Material[], faded: boolean) {
  const opacity = faded ? 0.35 : 1;
  for (const mat of mats) {
    if (mat.opacity === opacity) continue;
    mat.transparent = faded || mat.userData.softEdges === true;
    mat.depthWrite = !faded;
    mat.alphaTest *= opacity / mat.opacity; // the test runs after opacity is applied
    mat.opacity = opacity;
    mat.needsUpdate = true;
  }
}

/** Builds sky, lighting, terrain blocks, props, water and ambient particles for one battle map. */
export function buildDiorama(
  scene: THREE.Scene,
  mapGroup: THREE.Group,
  atmosGroup: THREE.Group,
  grid: TerrainType[][],
  weather: WeatherType,
): Diorama {
  const look = WEATHER_LOOK[weather];
  const mapH = grid.length;
  const mapW = grid[0].length;
  const tileHeights: number[][] = [];
  const tilePickMeshes: THREE.Mesh[] = [];
  const torches: TorchLightRecord[] = [];
  const treeMats = new Map<string, THREE.MeshStandardMaterial[]>();

  addLighting(scene, look);
  buildScenicSkyAndMountains(scene, weather);

  const sideMats: Record<SideKind, THREE.MeshStandardMaterial> = {
    earth: sideMaterial('earth', 0.08, 0.9),
    rock: sideMaterial('rock', 0.14, 0.86),
    stone: sideMaterial('stone', 0.11, 0.8),
    wood: sideMaterial('wood', 0.09, 0.84),
  };

  // Cliff skirt framing the battlefield
  addMesh(mapGroup, new THREE.BoxGeometry(mapW + 0.9, 1.15, mapH + 0.9), sideMats.rock, [0, -1.08, 0], 'r');

  const treeGeo = new THREE.PlaneGeometry(1.05, 1.55);
  const reedGeo = new THREE.PlaneGeometry(0.65, 0.72);
  const reedMat = cutoutMaterial(getHD2DReedTexture(), 0.45, 0.85);
  const grassGeo = new THREE.PlaneGeometry(0.46, 0.38);
  const grassMat = cutoutMaterial(getHD2DGrassTuftTexture(), 0.45, 0.85);

  const isWater = (x: number, y: number) => grid[y]?.[x] === 'water';
  // Point lights are expensive, so only the first few lantern props get a real one.
  let lanternCount = 0;

  for (let y = 0; y < mapH; y++) {
    tileHeights[y] = [];
    for (let x = 0; x < mapW; x++) {
      const terrain = grid[y][x];
      // The ground is flat; only the river bed sits below it
      const topH = terrain === 'water' ? -0.2 : 0;
      tileHeights[y][x] = topH;
      const wx = x - (mapW - 1) / 2;
      const wz = y - (mapH - 1) / 2;

      const sideMat = sideMats[TERRAIN_SIDE[terrain]];
      const topMat = new THREE.MeshStandardMaterial({
        ...getHD2DTerrainMaterialSet(terrain, (x * 7 + y * 13) % 4),
        bumpScale: terrain === 'road' || terrain === 'mountain' ? 0.12 : 0.06,
        roughness: terrain === 'plaza' || terrain === 'castle' ? 0.7 : 0.88,
        metalness: 0.05,
      });
      const faces = [sideMat, sideMat, topMat, sideMat, sideMat, sideMat];

      let block: THREE.Mesh;
      if (terrain === 'bridge') {
        block = addMesh(mapGroup, new THREE.BoxGeometry(1, 0.16, 0.94), faces, [wx, topH - 0.08, wz], 'cr');
      } else {
        const h = topH - BLOCK_BOTTOM;
        block = addMesh(mapGroup, new THREE.BoxGeometry(1, h, 1), faces, [wx, BLOCK_BOTTOM + h / 2, wz], 'r');
      }
      block.userData = { tx: x, ty: y };
      tilePickMeshes.push(block);

      switch (terrain) {
        case 'bridge': {
          // Red lacquer posts with golden finials
          const postMat = new THREE.MeshStandardMaterial({ color: '#9e2b20', roughness: 0.65 });
          const finialMat = new THREE.MeshBasicMaterial({ color: '#f2c864' });
          for (const ox of [-0.42, 0.42]) {
            for (const oz of [-0.42, 0.42]) {
              addMesh(mapGroup, new THREE.BoxGeometry(0.09, 0.46, 0.09), postMat, [wx + ox, topH - 0.04, wz + oz], 'c');
              addMesh(mapGroup, new THREE.BoxGeometry(0.11, 0.06, 0.11), finialMat, [wx + ox, topH + 0.21, wz + oz]);
            }
          }
          break;
        }
        case 'forest': {
          const styles: Array<'pine' | 'pine_dark' | 'maple'> =
            weather === 'wind' ? ['maple', 'pine', 'pine_dark'] : ['pine', 'pine_dark', 'maple'];
          const tileMats: THREE.MeshStandardMaterial[] = [];
          treeMats.set(`${x},${y}`, tileMats);
          for (let i = 0; i < 2; i++) {
            const ox = (i === 0 ? -0.22 : 0.22) + (hash2d(x + i * 5, y) - 0.5) * 0.12;
            const oz = (i === 0 ? -0.18 : 0.2) + (hash2d(x, y + i * 7) - 0.5) * 0.12;
            const scale = 0.85 + hash2d(x * 3 + i, y * 5) * 0.3;
            const style = styles[(x + y + i) % 3 === 2 && hash2d(x, y) > 0.65 ? 2 : (x + i) % 2];
            const mat = cutoutMaterial(getHD2DTreeTexture(style), 0.48, 0.86);
            tileMats.push(mat);
            // Two crossed cards look full from any camera angle
            const tree = new THREE.Group();
            addMesh(tree, treeGeo, mat, [0, 0, 0], 'cr');
            addMesh(tree, treeGeo, mat, [0, 0, 0], 'cr').rotation.y = Math.PI / 2;
            tree.scale.setScalar(scale);
            tree.rotation.y = hash2d(x + i, y) * Math.PI;
            tree.position.set(wx + ox, topH + (1.55 * scale) / 2 - 0.08, wz + oz);
            mapGroup.add(tree);
          }
          break;
        }
        case 'plain': {
          const nx = hash2d(x, y) - 0.5;
          const nz = hash2d(y, x) - 0.5;
          if (isWater(x, y - 1) || isWater(x, y + 1) || isWater(x - 1, y) || isWater(x + 1, y)) {
            addMesh(mapGroup, reedGeo, reedMat, [wx + nx * 0.35, topH + 0.34, wz + nz * 0.35]);
          } else if (hash2d(x * 11, y * 17) > 0.62) {
            addMesh(mapGroup, grassGeo, grassMat, [wx + nx * 0.42, topH + 0.18, wz + nz * 0.42]);
          }
          break;
        }
        case 'road':
          if (hash2d(x * 19, y * 23) > 0.91 && lanternCount < 6) {
            buildHangingLantern(mapGroup, wx + 0.38, topH, wz - 0.38, torches, true);
            lanternCount += 1;
          }
          break;
        case 'village':
          buildSongVillageCottage(mapGroup, wx, topH, wz, torches, lanternCount++ < 7);
          break;
        case 'fort':
          buildSongFortCamp(mapGroup, wx, topH, wz, torches, lanternCount++ < 7);
          break;
        case 'castle':
          buildSongCastleKeep(mapGroup, wx, topH, wz, torches, lanternCount++ < 8);
          break;
        case 'wall':
          for (const ox of [-0.3, 0.3]) {
            addMesh(mapGroup, new THREE.BoxGeometry(0.28, 0.22, 0.24), sideMats.stone, [wx + ox, topH + 0.11, wz - 0.32], 'c');
          }
          break;
        case 'mountain': {
          const peak = addMesh(mapGroup, new THREE.DodecahedronGeometry(0.42, 0), sideMats.rock, [wx, topH + 0.14, wz], 'cr');
          peak.scale.set(1.1, 0.68, 1);
          peak.rotation.y = hash2d(x, y) * 3;
          break;
        }
      }
    }
  }

  let water: THREE.ShaderMaterial | null = null;
  if (grid.some((row) => row.includes('water'))) {
    water = createHD2DWaterMaterial(look.waterGlint);
    addMesh(mapGroup, new THREE.PlaneGeometry(mapW - 0.06, mapH - 0.06), water, [0, -0.14, 0]).rotation.x = -Math.PI / 2;
  }

  const particles = buildParticles(atmosGroup, weather, mapW, mapH);
  return { tileHeights, tilePickMeshes, torches, treeMats, particles, water };
}

export function buildParticles(parent: THREE.Group, weather: WeatherType, mapW: number, mapH: number): Particle3D[] {
  const isRain = weather === 'rain';
  const geo = isRain ? new THREE.BoxGeometry(0.025, 0.36, 0.025) : new THREE.PlaneGeometry(0.085, 0.085);
  const mat = new THREE.MeshBasicMaterial({
    color: WEATHER_LOOK[weather].particle,
    transparent: true,
    opacity: isRain ? 0.55 : 0.82,
    side: THREE.DoubleSide,
  });

  return Array.from({ length: isRain ? 75 : weather === 'snow' ? 150 : 54 }, () => {
    const mesh = addMesh(parent, geo, mat, [
      (Math.random() - 0.5) * (mapW + 3),
      0.3 + Math.random() * 4.5,
      (Math.random() - 0.5) * (mapH + 3),
    ]);
    if (isRain) mesh.rotation.z = 0.22;
    const vel = isRain
      ? new THREE.Vector3(-0.04, -0.22, 0.02)
      : weather === 'snow'
        ? new THREE.Vector3(-0.012 - Math.random() * 0.01, -0.02 - Math.random() * 0.015, 0.004)
      : weather === 'wind'
        ? new THREE.Vector3(0.035 + Math.random() * 0.02, -0.008, 0.01)
        : new THREE.Vector3(0.004, 0.004 + Math.random() * 0.004, 0.003);
    return { mesh, vel };
  });
}
