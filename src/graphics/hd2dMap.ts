import * as THREE from 'three';
import { WeatherType } from '../types/game';

export interface InstancedParticles {
  /** ShaderMaterials whose `uTime` uniform (seconds) is updated each frame. */
  materials: THREE.ShaderMaterial[];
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

function makeInstancedQuad(
  count: number,
  seeds: Float32Array,
  params: Float32Array,
): THREE.InstancedBufferGeometry {
  const base = new THREE.PlaneGeometry(1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  const idx = base.getIndex();
  if (idx) geo.setIndex(idx.clone());
  geo.setAttribute('position', base.getAttribute('position').clone());
  geo.setAttribute('uv', base.getAttribute('uv').clone());
  base.dispose();
  geo.instanceCount = count;
  geo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seeds, 4));
  geo.setAttribute('aParams', new THREE.InstancedBufferAttribute(params, 4));
  return geo;
}

const WEATHER_MODE: Record<WeatherType, number> = {
  clear: 0,
  wind: 1,
  cloudy: 2,
  rain: 3,
  snow: 4,
};

const WEATHER_VERT = /* glsl */ `
  attribute vec4 aSeed;
  attribute vec4 aParams;
  uniform float uTime;
  uniform float uMode;
  uniform vec3 uSpan;
  varying vec2 vUv;
  varying float vAlpha;
  varying float vPhase;
  varying float vVariant;

  void main() {
    vUv = uv;
    float phase = aSeed.w;
    float size = aParams.x;
    float speed = aParams.y;
    float sway = aParams.z;
    float variant = aParams.w;
    vPhase = phase;
    vVariant = variant;

    int m = int(uMode + 0.5);
    float px = aSeed.x;
    float py = aSeed.y;
    float pz = aSeed.z;
    float w = size;
    float h = size;
    float angle = 0.0;

    if (m == 0) {
      // Clear golden motes: slow upward drift with gentle 3D figure-8 float
      px = mod(aSeed.x + uTime * speed * 0.25 + sin(uTime * 0.65 + phase) * sway, uSpan.x);
      py = mod(aSeed.y + uTime * speed, uSpan.y);
      pz = mod(aSeed.z + cos(uTime * 0.52 + phase * 1.3) * sway * 0.6, uSpan.z);
    } else if (m == 1) {
      // Wind: tumbling autumn leaves and translucent gust wisps
      px = mod(aSeed.x + uTime * speed, uSpan.x);
      py = mod(aSeed.y - uTime * (0.35 + sway * 0.5) + sin(uTime * 1.4 + phase) * 0.35, uSpan.y);
      pz = mod(aSeed.z + uTime * (0.25 + sway * 0.15) + cos(uTime * 1.1 + phase) * 0.22, uSpan.z);
      if (variant < 0.7) {
        angle = uTime * (1.2 + sway * 2.0) + phase;
        float flip = 0.35 + 0.65 * abs(cos(uTime * (2.2 + sway * 2.0) + phase));
        w = size * 1.6 * flip;
        h = size * 1.1;
      } else {
        angle = -0.18 + sin(phase) * 0.08;
        w = size * 6.5;
        h = size * 0.42;
      }
    } else if (m == 2) {
      // Cloudy: slow melancholic drift with lazy eddies
      px = mod(aSeed.x + uTime * speed * 1.6 + sin(uTime * 0.45 + phase) * 0.35, uSpan.x);
      py = mod(aSeed.y - uTime * (0.14 + sway * 0.18), uSpan.y);
      pz = mod(aSeed.z + uTime * 0.08 + cos(uTime * 0.38 + phase) * 0.25, uSpan.z);
    } else if (m == 3) {
      // Rain: fast slanted streaks
      px = mod(aSeed.x - uTime * speed * 0.17, uSpan.x);
      py = mod(aSeed.y - uTime * speed, uSpan.y);
      pz = mod(aSeed.z + uTime * 0.5, uSpan.z);
      w = size * 0.35;
      h = size * 7.2;
      angle = -0.17;
    } else {
      // Snow: diagonal fall with dual-frequency sway
      px = mod(aSeed.x - uTime * (0.45 + sway * 0.5) + sin(uTime * 1.1 + phase) * sway + sin(uTime * 2.3 + phase * 1.7) * sway * 0.35, uSpan.x);
      py = mod(aSeed.y - uTime * speed, uSpan.y);
      pz = mod(aSeed.z + uTime * 0.12 + cos(uTime * 0.9 + phase) * sway * 0.45, uSpan.z);
      angle = uTime * (0.6 + sway * 0.8) + phase;
    }

    float fadeY = smoothstep(0.05, 0.75, py) * smoothstep(uSpan.y, uSpan.y - 1.1, py);
    float fadeX = smoothstep(0.0, 1.0, px) * smoothstep(uSpan.x, uSpan.x - 1.0, px);
    float fadeZ = smoothstep(0.0, 1.0, pz) * smoothstep(uSpan.z, uSpan.z - 1.0, pz);
    vAlpha = fadeY * fadeX * fadeZ;

    vec3 localPos = vec3(px - uSpan.x * 0.5, py, pz - uSpan.z * 0.5);
    vec3 worldBase = (modelMatrix * vec4(localPos, 1.0)).xyz;
    vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    float cs = cos(angle);
    float sn = sin(angle);
    vec2 lp = position.xy * vec2(w, h);
    vec2 rp = vec2(lp.x * cs - lp.y * sn, lp.x * sn + lp.y * cs);
    vec3 wp = worldBase + camRight * rp.x + camUp * rp.y;
    gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  }
`;

