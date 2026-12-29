import * as THREE from 'three';
import { WeatherType } from '../types/game';
import { addMesh } from './hd2dUtils';

export interface TorchLightRecord {
  light: THREE.PointLight;
  flame: THREE.Mesh;
  baseIntensity: number;
  phase: number;
}

/**
 * Builds an atmospheric HD-2D Sky Dome + Distant Layered Chinese Ink Mountains
 * so the battlefield sits in a breathtaking scenic vista instead of an empty black void!
 */
export function buildScenicSkyAndMountains(scene: THREE.Scene, weather: WeatherType): THREE.Group {
  const group = new THREE.Group();

  // 1. Gradient Sunset / Dusk Sky Dome
  const skyColors: Record<
    WeatherType,
    { top: string; mid: string; horizon: string; sun: string; basin: string; near: string; far: string }
  > = {
    clear: { top: '#5f8fc4', mid: '#b9c9cf', horizon: '#ffd9a0', sun: '#fff0c4', basin: '#7d9476', near: '#6d8574', far: '#93a3a4' },
    wind: { top: '#6a5a86', mid: '#d08a78', horizon: '#ffbe85', sun: '#ffd9a0', basin: '#8f7f6a', near: '#8a6a68', far: '#b08c88' },
    cloudy: { top: '#7f93ad', mid: '#a9b8c9', horizon: '#cdd6df', sun: '#eef3fa', basin: '#75877c', near: '#6c7f86', far: '#8c9cac' },
    rain: { top: '#46566b', mid: '#62748a', horizon: '#8495a8', sun: '#a9bcd2', basin: '#4f6163', near: '#4d606c', far: '#64788a' },
    snow: { top: '#8fa3bb', mid: '#bac7d6', horizon: '#e3e9f0', sun: '#f6f9fd', basin: '#c6cfd8', near: '#9eabb8', far: '#b9c4cf' },
  };
  const sc = skyColors[weather];

  const skyGeo = new THREE.SphereGeometry(52, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uTop: { value: new THREE.Color(sc.top) },
      uMid: { value: new THREE.Color(sc.mid) },
      uHorizon: { value: new THREE.Color(sc.horizon) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop;
      uniform vec3 uMid;
      uniform vec3 uHorizon;
      varying vec3 vWorldPos;
      void main() {
        float h = clamp(normalize(vWorldPos).y * 1.45 + 0.12, 0.0, 1.0);
        vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.42, h));
        col = mix(col, uTop, smoothstep(0.38, 0.92, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyMesh);

  // Glowing distant sun / moon disc in upper-right sky
  addMesh(group, new THREE.CircleGeometry(3.6, 24), new THREE.MeshBasicMaterial({ color: sc.sun, transparent: true, opacity: 0.72, depthWrite: false }), [22, 16, -24]).lookAt(0, 0, 0);

  // 2. Surrounding Misty Valley Floor (extends smoothly to horizon under the diorama)
  const basinGeo = new THREE.CircleGeometry(50, 32);
  const basinMat = new THREE.MeshStandardMaterial({
    color: sc.basin,
    roughness: 0.95,
    metalness: 0.05,
  });
  const basin = new THREE.Mesh(basinGeo, basinMat);
  basin.rotation.x = -Math.PI / 2;
  basin.position.y = -1.65;
  group.add(basin);

  // 3. Distant Layered Chinese Ink Mountain Peaks Ring (2 concentric rings!)
  const ringSpecs = [
    {
      radius: 22,
      count: 18,
      minH: 3.5,
      maxH: 7.2,
      color: sc.near,
    },
    {
      radius: 34,
      count: 22,
      minH: 6.0,
      maxH: 13.0,
      color: sc.far,
    },
  ];

  for (const ring of ringSpecs) {
    const mat = new THREE.MeshStandardMaterial({
      color: ring.color,
      roughness: 0.96,
      flatShading: true,
    });
    for (let i = 0; i < ring.count; i++) {
      const ang = (i / ring.count) * Math.PI * 2 + (ring.radius * 0.13);
      const h = ring.minH + ((Math.sin(i * 3.7 + ring.radius) * 0.5 + 0.5) * (ring.maxH - ring.minH));
      const w = h * (0.9 + (i % 3) * 0.22);
      addMesh(group, new THREE.ConeGeometry(w, h, 5), mat, [Math.cos(ang) * ring.radius, -1.6 + h * 0.45, Math.sin(ang) * ring.radius]).rotation.y = i * 1.1;
    }
  }

  scene.add(group);
  return group;
}

/**
 * Glowing Song-Dynasty Red Paper Lantern on wooden post (signature HD-2D Liangshan touch!)
 */
export function buildHangingLantern(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  torchList: TorchLightRecord[],
  withPointLight: boolean,
) {
  addMesh(parent, new THREE.CylinderGeometry(0.025, 0.032, 0.58, 6), new THREE.MeshStandardMaterial({ color: '#452a16', roughness: 0.9 }), [x, y + 0.29, z], 'c');

  addMesh(parent, new THREE.BoxGeometry(0.16, 0.03, 0.03), new THREE.MeshStandardMaterial({ color: '#452a16', roughness: 0.9 }), [x + 0.07, y + 0.55, z]);

  // Glowing vermilion paper lantern body (triggers Bloom!)
  const lantern = addMesh(parent, new THREE.CylinderGeometry(0.065, 0.065, 0.14, 8), new THREE.MeshBasicMaterial({ color: '#ff6e38' }), [x + 0.13, y + 0.44, z]);

  // Gold caps
  const capMat = new THREE.MeshStandardMaterial({ color: '#c99738', roughness: 0.5 });
  addMesh(parent, new THREE.CylinderGeometry(0.05, 0.07, 0.03, 8), capMat, [x + 0.13, y + 0.52, z]);

  if (withPointLight) {
    const light = new THREE.PointLight('#ff8c38', 3.4, 5.8, 1.7);
    light.position.set(x + 0.13, y + 0.52, z);
    parent.add(light);
    torchList.push({
      light,
      flame: lantern,
      baseIntensity: 3.4,
      phase: Math.random() * Math.PI * 2,
    });
  }
}

/**
 * Multi-tier Song-Dynasty Curved-Eave Gatehouse Keep (飛簷翹角城樓!)
 */
export function buildSongCastleKeep(
  parent: THREE.Object3D,
  wx: number,
  topH: number,
  wz: number,
  torchList: TorchLightRecord[],
  withLight: boolean,
) {
  const g = new THREE.Group();
  const darkRoofMat = new THREE.MeshStandardMaterial({ color: '#27354a', roughness: 0.65, metalness: 0.15 });
  const ridgeMat = new THREE.MeshStandardMaterial({ color: '#3b4e6b', roughness: 0.6 });
  const crimsonMat = new THREE.MeshStandardMaterial({ color: '#8f2920', roughness: 0.72 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: '#616673', roughness: 0.85 });
  const goldMat = new THREE.MeshBasicMaterial({ color: '#ffd966' });

  // Stone podium & brass-studded gate arch
  addMesh(g, new THREE.BoxGeometry(0.82, 0.24, 0.52), stoneMat, [0, 0.12, 0], 'cr');

  addMesh(g, new THREE.BoxGeometry(0.24, 0.22, 0.05), new THREE.MeshStandardMaterial({ color: '#3b1e12', roughness: 0.85 }), [0, 0.11, 0.25]);

  // Upper crimson hall + corner columns
  addMesh(g, new THREE.BoxGeometry(0.68, 0.34, 0.42), crimsonMat, [0, 0.41, 0], 'c');

  // Glowing lattice windows
  const winMat = new THREE.MeshBasicMaterial({ color: '#ffcf66' });
  for (const ox of [-0.18, 0.18]) {
    addMesh(g, new THREE.PlaneGeometry(0.14, 0.13), winMat, [ox, 0.41, 0.215]);
  }

  // Tier 1 Curved Sweeping Roof (飛簷)
  addMesh(g, new THREE.BoxGeometry(0.94, 0.08, 0.64), darkRoofMat, [0, 0.61, 0], 'c');

  // Upturned corner eaves tips!
  for (const ex of [-0.46, 0.46]) {
    for (const ez of [-0.31, 0.31]) {
      addMesh(g, new THREE.BoxGeometry(0.12, 0.05, 0.1), ridgeMat, [ex, 0.66, ez]).rotation.z = ex > 0 ? 0.38 : -0.38;
    }
  }

  // Tier 2 Upper Pavilion & Roof
  addMesh(g, new THREE.BoxGeometry(0.46, 0.22, 0.3), crimsonMat, [0, 0.74, 0], 'c');

  addMesh(g, new THREE.ConeGeometry(0.48, 0.26, 4), darkRoofMat, [0, 0.96, 0], 'c').rotation.y = Math.PI / 4;

  addMesh(g, new THREE.OctahedronGeometry(0.07, 0), goldMat, [0, 1.12, 0]);

  g.position.set(wx, topH, wz - 0.18);
  parent.add(g);

  // Twin hanging red lanterns flanking the gate
  buildHangingLantern(parent, wx - 0.36, topH, wz + 0.24, torchList, withLight);
  buildHangingLantern(parent, wx + 0.26, topH, wz + 0.24, torchList, false);
}

/**
 * Song Military Camp / Fort with Wooden Palisade Stakes, War Tent, Banner & Brazier!
 */
export function buildSongFortCamp(
  parent: THREE.Object3D,
  wx: number,
  topH: number,
  wz: number,
  torchList: TorchLightRecord[],
  withLight: boolean,
) {
  const g = new THREE.Group();
  const logMat = new THREE.MeshStandardMaterial({ color: '#6b4423', roughness: 0.9 });

  // Pointed wooden palisade stakes along back & left edge
  for (let i = -3; i <= 3; i++) {
    addMesh(g, new THREE.CylinderGeometry(0.032, 0.042, 0.38, 5), logMat, [i * 0.12, 0.19, -0.43], 'c');
  }
  for (let i = -2; i <= 2; i++) {
    addMesh(g, new THREE.CylinderGeometry(0.032, 0.042, 0.36, 5), logMat, [-0.43, 0.18, i * 0.13], 'c');
  }

  // Peaked Song Commander Tent
  addMesh(g, new THREE.BoxGeometry(0.42, 0.24, 0.36), new THREE.MeshStandardMaterial({ color: '#e6dcc5', roughness: 0.85 }), [-0.12, 0.12, -0.14], 'c');

  addMesh(g, new THREE.ConeGeometry(0.34, 0.22, 4), new THREE.MeshStandardMaterial({ color: '#a82c22', roughness: 0.78 }), [-0.12, 0.34, -0.14], 'c').rotation.y = Math.PI / 4;

  // Tall War Banner Standard
  addMesh(g, new THREE.CylinderGeometry(0.02, 0.025, 1.05, 6), logMat, [0.32, 0.52, -0.34], 'c');

  addMesh(g, new THREE.BoxGeometry(0.22, 0.44, 0.02), new THREE.MeshStandardMaterial({ color: '#c43126', emissive: '#3d0c08', roughness: 0.65 }), [0.32, 0.76, -0.32]);

  addMesh(g, new THREE.BoxGeometry(0.24, 0.05, 0.03), new THREE.MeshBasicMaterial({ color: '#f0c869' }), [0.32, 0.96, -0.32]);

  g.position.set(wx, topH, wz);
  parent.add(g);

  buildHangingLantern(parent, wx + 0.24, topH, wz + 0.22, torchList, withLight);
}

/**
 * Song Courtyard Cottage with Dark Tiled Roof, Timber Framing, Glowing Windows & Lantern
 */
export function buildSongVillageCottage(
  parent: THREE.Object3D,
  wx: number,
  topH: number,
  wz: number,
  torchList: TorchLightRecord[],
  withLight: boolean,
) {
  const g = new THREE.Group();
  const plasterMat = new THREE.MeshStandardMaterial({ color: '#e3d5ba', roughness: 0.88 });
  const timberMat = new THREE.MeshStandardMaterial({ color: '#52341c', roughness: 0.9 });
  const tileRoofMat = new THREE.MeshStandardMaterial({ color: '#3b4352', roughness: 0.76 });

  addMesh(g, new THREE.BoxGeometry(0.54, 0.32, 0.42), plasterMat, [0, 0.16, 0], 'c');

  // Dark corner timber posts
  for (const ox of [-0.26, 0.26]) {
    for (const oz of [-0.2, 0.2]) {
      addMesh(g, new THREE.BoxGeometry(0.05, 0.33, 0.05), timberMat, [ox, 0.165, oz]);
    }
  }

  // Sloped Gable Tile Roof
  addMesh(g, new THREE.BoxGeometry(0.66, 0.06, 0.34), tileRoofMat, [0, 0.39, -0.11], 'c').rotation.x = -0.45;

  addMesh(g, new THREE.BoxGeometry(0.66, 0.06, 0.34), tileRoofMat, [0, 0.39, 0.11], 'c').rotation.x = 0.45;

  // Warm glowing lattice window
  addMesh(g, new THREE.PlaneGeometry(0.18, 0.13), new THREE.MeshBasicMaterial({ color: '#ffd96e' }), [0.08, 0.17, 0.215]);

  // Wooden door
  addMesh(g, new THREE.PlaneGeometry(0.12, 0.2), timberMat, [-0.12, 0.11, 0.214]);

  g.position.set(wx - 0.16, topH, wz - 0.2);
  parent.add(g);

  buildHangingLantern(parent, wx + 0.26, topH, wz + 0.16, torchList, withLight);
}
