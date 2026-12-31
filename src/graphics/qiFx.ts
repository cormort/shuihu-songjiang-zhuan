import * as THREE from 'three';
import { cachedTexture } from './hd2dAssets';

/** Sword-light effects: white-hot cores in coloured glow, after the ones in xiaoao-survivor-3d. One shader draws them all. */
const MODE = { blade: 0, arc: 1, ring: 2, bolt: 3, rays: 4, sparks: 5 };

const makeMaterial = () =>
  new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: false,
    side: THREE.DoubleSide,
    uniforms: {
      uMode: { value: 0 },
      uK: { value: 0 },
      uAlpha: { value: 0 },
      uSeed: { value: 0 },
      uRise: { value: 0 },
      uColor: { value: new THREE.Color() },
    },
    vertexShader: /* glsl */ `
      varying vec2 u;
      void main() { u = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec2 u;
      uniform float uMode, uK, uAlpha, uSeed, uRise;
      uniform vec3 uColor;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
      void main() {
        int m = int(uMode + 0.5);
        float r = length(u), o = 0.0;
        vec3 q = uColor;
        if (m == 0) { // a cut: pointed at both ends, along x
          float w = 1.0 - u.x * u.x, d = abs(u.y);
          o = w * (0.45 * smoothstep(w, 0.0, d) + smoothstep(w * 0.4, 0.0, d));
          q = mix(uColor, vec3(3.0), smoothstep(w * 0.26, 0.0, d));
        } else if (m == 1) { // a swung arc, its middle towards +x
          float w = max(0.0, 1.0 - pow(abs(atan(u.y, u.x)) / 1.15, 2.0)), d = abs(r - 0.8) / max(w, 0.001);
          o = w * (0.4 * smoothstep(0.19, 0.0, d) + 0.6 * smoothstep(0.09, 0.03, d) + smoothstep(0.035, 0.0, d));
          q = mix(uColor, vec3(3.0), smoothstep(0.045, 0.012, d));
        } else if (m == 2) {
          o = 0.9 * smoothstep(0.045, 0.012, abs(r - 0.94)) + 0.28 * smoothstep(0.55, 0.94, r) * step(r, 0.94);
          q = mix(uColor, vec3(2.4), 0.5 * smoothstep(0.02, 0.0, abs(r - 0.94)));
        } else if (m == 3) { // three jagged lines
          float y = u.y * 7.0;
          for (int i = 0; i < 3; i++) {
            float fi = float(i), s = floor(uK * 9.0) + fi * 9.0 + uSeed;
            float x = (mix(h(vec2(floor(y), s)), h(vec2(floor(y) + 1.0, s)), fract(y)) - 0.5) * (0.7 + fi * 0.5) * smoothstep(-1.0, -0.75, u.y);
            o += (0.02 + 0.012 * (2.0 - fi)) / (abs(u.x - x) + 0.02) * 0.55 * (1.0 - fi * 0.28);
          }
          o = min(o, 1.4) * smoothstep(1.0, 0.7, abs(u.x)) * smoothstep(1.0, 0.8, u.y);
          q = mix(uColor, vec3(3.0), smoothstep(0.7, 1.3, o));
        } else if (m == 4) {
          o = pow(abs(cos((atan(u.y, u.x) + uK * 0.8) * 6.0)), 14.0) * smoothstep(0.1, 0.4, r) * max(0.0, 1.0 - r) * 1.6 + 0.5 * pow(max(0.0, 1.0 - r), 3.0);
        } else { // 28 chips/sparks: comet-tailed bursts (uRise<0.5) or twinkling spiraling motes (uRise>=0.5)
          float edge = smoothstep(1.0, 0.80, max(abs(u.x), abs(u.y)));
          for (int i = 0; i < 28; i++) {
            float fi = float(i);
            float a = h(vec2(fi, uSeed)) * 6.2832;
            float v = 0.28 + 0.62 * h(vec2(uSeed, fi));
            float s = 0.036 * (0.55 + 0.85 * h(vec2(fi, 7.0))) * (1.0 - uK * 0.68);
            if (uRise < 0.5) {
              float invK = 1.0 - uK;
              float e = 1.0 - invK * invK;
              vec2 baseDir = vec2(cos(a), sin(a));
              vec2 c = baseDir * v * e - vec2(0.0, uK * uK * 0.46);
              vec2 vel = baseDir * v * 2.0 * invK - vec2(0.0, 0.92 * uK);
              float spd = length(vel);
              vec2 dir = vel / max(spd, 0.001);
              vec2 perp = vec2(-dir.y, dir.x);
              vec2 p = u - c;
              float along = dot(p, dir);
              float across = abs(dot(p, perp));
              float tailLen = min(0.28, 0.04 + spd * 0.12) * (1.0 - uK * 0.5);
              float tailT = clamp(-along / max(tailLen, 0.001), 0.0, 1.0);
              float inTail = step(along, 0.0) * (1.0 - tailT);
              float tail = inTail * exp(-across / max(s * (0.68 * (1.0 - tailT * 0.65)), 0.004));
              float d = length(p);
              float head = exp(-(d * d) / max(s * s * 0.85, 0.00015));
              float halo = 0.22 * smoothstep(s * 2.8, 0.0, d);
              o += head * 0.85 + tail * 0.62 + halo;
            } else {
              vec2 c = vec2(
                cos(a) * v * 0.72 + sin(uK * 6.5 + fi * 2.3) * 0.13,
                -0.82 + v * 0.42 + uK * (0.65 + v * 0.95)
              );
              vec2 p = u - c;
              float d = length(p);
              float tw = 0.65 + 0.35 * sin(uK * 15.0 + fi * 4.7);
              float orb = exp(-d / max(s * 0.9, 0.005));
              float starX = exp(-abs(p.y) / max(s * 0.32, 0.003)) * smoothstep(s * 2.6, 0.0, abs(p.x));
              float starY = exp(-abs(p.x) / max(s * 0.32, 0.003)) * smoothstep(s * 2.6, 0.0, abs(p.y));
              o += (orb * 0.75 + max(starX, starY) * 0.55) * tw;
            }
          }
          o = min(o * edge, 1.8);
          q = mix(uColor, vec3(2.8), smoothstep(0.55, 1.35, o));
        }
        if (o * uAlpha < 0.004) discard;
        gl_FragColor = vec4(q, min(1.0, o * uAlpha));
      }`,
  });