const WEATHER_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uMode;
  varying vec2 vUv;
  varying float vAlpha;
  varying float vPhase;
  varying float vVariant;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    int m = int(uMode + 0.5);
    vec3 col = vec3(1.0);
    float a = 0.0;

    if (m == 0) {
      float halo = exp(-r * r * 7.0);
      float core = smoothstep(0.24, 0.0, r);
      float tw = 0.65 + 0.35 * sin(uTime * 2.4 + vPhase * 3.0);
      a = (halo * 0.55 + core * 0.9) * tw * vAlpha;
      col = mix(vec3(1.0, 0.91, 0.62), vec3(1.0, 0.97, 0.86), core);
      col *= mix(1.0, 1.35, step(0.65, vVariant) * core);
    } else if (m == 1) {
      if (vVariant < 0.7) {
        float yCurve = p.y - 0.12 * sin(p.x * 2.5);
        float halfLeaf = max(0.0, (1.0 - p.x * p.x) * 0.48);
        float leaf = smoothstep(halfLeaf + 0.08, max(0.0, halfLeaf - 0.05), abs(yCurve)) * smoothstep(1.02, 0.85, abs(p.x));
        float vein = 0.18 * smoothstep(0.06, 0.0, abs(yCurve)) * step(abs(p.x), 0.78);
        vec3 c1 = vec3(0.79, 0.30, 0.18);
        vec3 c2 = vec3(0.91, 0.55, 0.22);
        vec3 c3 = vec3(0.95, 0.75, 0.36);
        float tone = vVariant / 0.7;
        col = tone < 0.5 ? mix(c1, c2, tone * 2.0) : mix(c2, c3, (tone - 0.5) * 2.0);
        col *= 1.0 - vein;
        a = leaf * 0.92 * vAlpha;
      } else {
        float wisp = smoothstep(1.0, 0.2, abs(p.x)) * exp(-p.y * p.y * 8.0);
        col = vec3(1.0, 0.86, 0.62);
        a = wisp * 0.32 * vAlpha;
      }
    } else if (m == 2) {
      float mote = exp(-r * r * 5.2);
      col = mix(vec3(0.85, 0.89, 0.96), vec3(0.93, 0.95, 0.98), vVariant);
      a = mote * mix(0.32, 0.6, vVariant) * vAlpha;
    } else if (m == 3) {
      float dropLen = smoothstep(1.0, 0.15, vUv.y) * smoothstep(0.0, 0.08, vUv.y);
      float core = exp(-p.x * p.x * 16.0);
      col = mix(vec3(0.72, 0.86, 1.0), vec3(0.95, 0.98, 1.0), smoothstep(0.45, 0.95, core) * smoothstep(0.45, 0.05, vUv.y));
      a = dropLen * core * 0.72 * vAlpha;
    } else {
      float glow = exp(-r * r * 5.5);
      float ang = atan(p.y, p.x);
      float crystal = 0.22 * pow(max(0.0, cos(ang * 3.0 + vPhase + uTime * 0.8)), 4.0) * smoothstep(0.85, 0.1, r);
      col = mix(vec3(0.93, 0.96, 1.0), vec3(1.0, 1.0, 1.0), smoothstep(0.3, 0.0, r));
      a = min(1.0, (glow * 0.82 + crystal) * vAlpha);
    }

    if (a < 0.006) discard;
    gl_FragColor = vec4(col, min(1.0, a));
  }
