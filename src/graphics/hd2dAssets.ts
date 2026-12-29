import * as THREE from 'three';

const textureCache = new Map<string, THREE.CanvasTexture>();
let textureGeneration = 0;

/** Current battle texture generation; async loaders bail out when this advances. */
export function getTextureGeneration(): number {
  return textureGeneration;
}

/** Evicts a single failed texture entry so subsequent requests can retry. */
export function evictTexture(key: string): void {
  const tex = textureCache.get(key);
  if (!tex) return;
  tex.dispose();
  if (tex.image instanceof HTMLCanvasElement) {
    tex.image.width = 0;
    tex.image.height = 0;
  }
  textureCache.delete(key);
}

/**
 * Frees GPU copies and clears cached canvases so large painted ground/unit canvases
 * do not accumulate hundreds of MB across battles.
 */
export function releaseHD2DTextures() {
  textureGeneration += 1;
  for (const tex of textureCache.values()) {
    tex.dispose();
    if (tex.image instanceof HTMLCanvasElement) {
      tex.image.width = 0;
      tex.image.height = 0;
    }
  }
  textureCache.clear();
}

export function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

export function toTex(canvas: HTMLCanvasElement, nearest = true, repeat = false): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = nearest ? THREE.NearestFilter : THREE.LinearFilter;
  tex.minFilter = nearest ? THREE.NearestFilter : THREE.LinearMipmapLinearFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = !nearest;
  if (repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
  }
  tex.needsUpdate = true;
  return tex;
}

/** Returns the cached texture for `key`, painting it on first use. */
export function cachedTexture(key: string, paint: () => THREE.CanvasTexture): THREE.CanvasTexture {
  let tex = textureCache.get(key);
  if (!tex) {
    tex = paint();
    textureCache.set(key, tex);
  }
  return tex;
}