/** Kept in the scene and never drawn to size, so the shader is ready before the first blow and stays compiled. */
export function qiWarmUp(): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0, 0), makeMaterial());
  mesh.frustumCulled = false;
  return mesh;
}

export interface Glow {
  mesh: THREE.Mesh;
  /** Shows the glow at progress `k` with strength `alpha`. */
  show(k: number, alpha: number): void;
}

/** One light, `w` x `h` across. `gain` above 1 makes it bright enough to bloom. */
export function addGlow(parent: THREE.Object3D, mode: keyof typeof MODE, w: number, h: number, color: string, gain = 1.7, rise = false): Glow {
  const mat = makeMaterial();
  mat.uniforms.uMode.value = MODE[mode];
  mat.uniforms.uSeed.value = Math.floor(Math.random() * 90);
  mat.uniforms.uRise.value = rise ? 1 : 0;
  mat.uniforms.uColor.value.set(color).multiplyScalar(gain);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  mesh.renderOrder = mode === 'ring' ? 57 : 60;
  if (mode === 'ring') {
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.05;
    mat.depthTest = true; // it lies on the ground, behind whoever stands in it
  }
  parent.add(mesh);
  return {
    mesh,
    show(k, alpha) {
      mesh.visible = k > 0 && k < 1 && alpha > 0.004;
      mat.uniforms.uK.value = k;
      mat.uniforms.uAlpha.value = alpha;
    },
  };
}

/** An arrow pointing right: iron head, wooden shaft, grey feathers, all with a dark outline. */
const arrowTexture = () =>
  cachedTexture('arrow', () => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 48;
    const c = canvas.getContext('2d')!;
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
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  });

export function addArrow(parent: THREE.Object3D) {
  const mat = new THREE.MeshBasicMaterial({ map: arrowTexture(), transparent: true, depthWrite: false, depthTest: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.15), mat);
  mesh.renderOrder = 61;
  parent.add(mesh);
}