`;

const RIPPLE_VERT = /* glsl */ `
  attribute vec4 aSeed;
  attribute vec4 aParams;
  uniform float uTime;
  varying vec2 vUv;
  varying float vProgress;

  void main() {
    vUv = uv;
    float size = aParams.x;
    float speed = aParams.y;
    float k = fract(uTime * speed + aSeed.w);
    vProgress = k;
    vec3 center = vec3(aSeed.x, 0.035, aSeed.z);
    vec3 wp = center + vec3(position.x * size, 0.0, position.y * size);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(wp, 1.0);
  }
`;

const RIPPLE_FRAG = /* glsl */ `
  varying vec2 vUv;
  varying float vProgress;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    float ring = smoothstep(0.14, 0.02, abs(r - (0.05 + vProgress * 0.9)));
    float dotSplash = smoothstep(0.2, 0.0, r) * smoothstep(0.25, 0.0, vProgress);
    float fade = (1.0 - vProgress) * (1.0 - vProgress);
    float a = (ring * 0.85 + dotSplash * 0.7) * fade * 0.48;
    if (a < 0.006) discard;
    gl_FragColor = vec4(vec3(0.77, 0.88, 1.0), a);
  }
`;

const EMBER_VERT = /* glsl */ `
  attribute vec4 aSeed;
  attribute vec4 aParams;
  uniform float uTime;
  varying vec2 vUv;
  varying float vLife;

  void main() {
    vUv = uv;
    float phase = aSeed.w;
    float k = fract(uTime * aParams.y + phase);
    vLife = k;
    float swirl = 0.1 + k * 0.25;
    float x = aSeed.x + sin(k * 6.2832 + phase * 2.0) * swirl + aParams.z * k;
    float y = aSeed.y + 0.22 + k * 2.13;
    float z = aSeed.z + cos(k * 6.2832 + phase * 1.7) * swirl * 0.75;
    float s = aParams.x * (1.0 - k * 0.7);
    vec3 worldBase = (modelMatrix * vec4(x, y, z, 1.0)).xyz;
    vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    vec3 wp = worldBase + camRight * (position.x * s) + camUp * (position.y * s);
    gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  }
`;

const EMBER_FRAG = /* glsl */ `
  varying vec2 vUv;
  varying float vLife;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    float glow = exp(-r * r * 6.0);
    float core = smoothstep(0.28, 0.0, r);
    float alpha = (glow * 0.65 + core * 0.9) * smoothstep(0.0, 0.12, vLife) * (1.0 - vLife);
    if (alpha < 0.008) discard;
    vec3 hot = vec3(1.8, 1.5, 0.85);
    vec3 mid = vec3(1.6, 0.65, 0.16);
    vec3 cool = vec3(0.75, 0.16, 0.06);
    vec3 col = vLife < 0.45 ? mix(hot, mid, vLife / 0.45) : mix(mid, cool, (vLife - 0.45) / 0.55);
    gl_FragColor = vec4(col, min(1.0, alpha));
  }
`;

const SPARKLE_VERT = /* glsl */ `
  attribute vec4 aSeed;
  attribute vec4 aParams;
  uniform float uTime;
  varying vec2 vUv;
  varying float vLife;
  varying float vPhase;

  void main() {
    vUv = uv;
    float phase = aSeed.w;
    vPhase = phase;
    float k = fract(uTime * aParams.y + phase);
    vLife = k;
    float orbit = aParams.z * (0.65 + 0.55 * sin(k * 3.1416));
    float x = aSeed.x + cos(uTime * 1.3 + phase * 6.2832) * orbit;
    float y = aSeed.y + 0.15 + k * 1.0;
    float z = aSeed.z + sin(uTime * 1.1 + phase * 6.2832) * orbit * 0.8;
    float s = aParams.x * (0.65 + 0.5 * sin(k * 3.1416));
    vec3 worldBase = (modelMatrix * vec4(x, y, z, 1.0)).xyz;
    vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    vec3 wp = worldBase + camRight * (position.x * s) + camUp * (position.y * s);
    gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  }
