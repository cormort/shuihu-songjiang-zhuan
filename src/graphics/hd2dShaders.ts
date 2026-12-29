import * as THREE from 'three';

/**
 * Custom HD-2D Post-Processing Shader inspired by Octopath Traveler & Triangle Strategy:
 * 1. Diagonal Volumetric Golden-Hour God Rays / Sunlight Shafts
 * 2. Filmic Split-Tone Color Grading (warm amber highlights, cool ink shadows) + Vignette
 */
export const HD2DPostShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uRayColor: { value: new THREE.Color('#ffd58c') },
    uRayIntensity: { value: 0.22 },
    uVignetteStrength: { value: 0.28 },
    uWarmth: { value: 0.11 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform vec3 uRayColor;
    uniform float uRayIntensity;
    uniform float uVignetteStrength;
    uniform float uWarmth;

    varying vec2 vUv;

    void main() {
      vec3 col = texture2D(tDiffuse, vUv).rgb;

      // 1. Diagonal Volumetric Sunlight / God-Rays from upper-right
      float diag = vUv.x * 0.8 + vUv.y * 0.56;
      float shaftA = 0.5 + 0.5 * sin(diag * 18.0 - uTime * 0.24);
      float shaftB = 0.5 + 0.5 * sin(diag * 29.0 + uTime * 0.17);
      float shafts = pow(shaftA * 0.65 + shaftB * 0.35, 2.3);
      float topRightFalloff = smoothstep(0.1, 0.96, vUv.y * 0.72 + vUv.x * 0.42);
      col += uRayColor * shafts * topRightFalloff * uRayIntensity;

      // 2. Octopath Filmic Split-Tone (warm amber highlights / deep indigo shadows)
      const vec3 LUMA_709 = vec3(0.2126, 0.7152, 0.0722);
      float luma = dot(col, LUMA_709);
      vec3 shadowTint = vec3(0.95, 0.97, 1.05);
      vec3 highlightTint = vec3(1.0 + uWarmth, 1.0 + uWarmth * 0.52, 1.0 - uWarmth * 0.45);
      col *= mix(shadowTint, highlightTint, smoothstep(0.15, 0.85, luma));

      col = max(mix(vec3(dot(col, LUMA_709)), col, 1.12), 0.0);

      // 3. Gentle Cinematic Vignette
      vec2 centered = (vUv - 0.5) * vec2(1.15, 1.02);
      float vig = 1.0 - smoothstep(0.45, 0.94, length(centered)) * uVignetteStrength;
      col *= vig;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};
