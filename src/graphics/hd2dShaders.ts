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
      float luma = dot(col, vec3(0.299, 0.587, 0.114));
      vec3 shadowTint = vec3(0.95, 0.97, 1.05);
      vec3 highlightTint = vec3(1.0 + uWarmth, 1.0 + uWarmth * 0.52, 1.0 - uWarmth * 0.45);
      col *= mix(shadowTint, highlightTint, smoothstep(0.15, 0.85, luma));

      col = max(mix(vec3(dot(col, vec3(0.299, 0.587, 0.114))), col, 1.12), 0.0);

      // 3. Gentle Cinematic Vignette
      vec2 centered = (vUv - 0.5) * vec2(1.15, 1.02);
      float vig = 1.0 - smoothstep(0.45, 0.94, length(centered)) * uVignetteStrength;
      col *= vig;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

/**
 * Animated Shimmering HD-2D Reflective Water Shader (golden sun sparkles & layered ripples)
 */
export function createHD2DWaterMaterial(sunTint = '#ffcf86'): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uDeepColor: { value: new THREE.Color('#143e59') },
      uShallowColor: { value: new THREE.Color('#2d7d9c') },
      uSunColor: { value: new THREE.Color(sunTint) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uSunColor;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      void main() {
        vec2 p = vWorldPos.xz * 2.2;
        float w1 = sin(p.x * 2.6 + uTime * 1.9 + sin(p.y * 1.8) * 1.2);
        float w2 = cos(p.y * 3.1 - uTime * 1.5 + sin(p.x * 2.2) * 1.0);
        float ripple = (w1 + w2) * 0.25 + 0.5;

        // Quantized pixel-ish shimmer bands for authentic HD-2D aesthetic
        float band = floor(ripple * 5.0) / 5.0;
        vec3 col = mix(uDeepColor, uShallowColor, band);

        // Sparkling golden sun glints (bright enough to catch subtle Bloom!)
        float sparkle = smoothstep(0.86, 0.97, sin(p.x * 5.2 + uTime * 2.4) * cos(p.y * 4.8 - uTime * 1.9));
        col += uSunColor * sparkle * 0.95;

        // Soft foam lines
        float foam = smoothstep(0.76, 0.88, ripple) * 0.24;
        col += vec3(0.82, 0.93, 0.98) * foam;

        gl_FragColor = vec4(col, 0.88);
      }
    `,
  });
}