`;

const SPARKLE_FRAG = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying float vLife;
  varying float vPhase;

  void main() {
    vec2 p = vUv * 2.0 - 1.0;
    float r = length(p);
    float orb = exp(-r * r * 9.0);
    float crossX = exp(-abs(p.y) * 14.0) * smoothstep(1.0, 0.0, abs(p.x));
    float crossY = exp(-abs(p.x) * 14.0) * smoothstep(1.0, 0.0, abs(p.y));
    float tw = 0.55 + 0.45 * sin(uTime * 7.0 + vPhase * 12.5664);
    float env = smoothstep(0.0, 0.18, vLife) * smoothstep(1.0, 0.72, vLife);
    float alpha = (orb * 0.85 + max(crossX, crossY) * 0.75) * tw * env;
    if (alpha < 0.008) discard;
    vec3 col = mix(vec3(1.0, 0.9, 0.5), vec3(1.0, 0.98, 0.86), smoothstep(0.45, 0.0, r)) * 1.45;
    gl_FragColor = vec4(col, min(1.0, alpha));
  }
`;

/** GPU-driven instanced weather particles, rain ground ripples, and campfire ambient embers. */
export function buildParticles(
  parent: THREE.Group,
  weather: WeatherType,
  mapW: number,
  mapH: number,
  emberSources: Array<{ x: number; y: number }> = [],
): InstancedParticles {
  const materials: THREE.ShaderMaterial[] = [];
  const areaScale = Math.max(1, (mapW * mapH) / 280);
  const spanX = mapW + 6;
  const spanY = 5.4;
  const spanZ = mapH + 6;

  const count =
    weather === 'rain'
      ? Math.min(420, Math.round(240 * areaScale))
      : weather === 'snow'
        ? Math.min(420, Math.round(230 * areaScale))
        : weather === 'wind'
          ? Math.min(270, Math.round(150 * areaScale))
          : weather === 'cloudy'
            ? Math.min(220, Math.round(125 * areaScale))
            : Math.min(260, Math.round(145 * areaScale));

  const seeds = new Float32Array(count * 4);
  const params = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const i4 = i * 4;
    seeds[i4] = Math.random() * spanX;
    seeds[i4 + 1] = Math.random() * spanY;
    seeds[i4 + 2] = Math.random() * spanZ;
    seeds[i4 + 3] = Math.random() * Math.PI * 2;

    if (weather === 'clear') {
      params[i4] = 0.14 + Math.random() * 0.16;
      params[i4 + 1] = 0.12 + Math.random() * 0.16;
      params[i4 + 2] = 0.25 + Math.random() * 0.45;
      params[i4 + 3] = Math.random();
    } else if (weather === 'wind') {
      params[i4] = 0.14 + Math.random() * 0.14;
      params[i4 + 1] = 1.8 + Math.random() * 1.3;
      params[i4 + 2] = 0.35 + Math.random() * 0.55;
      params[i4 + 3] = Math.random();
    } else if (weather === 'cloudy') {
      params[i4] = 0.12 + Math.random() * 0.14;
      params[i4 + 1] = 0.16 + Math.random() * 0.18;
      params[i4 + 2] = 0.2 + Math.random() * 0.4;
      params[i4 + 3] = Math.random();
    } else if (weather === 'rain') {
      params[i4] = 0.085 + Math.random() * 0.04;
      params[i4 + 1] = 9.5 + Math.random() * 4.0;
      params[i4 + 2] = 0;
      params[i4 + 3] = Math.random();
    } else {
      params[i4] = 0.11 + Math.random() * 0.13;
      params[i4 + 1] = 0.75 + Math.random() * 0.8;
      params[i4 + 2] = 0.28 + Math.random() * 0.48;
      params[i4 + 3] = Math.random();
    }
  }

  const weatherMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: weather === 'clear' ? THREE.AdditiveBlending : THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uMode: { value: WEATHER_MODE[weather] },
      uSpan: { value: new THREE.Vector3(spanX, spanY, spanZ) },
    },
    vertexShader: WEATHER_VERT,
    fragmentShader: WEATHER_FRAG,
  });
  const weatherMesh = new THREE.Mesh(makeInstancedQuad(count, seeds, params), weatherMat);
  weatherMesh.frustumCulled = false;
  weatherMesh.renderOrder = 45;
  parent.add(weatherMesh);
  materials.push(weatherMat);

  // Ground rain splash ripples
  if (weather === 'rain') {
    const rippleCount = Math.min(130, Math.round(70 * areaScale));
    const rSeeds = new Float32Array(rippleCount * 4);
    const rParams = new Float32Array(rippleCount * 4);
    for (let i = 0; i < rippleCount; i++) {
      const i4 = i * 4;
      rSeeds[i4] = (Math.random() - 0.5) * (mapW + 2);
      rSeeds[i4 + 1] = 0;
      rSeeds[i4 + 2] = (Math.random() - 0.5) * (mapH + 2);
      rSeeds[i4 + 3] = Math.random();
      rParams[i4] = 0.42 + Math.random() * 0.34;
      rParams[i4 + 1] = 1.05 + Math.random() * 0.9;
    }
    const rippleMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uTime: { value: 0 } },
      vertexShader: RIPPLE_VERT,
      fragmentShader: RIPPLE_FRAG,
    });
    const rippleMesh = new THREE.Mesh(makeInstancedQuad(rippleCount, rSeeds, rParams), rippleMat);
    rippleMesh.frustumCulled = false;
    rippleMesh.renderOrder = 44;
    parent.add(rippleMesh);
    materials.push(rippleMat);
  }

  // Rising embers over campfires
  if (emberSources.length > 0) {
    const perFire = 14;
    const emberCount = emberSources.length * perFire;
    const eSeeds = new Float32Array(emberCount * 4);
    const eParams = new Float32Array(emberCount * 4);
    for (let s = 0; s < emberSources.length; s++) {
      const src = emberSources[s];
      for (let j = 0; j < perFire; j++) {
        const i4 = (s * perFire + j) * 4;
        eSeeds[i4] = src.x + (Math.random() - 0.5) * 0.32;
        eSeeds[i4 + 1] = 0;
        eSeeds[i4 + 2] = src.y + (Math.random() - 0.5) * 0.28;
        eSeeds[i4 + 3] = Math.random();
        eParams[i4] = 0.08 + Math.random() * 0.07;
        eParams[i4 + 1] = 0.38 + Math.random() * 0.34;
        eParams[i4 + 2] = (Math.random() - 0.5) * 0.35;
      }
    }
    const emberMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 } },
      vertexShader: EMBER_VERT,
      fragmentShader: EMBER_FRAG,
    });
    const emberMesh = new THREE.Mesh(makeInstancedQuad(emberCount, eSeeds, eParams), emberMat);
    emberMesh.frustumCulled = false;
    emberMesh.renderOrder = 46;
    parent.add(emberMesh);
    materials.push(emberMat);
  }

  return { materials };
}

