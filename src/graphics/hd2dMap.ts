import * as THREE from 'three';
import { WeatherType } from '../types/game';

export interface InstancedParticles {
  mesh: THREE.InstancedMesh;
  count: number;
  positions: Float32Array;
  velocities: Float32Array;
  rotZ: number;
  halfW: number;
  halfH: number;
}

export interface Diorama {
  tileHeights: number[][];
  /** Interactive/hidden prop materials per tile, keyed "x,y". */
  spikes: Map<string, THREE.Material[]>;
  /** Maps each standable unit tile "ux,uy" to standing-prop materials that geometrically occlude a unit there. */
  treeMats: Map<string, THREE.Material[]>;
  /** All unique standing-prop materials that may fade when occluding units. */
  fadeableMats: THREE.Material[];
  particles: InstancedParticles;
  water: THREE.ShaderMaterial | null;
}

export interface WeatherLook {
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

export function addLighting(scene: THREE.Scene, look: WeatherLook, mapW: number, mapH: number) {
  scene.fog = new THREE.FogExp2(look.fog, 0.016);
  scene.add(new THREE.HemisphereLight(look.hemiSky, look.hemiGround, 1.45));

  const sun = new THREE.DirectionalLight(look.sun, look.sunIntensity);
  sun.position.set(12, 16, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const cam = sun.shadow.camera;
  const radius = Math.max(14, Math.hypot(mapW, mapH) * 0.56);
  cam.near = 2;
  cam.far = Math.max(45, radius * 3.2);
  cam.left = cam.bottom = -radius;
  cam.right = cam.top = radius;
  sun.shadow.bias = -0.0007;
  scene.add(sun);

  const rim = new THREE.DirectionalLight('#9cc2ff', 0.85);
  rim.position.set(-10, 9, -9);
  scene.add(rim);
}

/** Makes a single prop material see-through while it would hide a unit, without alphaTest drift or shader churn. */
export function fadeTree(mat: THREE.Material, faded: boolean) {
  const opacity = faded ? 0.26 : 1;
  if (mat.opacity === opacity) return;
  if (mat.userData.baseAlphaTest === undefined) {
    mat.userData.baseAlphaTest = mat.alphaTest;
  }
  const nextTransparent = faded || mat.userData.softEdges === true;
  const transparentChanged = mat.transparent !== nextTransparent;
  mat.transparent = nextTransparent;
  mat.depthWrite = !faded;
  mat.alphaTest = (mat.userData.baseAlphaTest as number) * opacity;
  mat.opacity = opacity;
  if (transparentChanged) mat.needsUpdate = true;
}

/** Makes a forest tile's trees see-through while they would hide a unit, without alphaTest drift or shader churn. */
export function fadeTrees(mats: THREE.Material[], faded: boolean) {
  for (let i = 0; i < mats.length; i++) {
    fadeTree(mats[i], faded);
  }
}

const _dummy = new THREE.Object3D();

/** Single-draw-call instanced weather particles (rain / snow / wind / dust motes). */
export function buildParticles(
  parent: THREE.Group,
  weather: WeatherType,
  mapW: number,
  mapH: number,
): InstancedParticles {
  const isRain = weather === 'rain';
  const count = isRain ? 75 : weather === 'snow' ? 150 : 54;
  const geo = isRain ? new THREE.BoxGeometry(0.025, 0.36, 0.025) : new THREE.PlaneGeometry(0.085, 0.085);
  const mat = new THREE.MeshBasicMaterial({
    color: WEATHER_LOOK[weather].particle,
    transparent: true,
    opacity: isRain ? 0.55 : 0.82,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.frustumCulled = false;
  const positions = new Float32Array(count * 3);
  const velocities = new Float32Array(count * 3);
  const rotZ = isRain ? 0.22 : 0;

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    const px = (Math.random() - 0.5) * (mapW + 3);
    const py = 0.3 + Math.random() * 4.5;
    const pz = (Math.random() - 0.5) * (mapH + 3);
    positions[i3] = px;
    positions[i3 + 1] = py;
    positions[i3 + 2] = pz;

    if (isRain) {
      velocities[i3] = -0.04;
      velocities[i3 + 1] = -0.22;
      velocities[i3 + 2] = 0.02;
    } else if (weather === 'snow') {
      velocities[i3] = -0.012 - Math.random() * 0.01;
      velocities[i3 + 1] = -0.02 - Math.random() * 0.015;
      velocities[i3 + 2] = 0.004;
    } else if (weather === 'wind') {
      velocities[i3] = 0.035 + Math.random() * 0.02;
      velocities[i3 + 1] = -0.008;
      velocities[i3 + 2] = 0.01;
    } else {
      velocities[i3] = 0.004;
      velocities[i3 + 1] = 0.004 + Math.random() * 0.004;
      velocities[i3 + 2] = 0.003;
    }

    _dummy.position.set(px, py, pz);
    _dummy.rotation.set(0, 0, rotZ);
    _dummy.updateMatrix();
    mesh.setMatrixAt(i, _dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  parent.add(mesh);

  return {
    mesh,
    count,
    positions,
    velocities,
    rotZ,
    halfW: mapW * 0.65,
    halfH: mapH * 0.65,
  };
}

/** Advances instanced weather particles using frame-rate-independent delta time (normalized to 60fps). */
export function updateParticles(particles: InstancedParticles, stepScale: number) {
  const { mesh, count, positions, velocities, rotZ, halfW, halfH } = particles;
  _dummy.rotation.set(0, 0, rotZ);
  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    let x = positions[i3] + velocities[i3] * stepScale;
    let y = positions[i3 + 1] + velocities[i3 + 1] * stepScale;
    let z = positions[i3 + 2] + velocities[i3 + 2] * stepScale;
    if (y < -0.2) y = 4.6;
    if (y > 4.8) y = 0.3;
    if (x > halfW) x = -halfW;
    if (x < -halfW) x = halfW;
    if (z > halfH) z = -halfH;
    if (z < -halfH) z = halfH;
    positions[i3] = x;
    positions[i3 + 1] = y;
    positions[i3 + 2] = z;
    _dummy.position.set(x, y, z);
    _dummy.updateMatrix();
    mesh.setMatrixAt(i, _dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
}