/** Delicate golden rising sparkles drawn over unopened treasure chests in a single instanced draw call. */
export function buildChestSparkles(
  parent: THREE.Group,
  sources: Array<{ x: number; y: number; z: number }>,
): THREE.ShaderMaterial | null {
  if (sources.length === 0) return null;
  const perChest = 10;
  const count = sources.length * perChest;
  const seeds = new Float32Array(count * 4);
  const params = new Float32Array(count * 4);
  for (let s = 0; s < sources.length; s++) {
    const src = sources[s];
    for (let j = 0; j < perChest; j++) {
      const i4 = (s * perChest + j) * 4;
      seeds[i4] = src.x;
      seeds[i4 + 1] = src.y;
      seeds[i4 + 2] = src.z;
      seeds[i4 + 3] = Math.random();
      params[i4] = 0.14 + Math.random() * 0.11;
      params[i4 + 1] = 0.42 + Math.random() * 0.35;
      params[i4 + 2] = 0.16 + Math.random() * 0.16;
    }
  }
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 } },
    vertexShader: SPARKLE_VERT,
    fragmentShader: SPARKLE_FRAG,
  });
  const mesh = new THREE.Mesh(makeInstancedQuad(count, seeds, params), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 46;
  parent.add(mesh);
  return mat;
}

/** Advances all GPU weather & ambient particle shaders by setting `uTime` in seconds. */
export function updateParticles(particles: InstancedParticles, timeSec: number) {
  const { materials } = particles;
  for (let i = 0; i < materials.length; i++) {
    materials[i].uniforms.uTime.value = timeSec;
  }
}
